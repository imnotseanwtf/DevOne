import { GitProvider, Prisma, UserRole, type User } from '@/generated/prisma/client';
import { identityMemberships } from '@/features/git/service';
import { recordAudit } from '@/lib/audit/record';
import { getClerkConfig, type ClerkIdentity, type ClerkIntent } from '@/lib/auth/clerk';
import { getAllowedEmails, isEmailAllowed } from '@/lib/auth/email-policy';
import { decideRegistration, type RegistrationDecision } from '@/lib/auth/registration-policy';
import { getPrisma } from '@/lib/db/prisma';
import { getAllowedOrganizations, isMembershipAllowed } from '@/lib/git/provider';

export type ClerkRefusal =
  | 'unavailable'
  | 'unknown'
  | 'disabled'
  | 'organization'
  | 'email'
  | 'bootstrap-disabled'
  | 'registration-disabled'
  | 'link-conflict'
  | 'link-session';

type ClerkResult = { ok: true; userId: string } | { ok: false; reason: ClerkRefusal };
type Decision = ClerkResult | { ok: true; userId: string; linked: true };

export async function clerkRegistrationDecision(
  transaction: Prisma.TransactionClient = getPrisma()
): Promise<RegistrationDecision | 'organization'> {
  if (hasGitRestrictions()) return 'organization';
  return decideRegistration(
    false,
    await transaction.user.count(),
    process.env.DEVONE_ALLOW_BOOTSTRAP === 'true',
    process.env.DEVONE_ALLOW_REGISTRATION === 'true'
  );
}

function hasGitRestrictions(): boolean {
  return (
    getAllowedOrganizations('github').length > 0 || getAllowedOrganizations('gitlab').length > 0
  );
}

async function refusalFor(
  user: User,
  transaction: Prisma.TransactionClient
): Promise<ClerkRefusal | null> {
  if (user.disabledAt || (user.demoExpiresAt && user.demoExpiresAt <= new Date()))
    return 'disabled';
  if (!user.provider) return hasGitRestrictions() ? 'organization' : null;
  const allowed = getAllowedOrganizations(
    user.provider === GitProvider.GITHUB ? 'github' : 'gitlab'
  );
  if (allowed.length === 0) return null;
  try {
    return isMembershipAllowed(await identityMemberships(user.id, transaction), allowed)
      ? null
      : 'organization';
  } catch {
    return 'organization';
  }
}

/** The single owner's oldest administrator, while no account has a link to this Clerk. */
async function unlinkedOwner(
  transaction: Prisma.TransactionClient,
  issuer: string
): Promise<User | null> {
  if (process.env.DEVONE_SINGLE_OWNER !== 'true') return null;
  const linked = await transaction.user.count({
    where: { clerkIssuer: issuer, clerkUserId: { not: null } }
  });
  if (linked > 0) return null;
  return transaction.user.findFirst({
    where: { role: UserRole.ADMIN, clerkUserId: null, demoExpiresAt: null },
    orderBy: { createdAt: 'asc' }
  });
}

function slug(value: string | null): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '');
}

async function resolveIdentity(
  transaction: Prisma.TransactionClient,
  identity: ClerkIdentity,
  intent: ClerkIntent,
  linkUserId?: string
): Promise<Decision> {
  const clerk = { clerkIssuer: identity.issuer, clerkUserId: identity.sub };
  const existing = await transaction.user.findUnique({ where: { clerkIssuer_clerkUserId: clerk } });

  if (intent === 'link') {
    if (!linkUserId) return { ok: false, reason: 'link-session' };
    if (existing && existing.id !== linkUserId) return { ok: false, reason: 'link-conflict' };
    const user = existing ?? (await transaction.user.findUnique({ where: { id: linkUserId } }));
    if (!user) return { ok: false, reason: 'link-session' };
    if (!existing && user.clerkIssuer === identity.issuer && user.clerkUserId) {
      return { ok: false, reason: 'link-conflict' };
    }
    const refusal = await refusalFor(user, transaction);
    if (refusal) return { ok: false, reason: refusal };
    if (existing) return { ok: true, userId: user.id };
    await transaction.user.update({ where: { id: user.id }, data: clerk });
    return { ok: true, userId: user.id, linked: true };
  }

  if (existing) {
    const refusal = await refusalFor(existing, transaction);
    if (refusal) return { ok: false, reason: refusal };
    await transaction.user.update({
      where: { id: existing.id },
      data: { lastLoginAt: new Date(), updatedAt: existing.updatedAt }
    });
    return { ok: true, userId: existing.id };
  }

  // Desktop's built-in database belongs to one person. Made before Desktop used Clerk, it has
  // accounts but none with a Clerk link, and its owner would be refused as a new person: the
  // first Clerk sign-in takes over its administrator instead.
  const owner = await unlinkedOwner(transaction, identity.issuer);
  if (owner) {
    const refusal = await refusalFor(owner, transaction);
    if (refusal) return { ok: false, reason: refusal };
    await transaction.user.update({
      where: { id: owner.id },
      data: { ...clerk, lastLoginAt: new Date(), updatedAt: owner.updatedAt }
    });
    return { ok: true, userId: owner.id, linked: true };
  }

  // A new person is signed up on their first sign-in, when this DevOne allows new accounts.
  const registration = await clerkRegistrationDecision(transaction);
  if (
    registration === 'bootstrap-disabled' ||
    registration === 'registration-disabled' ||
    registration === 'organization'
  ) {
    return { ok: false, reason: registration };
  }

  const base = slug(identity.username) || slug(identity.name) || 'user';
  let username = base;
  for (
    let suffix = 2;
    await transaction.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
      select: { id: true }
    });
    suffix++
  ) {
    username = `${base}-${suffix}`;
  }
  const user = await transaction.user.create({
    data: {
      ...clerk,
      username,
      name: identity.name,
      avatarUrl: identity.avatarUrl,
      role: registration === 'admin' ? UserRole.ADMIN : UserRole.MEMBER
    },
    select: { id: true }
  });
  return { ok: true, userId: user.id };
}

/**
 * A unique-key race or a serializable conflict, worth running the transaction again. With the
 * pg driver adapter a conflict found at COMMIT arrives as a raw DriverAdapterError, not P2034.
 */
function isRetryableConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === 'P2002' || error.code === 'P2034';
  }
  const cause = (error as { cause?: { kind?: string; originalCode?: string } } | null)?.cause;
  return cause?.kind === 'TransactionWriteConflict' || cause?.originalCode === '40001';
}

export async function resolveClerkSignIn(
  identity: ClerkIdentity,
  intent: ClerkIntent,
  linkUserId?: string
): Promise<ClerkResult> {
  if (getClerkConfig()?.issuer !== identity.issuer) return { ok: false, reason: 'unavailable' };
  if (!isEmailAllowed(identity.email, getAllowedEmails())) return { ok: false, reason: 'email' };
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const result = await getPrisma().$transaction(
        (transaction) => resolveIdentity(transaction, identity, intent, linkUserId),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 25_000 }
      );
      if (result.ok && 'linked' in result) {
        await recordAudit({ actorId: result.userId, action: 'account.clerk.link' });
        return { ok: true, userId: result.userId };
      }
      return result;
    } catch (error) {
      if (!isRetryableConflict(error)) throw error;
      // Without a pause, two sign-ups that clash on a username can clash on every retry too.
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 25 * (attempt + 1)));
    }
  }
  return { ok: false, reason: 'unavailable' };
}
