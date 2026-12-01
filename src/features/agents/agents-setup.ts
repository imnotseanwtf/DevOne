import { localAgentsAddress, paseoAddress } from '@/features/agents/address';

/** How agents are reached in this deployment. */
export type AgentsSetup =
  | { mode: 'demo' }
  | { mode: 'none' }
  | { mode: 'desktop'; address: string }
  | { mode: 'web'; webUrl: string };

export const AGENTS_SETUP_NONE: AgentsSetup = { mode: 'none' };
export const AGENTS_SETUP_DEMO: AgentsSetup = { mode: 'demo' };

/** Resolve the agents frame source from cookies + environment. Pure. */
export function resolveAgentsSetup(input: {
  demoMode: boolean;
  /** `devone_agents_local` cookie (set by DevOne Desktop). */
  builtInCookie: string | undefined;
  /** `DEVONE_PASEO_WEB_URL`. */
  paseoWebUrl: string | undefined;
}): AgentsSetup {
  if (input.demoMode) return AGENTS_SETUP_DEMO;
  const builtIn = localAgentsAddress(input.builtInCookie);
  if (builtIn) return { mode: 'desktop', address: builtIn };
  const webUrl = paseoAddress(input.paseoWebUrl ?? '');
  if (webUrl) return { mode: 'web', webUrl };
  return AGENTS_SETUP_NONE;
}

/** Agents are available when a frame can be shown. */
export function agentsAvailable(setup: AgentsSetup): boolean {
  return setup.mode === 'desktop' || setup.mode === 'web';
}
