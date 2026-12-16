# Agents

The **Agents** page shows [Paseo](https://github.com/getpaseo/paseo), which runs coding agents
such as Claude Code and Codex on your computers.

- **DevOne Desktop** has Paseo built in and runs agents on that computer
  ([desktop.md](./desktop.md#agents)).
- **DevOne on the web** never runs agents itself. It only controls computers you add, through
  your relay. Until that is set up, the page says so. It is off in the public demo.

## One sidebar

DevOne's sidebar lists the chosen project's chats (those whose folder has one of its repositories as
its Git remote; **Show all chats** lists the rest), with new chat, add project and schedules; **Agent settings** and
**Chat history** are in the account menu. Paseo's page stays loaded behind the other DevOne pages
and hides its own sidebar.

A Paseo project whose Git remote isn't one of the DevOne project's repositories can be attached by
hand: in **Show all chats**, press **Attach** beside its folder. Its chats then show with the DevOne
project's, and new chat starts in that folder. **Detach** undoes it. A folder belongs to one DevOne
project at a time, and attachments are kept in this browser
(`src/features/agents/attached-folders.ts`), since a folder is a path on one computer.

On the Agents page, choosing another DevOne project stays on the page: the sidebar lists that
project's chats and Paseo opens its latest one, unless the open chat already belongs to it.

**Usage**, at the bottom of the sidebar, shows each agent login Paseo can read (Claude, Codex and
the others under Paseo's Settings, Usage): the account it is signed in as, its plan, and how much of
its first two limits (for Claude, Session and Weekly) is used. A limit turns red at 90%. Hovering a
limit shows when it resets; pressing a login opens Paseo's Usage dialog with every limit. It
refreshes every 5 minutes, and is hidden when Usage is turned off in Paseo.

### One look

Paseo uses DevOne's theme, light/dark and fonts, and follows every change at once. DevOne reads
its own colours and font files (`src/features/agents/appearance.ts`) and sends them over the bridge;
Paseo builds its theme from them the way it does for a theme plugin, and loads the font files from
DevOne (`next.config.ts` lets it). Paseo's **Settings → Appearance** then says the theme and fonts
follow DevOne; its font sizes still apply.

### The workspace header

Beside a chat, the header shows its branch, an **Open** button and one menu. Press the branch to
search the branches and switch. **Open** opens the folder in your editor; its arrow picks another
editor. When a Claude chat moves to another worktree, **Open** follows it. The menu commits, pushes and opens pull requests, shows changes, runs project scripts, and
**Switch project…** searches your other projects and moves to one's folder (**Add project…** adds
one).

In **Changes**, **vs main** beside All changes or Committed picks the branch to compare against:
your branch's changes since it split from that branch, as a pull request would show them.

In the desktop app, **Open in** lists the editors on this computer (VS Code, Cursor, Windsurf,
VSCodium, Zed, Sublime Text, JetBrains IDEs), a terminal and the file manager, and Add project's
**Browse** shows the system folder picker. The desktop app finds them (`desktop/editors.js`):
programs on `PATH`, Flatpak and Snap exports, and app bundles on macOS, with icons from their
desktop entries. Paseo asks DevOne's page over the bridge, and the page asks the app
(`src/features/agents/paseo-host.ts`). The app only starts programs it found, with the folder as a
plain argument, and only for the built-in Paseo, whose folders are on this computer. In a browser
the menu offers only the Git host's web page.

### Pages beside the chat

On the Agents page, Board, Database, Git and the other pages in the sidebar open in a panel beside
the chat instead of replacing it. Ctrl- or ⌘-click opens the page itself. The panel has tabs: **+**
opens another page, the middle button or × closes one, **Open as full page** leaves the chat for it,
and the last button hides the panel. Drag the divider, or focus it and use the arrow keys, to resize
it. The tabs are remembered in this browser.

Each tab is a frame named `devone-panel` showing a DevOne page. A script in the page head
(`src/app/layout.tsx`) sees that name before the first paint and marks the page, so it renders
without DevOne's sidebar and header, never starts its own agents, and follows the theme of the page
around it.

The two pages talk with `postMessage` (`src/features/agents/bridge.ts`). DevOne never receives
Paseo's password; it receives each chat's title, project, project folder, Git remote, branch, agent,
state and time,
and each login's source, account name, plan and limits. DevOne sends Paseo its colours, fonts and
font file addresses, and in the desktop app answers its requests to list or open editors and pick a
folder. Paseo
answers only the page that frames it, and only from an allowed address: the desktop app tells its
built-in Paseo, and a hosted web page lists the address in `devone.json`, made from
`DEVONE_APP_URL`. Opened directly, or framed by anyone else, Paseo sends nothing. A computer or web
page with an older Paseo still works, and the sidebar says its chats can't be listed.

## Web: reach computers through your own relay

People paste a computer's pairing link into DevOne and control it from the browser. Chats are
encrypted end to end between the browser and that computer; the relay only passes them on.

### 1. Run the relay and the web page

Choose Cloudflare Workers or your own server.

#### Cloudflare Workers (no server)

Needs a domain whose DNS is on Cloudflare. From `deploy/cloudflare/`:

```bash
npm install
npm approve-scripts esbuild workerd   # only if npm says their install scripts were blocked
npx wrangler login
npm run deploy:relay -- --domain relay.example.com
DEVONE_APP_URL=https://devone.example.com npm run deploy:web -- --domain paseo.example.com
```

Pass `--domain` and `DEVONE_APP_URL` (the address you open DevOne at) on every deploy. The free plan has daily limits
([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)); past them it stops
until 00:00 UTC. Paseo keeps this relay as legacy code and runs a different one itself. The web
page is built from [`paseo/`](../paseo/UPSTREAM.md), which takes a few minutes. Cloudflare refuses
files over 25 MiB and the web page's largest is just under that, so a deploy can fail after large
changes or a new Paseo release.

#### Your own server


On a server that stays running (not Vercel), point two DNS names at it, open ports 80 and 443,
clone this repository there and run from `deploy/paseo/`:

```bash
RELAY_DOMAIN=relay.example.com PASEO_WEB_DOMAIN=paseo.example.com \
  DEVONE_APP_URL=https://devone.example.com docker compose up -d --build
```

If something else already uses ports 80 and 443, leave out the `web` service's ports and route
both names through your proxy instead.

Use a subdomain of DevOne's own domain for the web page. In testing, Brave forgot a pairing when
the page came from another site.

### 2. Tell DevOne

Set `DEVONE_PASEO_WEB_URL=https://paseo.example.com` and restart or redeploy DevOne.

### 3. Prepare each computer

```bash
paseo daemon config set daemon.relay.endpoint relay.example.com:443
paseo daemon config set daemon.relay.useTls true
paseo daemon config set app.baseUrl https://paseo.example.com
paseo daemon set-password
paseo daemon restart
paseo daemon pair
```

With the desktop app, `paseo` is `resources/bin/paseo` inside the installed app.

### 4. Add it in DevOne

Open **Agents**, paste the link, enter the password and choose **Add device**, then confirm. To
add another, use the **Remote access** button in the sidebar or search **Add a device**
(Ctrl/Cmd + K).

Treat a pairing link like a password. Set a password on every computer: the relay itself has no
login, and anyone holding the link could otherwise connect.

DevOne passes the link and password to Paseo's page inside your browser. They are not sent to or
stored on DevOne's server.
