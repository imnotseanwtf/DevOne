import type { MutableDaemonConfigPatch } from "@getpaseo/protocol/messages";

/**
 * Providers that keep their login in one folder an env variable can move, so a second entry
 * that extends them signs in to another account. Each account is its own provider in the list.
 */
const ACCOUNT_KINDS = {
  claude: {
    env: "CLAUDE_CONFIG_DIR",
    signIn: (folder: string) => `CLAUDE_CONFIG_DIR=${folder} claude`,
    thenLogin: true,
  },
  codex: {
    env: "CODEX_HOME",
    // Codex refuses a CODEX_HOME that does not exist yet.
    signIn: (folder: string) => `mkdir -p ${folder} && CODEX_HOME=${folder} codex login`,
    thenLogin: false,
  },
} as const;

type AccountBase = keyof typeof ACCOUNT_KINDS;

type ProvidersConfig = Record<string, { [key: string]: unknown } | undefined>;

function isAccountBase(id: unknown): id is AccountBase {
  return typeof id === "string" && Object.hasOwn(ACCOUNT_KINDS, id);
}

/** The built-in provider whose accounts this provider belongs to, or null. */
export function readAccountBase(
  providerId: string,
  providers: ProvidersConfig | undefined,
): AccountBase | null {
  if (isAccountBase(providerId)) return providerId;
  const parent = providers?.[providerId]?.extends;
  return isAccountBase(parent) ? parent : null;
}

/** How to sign in to an added account, or null for the built-in one, which signs in as usual. */
export function readAccountSignIn(
  providerId: string,
  providers: ProvidersConfig | undefined,
): { command: string; thenLogin: boolean } | null {
  const base = readAccountBase(providerId, providers);
  if (!base || base === providerId) return null;
  const kind = ACCOUNT_KINDS[base];
  const env = providers?.[providerId]?.env;
  const folder =
    env && typeof env === "object" ? (env as Record<string, unknown>)[kind.env] : undefined;
  if (typeof folder !== "string" || !folder) return null;
  return { command: kind.signIn(folder), thenLogin: kind.thenLogin };
}

/** The next free account of a provider: claude-2, claude-3, … with its own login folder. */
export function buildAccountPatch(
  base: AccountBase,
  baseLabel: string,
  takenIds: ReadonlySet<string>,
): { id: string; label: string; patch: MutableDaemonConfigPatch } {
  let n = 2;
  while (takenIds.has(`${base}-${n}`)) n += 1;
  const id = `${base}-${n}`;
  const label = `${baseLabel} ${n}`;
  return {
    id,
    label,
    patch: {
      providers: {
        [id]: {
          extends: base,
          label,
          // The daemon expands ~ to its own home folder.
          env: { [ACCOUNT_KINDS[base].env]: `~/.${base}-accounts/${id}` },
        },
      },
    },
  };
}
