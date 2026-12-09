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
  `embedded-bridge/workspace-panel.tsx` (host, open in editor, project scripts, branch, commit/push/PR,
  changes, previous agents), in place of the separate scripts, open-in-editor and git buttons
  (`screens/workspace/workspace-screen.tsx`). `workspace/open-in-editor/button.tsx` moved its
  target logic into an exported `useWorkspaceOpenTargets` hook so the menu can share it.
- `scripts/build-daemon-web-ui.mjs`: runs `npm` through a shell on Windows, where it is `npm.cmd`
  and a direct spawn fails with `spawn npm ENOENT`.

## Taking a new Paseo release

Compare the old and new release in Paseo's repository, apply that difference to this folder, then
update the release and commit above.
