# Changelog

All notable changes to DevOne are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed

- Agents: when a Claude chat moves to another worktree, **Open** (VSCodium, VS Code, …) now opens that folder instead of the one the workspace started in.
- Agents: terminal text is no longer spread out or drawn in the wrong font; the terminal uses DevOne's code font.

## [1.4.11] - 2026-12-14

### Added

- Agents: continue a chat on another account or provider. In a chat, the model button also lists your other accounts and providers (Claude 2, Codex, …); picking one opens a new tab with the whole conversation attached, on that account and model. Models of the chat's own account still switch in place.

## [1.4.10] - 2026-12-14

### Added

- Desktop: open more than one window (open DevOne again, or **File → New Window**, Ctrl/Cmd+Shift+N). Windows share one sign-in, database and set of agents. On the Agents page Ctrl/Cmd+W closes the current terminal or session, and quitting asks first.

### Changed

- Settings: every agent setting is in DevOne's settings. **Agents** opens on General, and the settings list names each page under it (Appearance, Chat, Shortcuts, Notifications, Providers, Agent profiles, Tools & prompts, Projects, Workspaces, Terminals, Voice, Usage, Plugins, Devices, Daemon, About), each shown in place in DevOne's colours and fonts.
- Themes: a softer DevOne dark theme and feedback when a button is pressed. JetBrains Mono is now the font for code only.

### Fixed

- Agents: the Usage list shows every Claude and Codex account, including one added with **Add another account** before any chat has used it.

## [1.4.9] - 2026-12-14

### Added

- Agents: right-click a chat in the sidebar to attach its folder to the project (or detach it), or to **Archive chat**. An archived chat leaves the list and stays in History; a chat that is still working asks first, because archiving stops it.
- Agents: more than one Claude or Codex account. On the provider's page in settings, **Add another account** adds "Claude 2" (and so on) with its own login, and its page shows the command that signs it in. Pick the account from the model button when you start a chat, for example when the first account reaches its limit; the button names it ("Opus 5.5 · Claude 2").

## [1.4.8] - 2026-12-11

### Added

- Desktop: while Desktop waits for browser sign-in, the sign-in card shows the link with **Copy link**, to open it in another browser on the same computer.

### Fixed

- Desktop: someone whose built-in workspace dates from before Clerk sign-in (signed in with GitHub or GitLab) was refused after updating with "Account creation is disabled for this installation". Their first Clerk sign-in now takes over the workspace's administrator account, only on the built-in database and only while no account there has a Clerk link yet.

## [1.4.7] - 2026-12-11

### Added

- **JetBrains theme**: the JetBrains IDEs' New UI colours (Int UI Light and Dark) in JetBrains Mono, with blue as the one accent. The agents pick it up too.

### Changed

- Agents: project tiles in the sidebar show two letters, as JetBrains IDEs draw them (`felco-app` → FA).
- Agents: the built-in Paseo calls itself DevOne. Strings about the `paseo` command and the Paseo mobile app keep the Paseo name, and the Paseo mobile app still pairs through DevOne's relay.
- Desktop: the agents runtime is about 190 MB smaller (546 MB → 359 MB). The build leaves out React Native, Metro, Babel and Hermes, which the daemon never loads.
- Themes: Astro Vista's serif is Georgia. DevOne no longer downloads Merriweather, which only Astro Vista named and which failed the Desktop build when Google Fonts sent it back in a form the build could not read.

## [1.4.6] - 2026-12-11

### Added

- Agents: right-click a chat in the sidebar to open it or move it to another DevOne project (kept in this browser, like attached folders).

### Changed

- Sidebar: opening and collapsing glide on an eased curve, and the agents frame resizes once instead of on every frame, so it no longer stutters.
- Sign-in: a new person signing in with Clerk gets an account straight away (when this DevOne allows new accounts), without a second "Create account" step.
- Desktop: the built-in Paseo uses DevOne's relay (relay.dev-one.site) instead of Paseo's public relay, and its pairing links open paseo.dev-one.site.

## [1.4.5] - 2026-12-10

### Added

- **Agents, compare branches**: in Changes, **vs main** beside the mode picks another branch to compare against, searchable. Your branch's changes since it split from that branch show, as in a pull request; **Default** goes back.

### Fixed

- **Desktop, updates**: on Linux, DevOne installs the update in the background and stays usable while it asks for your password, then restarts on the new version. It used to freeze until the install finished, and the desktop offered to force-quit it. Closing the password prompt leaves DevOne as it was.
- **Agents, workspace menu**: the editor has its own **Open** button beside the branch, the menu shows Git, Scripts and Project as flat sections, and **Switch project…** opens a searchable list. Submenus used to open over the menu.

## [1.4.4] - 2026-12-10

### Added

- **Agents, open in an editor**: in the desktop app, the workspace menu beside a chat opens the folder in VS Code, Cursor, Windsurf, VSCodium, Zed, Sublime Text or a JetBrains IDE (whichever are installed), a terminal, or the file manager. Add project's **Browse** shows the system folder picker.
- **Sidebar, fold sections**: the **DevOne project** and **Usage** titles fold their sections, showing the chosen project or the logins beside the title. The choice is remembered.
- **Agents, attach folders to projects**: in the sidebar's **Show all chats**, **Attach** adds a Paseo project's folder to the chosen DevOne project, so its chats show there and new chats start in it, even without a matching Git remote. **Detach** undoes it.
- **Agents, switch project**: on the Agents page, choosing another DevOne project keeps you on the page, lists its chats and opens its latest chat.
- **Agents, switch Paseo project**: the workspace menu's **Switch project** moves to another project's folder; **Add project…** adds one.

### Fixed

- **Agents, collapsed sidebar**: with the sidebar collapsed to icons, each chat shows as its project's initial with a dot for its state, and its title on hover. The chats used to disappear.
- **Agents, branches**: the branch beside the workspace menu opens a searchable list of branches. The list used to open over the menu and couldn't be searched.

## [1.4.3] - 2026-12-10

### Added

- **Desktop, updates**: DevOne Desktop updates itself. It downloads new releases in the background and shows an **Update** button in the sidebar that installs the new version and restarts, without opening the browser. **Help → Check for Updates…** checks right away. Windows and Linux (`.deb`, `.rpm`) install in the app; unsigned macOS builds open the release page instead. Versions before this one have to be installed by hand once.
- **Agents, usage**: the sidebar shows each agent login (Claude, Codex, …) with the account it is signed in as, its plan, and how much of its Session and Weekly limits is used. Hover a limit for when it resets; press a login for every limit in Paseo's Usage dialog.
- **Agents, one look**: the Agents page uses DevOne's theme, light/dark and fonts, and changes with them at once.
- **Agents, pages beside the chat**: on the Agents page, Board, Database, Git and the other pages open in a resizable panel with tabs beside the chat, so you can keep both in view.

## [1.4.2] - 2026-12-10

### Changed

- Rebuilt 1.4.1 for all platforms after the macOS build failed to download a font. No code changes.

## [1.4.1] - 2026-12-10

### Fixed

- **Desktop, agents**: turning on relay under **Settings → Mobile** in the Agents page no longer fails with "Relay is controlled by a daemon launch override". DevOne only sets relay itself when `config.json` has a `"relay"` setting; otherwise relay starts off and Paseo's switch controls it. **Remote access…** uses Paseo's relay when it is on.

## [1.4.0] - 2026-12-10

### Added

- **Desktop, Reset**: the connection window has a **Reset…** button that signs out everywhere and forgets the saved server and database settings. It can also delete the local data, after a confirmation.

### Changed

- **Desktop, built-in server**: the sign-in card now opens your system browser, as it does for a server, instead of showing the website's login page inside the app. The card is in the app's own colors, shows **This computer** (or **This computer, your database**), and has a **Change** link to the connection window, where **Cancel** is now **Back**.

## [1.3.1] - 2026-12-10

### Changed

- **Desktop, built-in server**: signs in through DevOne's Clerk with a public OAuth client, so a local install needs no Clerk setup. `DEVONE_CLERK_CLIENT_SECRET` is now optional for any DevOne server whose Clerk client is public.

## [1.3.0] - 2026-12-09

### Added

- **Agents built in**: DevOne Desktop runs Paseo agents inside the app. DevOne on the web controls only computers added through your own relay. Chats appear in DevOne's sidebar and follow the selected project's repository.
- **Chat-first layout**: one shell with a sidebar of chats, the selected project's pages and a persistent agent frame. A workspace menu in the chat header starts a new chat in the selected project's repository, and **Show all** groups chats by project.
- **Settings in one window**: general, account, project, agents, router and admin.
- **Desktop remote access** opens its own window with a QR code, password and copy buttons that work on Wayland.
- Desktop has its own title bar and a theme and font setting.
- Desktop remembers a DevOne server URL and signs in through the system browser. Web and Desktop open the same workspace.
- Self-hosted installations can enable Clerk and link existing DevOne accounts from **My account**.
- **Connected accounts** can clear a Git token and retain its linked repositories and issue links. Pasting a replacement restores Git access.

### Changed

- **Clerk is the only sign-in.** The personal access token form is gone. Desktop's connect window and the browser approval page are redesigned. See [docs/deployment.md](docs/deployment.md).
- **Create project** asks only for a name. Link repositories afterwards.

### Fixed

- Legacy GitLab sign-in requires a connection on the original user's GitLab host.
- Concurrent Clerk sign-ins retry on a database write conflict instead of failing.
- The theme script warning under React 19.

## [1.2.0] - 2026-11-18

### Added

- **Desktop app, your own database**: File > Database connection… connects the app to your own PostgreSQL instead of the built-in one, with a connection test. The URL is stored encrypted with the OS keychain, and the app restarts to apply it. If a saved database can't be reached at launch, the error dialog offers to fix the connection.
- **Desktop app, first launch**: a new install now asks whether to use the built-in database or your own before it starts anything.

### Changed

- **Desktop app boot screen and database window**: redesigned. The boot screen shows the real startup steps (database, migrations, server) with how long each took, and both screens follow the system light or dark theme. See [docs/desktop.md](docs/desktop.md).

## [1.1.1] - 2026-10-03

### Fixed

- **Desktop app on Windows**: it no longer fails with "DevOne could not start — undefined" when run with administrator rights (for example when its installer opens it). The built-in database is now started with `pg_ctl`.
- **Desktop app on macOS**: the built-in database's libraries are now set up when the app is built.
- **Desktop app**: if it can't start, the error shows the database's own message and points to `devone.log`; it also recovers from a database left running by a crash or half-created by a failed first launch.

### Changed

- **Desktop app icon**: the installers, app window and Linux launcher now use the DevOne logo instead of Electron's default icon.

## [1.1.0] - 2026-10-03

### Added

- **Desktop app** for macOS, Windows and Linux (`.deb` and `.rpm`). It runs DevOne on your own computer with its own built-in PostgreSQL, so it needs no server or website; the first person to sign in becomes its administrator. See [docs/desktop.md](docs/desktop.md).

## [0.1.0] - 2026-10-02

The first public release.

### Added

- **Projects** that bring every tool for a codebase into one place, with members and roles.
- **Board** with board, list and calendar views, custom statuses with icons and colours, priorities, assignees, due dates, filters and an archive.
- **Git**: branches, commits and changes from GitHub and GitLab, including self-hosted GitLab.
- **Database** browser for project databases: tables, keys and indexes, and queries.
- **API client** with collections and request history.
- **Docs** and **Drawings** (draw.io and Excalidraw) that live next to the work.
- **DevOps**: CI/CD pipelines for every merge request, with job logs in a terminal view.
- **SSH terminal** in the browser, with optionally saved, encrypted credentials, pinned host keys and a host allowlist.
- **Settings**: project settings, My account (profile, connections, SSH servers, sessions, preferences) and an Admin area (users, sign-in policy, audit log).
- **English and Filipino** interface.
- **Sign-in** with GitHub or GitLab tokens or OAuth. Tokens are encrypted at rest, and browser sessions are database-backed and HttpOnly.
- **Self-hosting** with Docker Compose (PostgreSQL and Redis included), or deploy to Vercel.
- Landing page with a self-playing product demo, and the Prompt mascot.

[Unreleased]: https://github.com/imnotseanwtf/devone/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/imnotseanwtf/devone/releases/tag/v1.1.1
[1.1.0]: https://github.com/imnotseanwtf/devone/releases/tag/v1.1.0
[0.1.0]: https://github.com/imnotseanwtf/devone/releases/tag/v0.1.0
