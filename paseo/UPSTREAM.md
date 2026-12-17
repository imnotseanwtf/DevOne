# Where this code comes from

DevOne's copy of [Paseo](https://github.com/getpaseo/paseo), licensed as in [LICENSE](./LICENSE)
(Apache 2.0 for Paseo itself).

- Release: `v0.18.1`
- Commit: `57bdc689cc2db3b310e3588cf535137114a317d4`

## Left out

`packages/website`, `packages/desktop`, `fastlane`, `.github`, `assets/store-screenshots`, and the
translated readme and changelog files.

## Changed by DevOne

Add a line here for every change, as the license asks.

- `package.json`: removed the two left-out workspaces and the `prepare` script, which would have
  installed Paseo's git hooks into DevOne's repository. `package-lock.json` updated to match.
- `.gitignore`: kept two example `app.json` files that the release tracks.
- `packages/app`: added an embedded-bridge (`packages/app/src/embedded-bridge/`). Web only. When an
  allowed parent origin posts `{ source: "devone", type: "hello" }` (`postMessage`), embedded mode
  turns on: Paseo's own left sidebar is hidden and Paseo answers `window.parent`, only from that
  origin, with `{ source: "paseo", type: "state", connected, activeKey, chats }` (chats capped at 50, each naming its Git remote when it has one) on hello and on change. `{ source: "devone", type: "open", target }` navigates (`new`,
  `add-project`, `schedules`, `settings`, `history`, or a `${serverId}:${agentId}` chat key). Allowed parent origins come
  from localStorage `@paseo:embedded-parents` (`{ parents: [...] }`) and a `devone.json`
  (`{ parents: [...] }`) next to the web page. Opened directly or framed by anyone else, Paseo
  behaves as before and sends nothing. `app/_layout.tsx` hides `LeftSidebar` when embedded, and `components/headers/sidebar-menu-toggle.tsx` hides its toggle; new
  `useSidebarLayout` in `embedded-bridge/sidebar.ts`. `new:<keys>` opens the new-chat page in the
  first Paseo project with a workspace on one of the space-separated repository keys.
- `packages/app`: when embedded, the workspace header shows one menu,
  `embedded-bridge/workspace-panel.tsx` (host, open in editor, project scripts, commit/push/PR,
  changes, previous agents), in place of the separate scripts, open-in-editor and git buttons
  (`screens/workspace/workspace-screen.tsx`). `workspace/open-in-editor/button.tsx` moved its
  target logic into an exported `useWorkspaceOpenTargets` hook so the menu can share it.
- `packages/app`: the embedded-bridge `state` message also carries `usage` (each usage report's
  source, account label, plan, status and first four windows; `embedded-bridge/build-usage.ts`), read
  from the usage host and polled every 5 minutes only while embedded. It is left out when the host
  doesn't report usage. The `usage` open target shows the Usage dialog (`usage/usage-modal.tsx`),
  rendered by `EmbeddedBridgeProvider` because Paseo's sidebar, which owns it otherwise, is hidden.
- `packages/app`: the parent can send `{ source: "devone", type: "appearance", appearance }` (mode,
  ten theme colours as hex, UI and code font stacks, and font files on the parent's own origin;
  validated in `embedded-bridge/protocol.ts`). `embedded-bridge/appearance.ts` keeps it and loads
  the fonts; `appearance/provider.tsx` builds the theme with `buildPluginTheme` and uses the fonts
  in place of the person's own choices; `screens/settings/appearance/appearance-section.tsx` shows
  "Theme and fonts follow DevOne" in place of the theme and font family pickers. New strings
  `settings.appearance.followsParent` in every language.
- `packages/app`: inside DevOne's desktop app, Paseo asks the parent to list and open editors and
  to pick a folder: `{ source: "paseo", type: "request", id, method, params }`, answered by
  `{ source: "devone", type: "response", id, ok, result, error }`, after the parent says what it
  can do with `{ type: "capabilities", capabilities: { serverId, editors, pickDirectory } }`
  (`embedded-bridge/protocol.ts`, `embedded-bridge/host.ts`). `workspace/desktop-open-targets.ts`
  and `desktop/pick-directory.ts` fall back to it when there is no desktop bridge;
  `workspace/open-in-editor/{button.tsx,directory.ts}`, `workspace/open-in-file-manager/outside-folder.ts`
  and `add-project-flow/use-add-project-hosts.ts` treat host `serverId` as local.
- `packages/app`: the embedded workspace header (`EmbeddedWorkspaceHeader` in
  `embedded-bridge/workspace-panel.tsx`) shows `BranchSwitcher`, `WorkspaceOpenInEditorButton` and
  the workspace menu. The menu has flat Git, Scripts and Project sections and no submenus (their
  flyouts covered the menu at the window's right edge); **Switch project…** opens a searchable
  combobox of each other project's root workspace (or its latest).
- `packages/app`: each bridge chat also carries `folder`, its workspace's `projectRootPath`
  (`embedded-bridge/build-chats.ts`), and the `new-folder:<path>` open target opens a new chat in
  the project with that folder (`embedded-bridge/provider.tsx`).
- `packages/app`: Changes can compare against any branch. `git/base-ref-picker.tsx` ("vs main",
  searchable, shown beside the mode unless it is Uncommitted) stores the pick per checkout in
  `git/working-diff-comparison` (`baseRef` next to `comparison`), and `git/use-working-diff.ts`
  uses it in place of the checkout's own base. The daemon is unchanged: it already takes any
  `baseRef` and diffs from the merge base.
- `scripts/build-daemon-web-ui.mjs`: runs `npm` through a shell on Windows, where it is `npm.cmd`
  and a direct spawn fails with `spawn npm ENOENT`.
- `packages/app`: the app calls itself DevOne. `i18n/brand.ts` replaces "Paseo" with "DevOne" in
  every locale's strings as they load (`i18n/i18next.ts`), except the strings about the `paseo`
  command and the Paseo mobile app. `app.config.js` sets `web.name`, and `public/manifest.json`
  and `public/index.html` use DevOne. Package names, the protocol, storage keys and the `paseo`
  command are unchanged, so the Paseo mobile app still pairs through DevOne's relay.
- `packages/app`: the parent can send `{ source: "devone", type: "archive", key }` for a chat key
  (`embedded-bridge/protocol.ts`). `embedded-bridge/provider.tsx` archives that agent with
  `useArchiveAgent`, as Paseo's own agent list does.
- Provider accounts: the Claude and Codex provider pages have an Accounts section
  (`provider-settings/internal/provider-accounts.tsx`, `accounts.ts`). Add another account
  writes a provider that extends the built-in one, `claude-2` and so on, with its own login folder
  in `CLAUDE_CONFIG_DIR` or `CODEX_HOME`, and its page shows the command that signs it in. The
  strings are under `settings.providers.accounts` in every locale. The daemon expands a leading
  `~` in provider `env` values (`expandHomeInEnv` in `server/agent/provider-registry.ts`), since
  the app does not know the host's home folder. The composer's model button names the account
  ("Opus 5.5 · Claude 2"), since an account has the same glyph as the built-in provider
  (`buildSelectedTriggerLabel` in `provider-selection/provider-selection.ts`).
  Usage lists every account: the daemon discovers usage for each enabled provider that extends
  Claude or Codex with its own env (`usageAccountScopes` in `provider-snapshot-manager.ts`,
  `accountScopes` in `plugins/usage-sources/index.ts`), as well as the default login.
- Settings pages in DevOne: DevOne's Settings → Agents lists each Paseo settings page and opens it
  in an embedded frame with `?devone=settings`. `isDevOneSettingsPage` (in
  `embedded-bridge/provider.tsx`, read once at load because route redirects drop the query) hides
  the settings sidebar in `screens/settings-screen.tsx`. `app/settings/[section].tsx` sends a host
  section without a host (`/settings/providers`) to this computer's daemon, else the first host;
  it used to do that only for `/settings/daemon`.
- Continue a chat on another provider or account: a running chat's model button
  (`composer/agent-controls/index.tsx`, `useContinueElsewhere`) also lists the other selectable
  providers. Picking one forks the whole conversation (`useForkAgent` with `switchTo` in
  `hooks/use-fork-agent.ts`) into a new tab on that provider and model, in its default mode.
  Models of the chat's own provider still change in place.
- `packages/app`: the terminal measures its cell width again once fonts finish loading (`remeasureFont` in `terminal/runtime/terminal-emulator-runtime.ts`), so DevOne's font, which loads after the terminal opens, no longer leaves the text spread out.

## Taking a new Paseo release

Compare the old and new release in Paseo's repository, apply that difference to this folder, then
update the release and commit above.
- `packages/server`, `packages/app`: a Claude chat that moves with `EnterWorktree` reports the folder
  as `runtimeInfo.extra.worktreePath` (`agent/providers/claude/worktree.ts`), and the header's Open
  button uses it while that chat is on screen.
- `packages/app`: the terminal is marked `data-pmono`, so the interface-font rule leaves it alone,
  and when embedded it uses DevOne's code font (`components/terminal-pane.tsx`).
