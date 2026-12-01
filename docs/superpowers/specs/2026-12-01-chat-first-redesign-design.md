# Chat-first DevOne

Approved by the user from the mockup `2026-12-01-chat-redesign-mockup.html` (open it first; it is
the visual reference, with sample content).

## Intent

DevOne should feel like an AI app first (in the style of T3 Code, without its name or logo), while
every existing DevOne feature stays. Today DevOne's sidebar and Paseo's sidebar sit side by side,
and Paseo reloads every time you return to Agents.

## Goals

1. One sidebar, DevOne's: logo, add project, new chat, search, the real Paseo chats, the current
   project's DevOne pages in a two-column grid, and a footer (account, schedules, remote access,
   light/dark, preferences).
2. Paseo's chat screen stays Paseo's, with its own sidebar hidden, restyled to match.
3. Paseo stays loaded while the user visits other DevOne pages.
4. The new look applies to all DevOne pages, with their features unchanged.
5. Works in DevOne Desktop (built-in Paseo) and on the web (remote computer through the relay).

Later, not now: "Start chat" on Board tasks and other agent shortcuts on DevOne pages.

## Design

### One shell

Today `app/{agents,dashboard,projects,account,admin}/layout.tsx` each render `DashboardShell`, so
moving between them remounts it. Put those routes under one route group with a single shell layout
(URLs unchanged). The agent frame lives in that shell: mounted once agents are available, shown on
`/agents`, hidden (not unmounted, no reload) elsewhere. Keep the current states: desktop
(`devone_agents_local` cookie), web with `DEVONE_PASEO_WEB_URL` (Add a device), not set up, demo
mode (no agents, no chats).

### Sidebar and header

- Rows show project (colored initial), title, branch, provider and a state: needs you, working,
  done, or time. Selecting one goes to `/agents` and opens that chat. New chat, add project and
  schedules do the same for those Paseo screens. Loading, empty ("no chats yet") and
  "computer not connected" states are required.
- The project grid keeps the existing links, active states, permissions (`useFilteredNavGroups`)
  and project switcher. Anything in today's sidebar or header must remain reachable: theme
  selector, user menu, admin, command palette (Ctrl/Cmd+K), breadcrumbs, info sidebar.
- `/agents` has no DevOne header (Paseo's header is the chat header). Other pages keep a slim one.
- Below the mobile breakpoint the sidebar is the existing sheet, with a way to open it on every page.

### Bridge between DevOne and the Paseo frame

DevOne never receives Paseo's password. The two windows talk with `postMessage`.

- DevOne → frame: `{ source: 'devone', type: 'hello' }`, `{ source: 'devone', type: 'open', target }`
  where `target` is a chat key from the list, or `'new'`, `'add-project'`, `'schedules'`.
- Frame → DevOne: `{ source: 'paseo', type: 'state', connected, activeKey, chats }`, each chat
  `{ key, title, project, branch, provider, status, updatedAt }` with `status` one of
  `'needs-input' | 'working' | 'done' | 'idle'`. Send on hello and on change. Cap the list (50).
- **Trust:** the frame answers only `window.parent`, only from an allowed origin, and posts only to
  that exact origin. Never `'*'`. DevOne accepts only messages whose `source` is its frame and
  whose `origin` is the frame's origin, and validates their shape.
- **Allowed parent origins:** desktop: written into the frame's storage by the app
  (`desktop/paseo.js` seed script, which knows the DevOne origin). Web: a `devone.json`
  (`{ "parents": ["https://devone.example.com"] }`) generated next to the web page by
  `deploy/cloudflare`'s `web:files` and the `deploy/paseo` image from `DEVONE_APP_URL`.
- Embedded mode (Paseo's left sidebar hidden) turns on only after an allowed parent says hello.
  Opened directly, or framed by anyone else, Paseo behaves as it does today and sends nothing.
- A computer running an older Paseo, or a web page without the bridge, still shows in the frame;
  the sidebar then says chats can't be listed.

### Look

Add a `devone` theme (the mockup's colors, light and dark, Geist, blue accent) and make it the
default; keep every existing theme selectable. Update `desktop/theme-plugin` to the same colors.
Use shadcn/base-ui components and the repo's conventions (`CLAUDE.md`). New text goes in
`src/i18n/messages/en.ts` and `fil.ts`. Icons only from `@/components/icons`.

## Tasks

1. Bridge messages as pure functions in `src/features/agents/` with checks in
   `scripts/check-agents.ts` (bad origin, bad source, malformed payloads).
2. Paseo side in `paseo/packages/app`: bridge, allowed origins, hidden sidebar, navigation. Add
   tests there, and note every change in `paseo/UPSTREAM.md`.
3. Shared shell with the persistent frame.
4. New sidebar and header.
5. Theme and desktop theme plugin; allowed-origin seeding with checks in
   `desktop/paseo-test.cjs`; web `devone.json`; docs (`docs/agents.md`, `docs/desktop.md`,
   `env.example.txt` if a variable is added).
6. Verify (below).

## Verify

- `bun run test`, `bun run typecheck`, `bun run format:check`, `bun run lint:strict` (20 warnings
  existed before this work; add none), Paseo's typecheck and your new tests.
- In a real browser: chats appear in DevOne's sidebar and selecting one opens it; leaving
  `/agents` and returning does not reload the frame; every old destination is reachable; light,
  dark and a narrow window; a page opened by a not-allowed origin gets nothing.

## Safety rules for the builder

This checkout is **in use by the user's running app**.

- Do not run `bun run build`, `next build`, `bun paseo:build` or `bun desktop:build` in this
  checkout: they replace `.next` and `desktop/paseo-runtime` under the running app. Build in a copy
  under `~/.cache/` and run test servers on other ports.
- Do not stop or restart the `devone-*` systemd units, or the user's Paseo or T3 apps.
- Do not touch the `devone` database, `.env*` files or `~/devone-backups`; never print secrets.
  Use a throwaway database for tests.
- `/tmp` has a small quota: set `TMPDIR` to a folder under `~/.cache`.
- Do not commit, push, deploy or publish. Keep the many existing uncommitted changes intact.
- Remove your test containers, copies and processes at the end.
