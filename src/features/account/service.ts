import { GitProvider, Prisma } from '@/generated/prisma/client';
import { DEMO_DISABLED_MESSAGE, isDemoMode } from '@/lib/demo';
import { readPreferences, type UserPreferences } from '@/features/account/preferences';
import { recordAudit } from '@/lib/audit/record';
import { getClerkConfig } from '@/lib/auth/clerk';
import { getPrisma } from '@/lib/db/prisma';
import { encryptSecret, getEncryptionKey } from '@/lib/encryption/secrets';
import { createGitHubProvider } from '@/lib/git/github';
import { createGitLabProvider } from '@/lib/git/gitlab';
import {
  getAllowedOrganizations,
  normalizeGitLabBaseUrl,
  ProviderAuthenticationError,
  type GitProviderId
} from '@/lib/git/provider';

/** A refusal worded for the person, shown as-is. */
export class AccountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountError';
  }
}

export async function getProfile(userId: string) {
  const user = await getPrisma().user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      name: true,
      avatarUrl: true,
      provider: true,
      role: true,
      createdAt: true,
      lastLoginAt: true,
      demoExpiresAt: true,
      preferences: true,
      _count: { select: { memberships: true } }
    }
  });
  const { _count, preferences, ...profile } = user;
  return {
    ...profile,
    projectCount: _count.memberships,
    preferences: readPreferences(preferences)
  };
}

export async function getPreferences(userId: string): Promise<UserPreferences> {
  const user = await getPrisma().user.findUnique({
    where: { id: userId },
    select: { preferences: true }
  });
  return readPreferences(user?.preferences);
}

export async function savePreferences(userId: string, preferences: UserPreferences) {
  await getPrisma().user.update({
    where: { id: userId },
    data: { preferences: preferences as unknown as Prisma.InputJsonValue }
  });
}

export async function listConnections(userId: string) {
  const [user, connections] = await Promise.all([
    getPrisma().user.findUniqueOrThrow({
      where: { id: userId },
      select: connectionUserSelect
    }),
    getPrisma().gitConnection.findMany({
      where: { userId },
      select: {
        id: true,
        provider: true,
        providerUserId: true,
        providerUsername: true,
        baseUrl: true,
        encryptedToken: true,
        encryptedRefreshToken: true,
        tokenExpiresAt: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { repositories: true } }
      },
      orderBy: { createdAt: 'asc' }
    })
  ]);
  return connections.map(({ encryptedToken, encryptedRefreshToken, _count, ...connection }) => ({
    ...connection,
    kind: encryptedRefreshToken ? ('oauth' as const) : ('token' as const),
    repositoryCount: _count.repositories,
    hasToken: encryptedToken !== null,
    ...connectionPermissions(user, connection)
  }));
}

export type AccountConnection = Awaited<ReturnType<typeof listConnections>>[number];

const connectionUserSelect = {
  provider: true,
  providerUserId: true,
  clerkIssuer: true,
  clerkUserId: true
} as const;

function connectionPermissions(
  user: Prisma.UserGetPayload<{ select: typeof connectionUserSelect }>,
  connection: { provider: GitProvider; providerUserId: string }
) {
  const isSignIn =
    connection.provider === user.provider && connection.providerUserId === user.providerUserId;
  const provider = connection.provider === GitProvider.GITHUB ? 'github' : 'gitlab';
  const canRemoveToken =
    !isSignIn ||
    Boolean(
      user.clerkUserId &&
      user.clerkIssuer === getClerkConfig()?.issuer &&
      getAllowedOrganizations(provider).length === 0
    );
  return { isSignIn, canRemoveToken };
}

async function identify(provider: GitProviderId, token: string, gitlabBaseUrl?: string) {
  const client =
    provider === 'github'
      ? createGitHubProvider()
      : createGitLabProvider(await normalizeGitLabBaseUrl(gitlabBaseUrl || 'https://gitlab.com'));
  try {
    const identity = await client.getIdentity(token);
    await client.getRepositories(token);
    return identity;
  } catch (error) {
    if (error instanceof ProviderAuthenticationError) {
      throw new AccountError('The provider rejected this token');
    }
    if (error instanceof Error && error.message.includes('GitLab')) {
      throw new AccountError(error.message);
    }
    throw new AccountError('Could not reach the provider');
  }
}

/**
 * Adds a GitHub or GitLab account to pick repositories from, or replaces the
 * token of one already connected (same account on the same server).
 */
export async function connectAccount(
  userId: string,
  input: { provider: GitProviderId; token: string; gitlabBaseUrl?: string; connectionId?: string }
): Promise<{ username: string; replaced: boolean }> {
  if (isDemoMode()) throw new AccountError(DEMO_DISABLED_MESSAGE);
  const identity = await identify(input.provider, input.token, input.gitlabBaseUrl);
  const provider = input.provider === 'github' ? GitProvider.GITHUB : GitProvider.GITLAB;
  const connection = {
    userId,
    provider,
    baseUrl: identity.baseUrl,
    providerUserId: identity.providerUserId
  };
  const existing = await getPrisma().gitConnection.findUnique({
    where: { userId_provider_baseUrl_providerUserId: connection },
    select: { id: true }
  });
  if (input.connectionId && existing?.id !== input.connectionId) {
    throw new AccountError('Use a token from the account you selected.');
  }
  const credentials = {
    providerUsername: identity.username,
    encryptedToken: encryptSecret(input.token, getEncryptionKey()),
    encryptedRefreshToken: null,
    tokenExpiresAt: null
  };
  if (input.connectionId) {
    const result = await getPrisma().gitConnection.updateMany({
      where: { ...connection, id: input.connectionId },
      data: credentials
    });
    if (!result.count) throw new AccountError('Connection not found');
  } else {
    await getPrisma().gitConnection.upsert({
      where: { userId_provider_baseUrl_providerUserId: connection },
      create: { ...connection, ...credentials },
      update: credentials
    });
  }
  await recordAudit({
    actorId: userId,
    action: existing ? 'account.connection.token' : 'account.connection.add',
    target: `${input.provider}:${identity.username}`,
    details: { baseUrl: identity.baseUrl }
  });
  return { username: identity.username, replaced: Boolean(existing) };
}

export async function clearConnectionToken(userId: string, connectionId: string): Promise<void> {
  if (isDemoMode()) throw new AccountError(DEMO_DISABLED_MESSAGE);
  await getPrisma().$transaction(
    async (transaction) => {
      const where = { id: connectionId, userId };
      const connection = await transaction.gitConnection.findFirst({
        where,
        select: { provider: true, providerUserId: true, user: { select: connectionUserSelect } }
      });
      if (!connection) throw new AccountError('Connection not found');
      if (!connectionPermissions(connection.user, connection).canRemoveToken) {
        throw new AccountError('You need this token to sign in');
      }
      const { count } = await transaction.gitConnection.updateMany({
        where,
        data: { encryptedToken: null, encryptedRefreshToken: null, tokenExpiresAt: null }
      });
      if (count === 0) throw new AccountError('Connection not found');
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
  await recordAudit({ actorId: userId, action: 'account.connection.clear', target: connectionId });
}

/** Removing a connection also unlinks the repositories reached through it. */
export async function removeConnection(userId: string, connectionId: string): Promise<void> {
  if (isDemoMode()) throw new AccountError(DEMO_DISABLED_MESSAGE);
  const connections = await listConnections(userId);
  const connection = connections.find((entry) => entry.id === connectionId);
  if (!connection) throw new AccountError('Connection not found');
  if (connection.isSignIn) {
    throw new AccountError("You sign in with this account, so it can't be removed");
  }
  if (connection.hasToken) throw new AccountError('Remove the token first');
  const { count } = await getPrisma().gitConnection.deleteMany({
    where: { id: connectionId, userId, encryptedToken: null }
  });
  if (count === 0) throw new AccountError('The connection changed. Try again.');
  await recordAudit({
    actorId: userId,
    action: 'account.connection.remove',
    target: `${connection.provider.toLowerCase()}:${connection.providerUserId}`,
    details: { baseUrl: connection.baseUrl, repositories: connection.repositoryCount }
  });
}

export async function listSessions(userId: string) {
  return getPrisma().session.findMany({
    where: { userId, expiresAt: { gt: new Date() } },
    select: { id: true, userAgent: true, ipAddress: true, createdAt: true, expiresAt: true },
    orderBy: { createdAt: 'desc' }
  });
}

export async function revokeSession(userId: string, sessionId: string) {
  const { count } = await getPrisma().session.deleteMany({ where: { id: sessionId, userId } });
  if (count === 0) throw new AccountError('Session not found');
  await recordAudit({ actorId: userId, action: 'account.session.revoke' });
}

export async function revokeOtherSessions(userId: string, keepSessionId: string) {
  const { count } = await getPrisma().session.deleteMany({
    where: { userId, id: { not: keepSessionId } }
  });
  await recordAudit({
    actorId: userId,
    action: 'account.session.revoke-others',
    details: { count }
  });
  return count;
}
