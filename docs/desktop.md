# Desktop app (Electron)

`desktop/` is DevOne as an application that runs on your own computer. It can open a self-hosted DevOne server or run the full workspace on your computer.

## Connect to a DevOne server

1. On first launch, select **DevOne server**. To switch later, open **File → Connection…**
   (press Alt on Windows or Linux if the menu bar is hidden).
2. Enter the server's HTTPS origin, such as `https://devone.example.com`, and continue. Desktop
   checks that it supports Desktop login and remembers the address. Update the server if the
   check says it is too old. HTTP is available on `localhost`, `127.0.0.1`, and `[::1]`.
3. Select **Sign in with browser**. Sign in with Clerk if your server has enabled it, or use the
   server's Git provider login. Select **Open DevOne Desktop** to approve the sign-in.
4. Desktop opens your existing workspace. In **My account → Connected accounts**, paste your
   personal access token to link repositories or use Git and pipelines. GitHub uses `repo` and
   `read:org` scopes. GitLab uses `api` and `read_user`.

Desktop remembers the sign-in separately for each server. Signing out in Desktop ends that
Desktop session. Removing a Git token keeps repositories and issue links in the project. Git
and pipelines pause for everyone who uses that connection until you paste a replacement.

Local data stays in its original database when you switch to a DevOne server. To configure Clerk
on your server, see the [deployment guide](deployment.md#sign-in-with-clerk-required).

## Change the connection or reset

The sign-in card shows where Desktop is connected (a server, or **This computer**) and a **Change**
link. It opens the same window as **File → Connection…**, with three choices: a DevOne server, the
built-in database, or your own PostgreSQL. **Back** closes it without changes.

**Reset…** in that window signs you out of every server and forgets the saved server, database
connection and settings, then restarts Desktop so it asks where to keep your data again. Your local
data (the built-in database, projects and agents) stays unless you tick **Also delete my local data**
in the confirmation. That deletion cannot be undone. The reset runs at the next start, after the
database has stopped.

## Run DevOne locally

The local app starts its own [PostgreSQL](https://github.com/leinelissen/embedded-postgres) on
loopback and loads the bundled DevOne server at `http://127.0.0.1:31337`. DevOne applies database
migrations at startup. Desktop signs in the same way as for a server: **Sign in with browser** opens your system browser, and
Desktop continues when you approve. Sign-in goes through DevOne's Clerk (`https://clerk.dev-one.site`) with a
public OAuth client, so the app carries no secret and nothing needs setting up. The first person to
sign in becomes the administrator, and the workspace and its data stay on this computer or in the
database you connected. Signing in needs an internet connection. Port 31337 is part of the client's
redirect URI (`http://127.0.0.1:31337/api/auth/clerk/callback`), so changing `port` breaks sign-in
until you set your own Clerk values under `env`.

## Develop

```bash
bun desktop:install   # once: installs Electron and the embedded Postgres into desktop/node_modules
bun dev               # DevOne on http://localhost:3000
bun desktop:dev       # Electron window pointing at it
```

To run the full local app (embedded database and bundled server) without packaging it:
`cd desktop && node prepare-server.mjs && bun run start`.

## Window

On Linux and Windows the window has no system title bar: DevOne's top bar moves the window, and the
minimize, maximize and close buttons sit in its top right corner. macOS keeps its own title bar.

Opening DevOne again, or **File → New Window** (Ctrl/Cmd+Shift+N), opens another window. Windows
share one sign-in, database and set of agents.

On the Agents page, Ctrl+W (Cmd+W on macOS) closes the current terminal or session, also while a
terminal has focus, so it doesn't delete a word there. **File → Close Window** is Ctrl/Cmd+Shift+W.
Quitting asks for confirmation, and so does closing the last window on Linux and Windows.

## Agents

The app includes [Paseo](https://github.com/getpaseo/paseo), built from DevOne's copy of its
source in [`paseo/`](../paseo/UPSTREAM.md), and runs it while DevOne is open, on `127.0.0.1` only. The **Agents** page shows it, already signed in, with
a password the app creates and keeps like its other secrets. Its data is in the `paseo` folder of
the data folder, apart from any Paseo you installed yourself. Claude Code, Codex and other agents
are not included: install and sign in to them as usual. Quitting DevOne stops them.

Relay starts off. Turn it on under **Settings → Mobile** on the Agents page, then use **Pair a
device** there or **Agents → Remote access…**. The built-in Paseo connects through DevOne's relay
(`relay.dev-one.site:443`), and pairing links open DevOne's Paseo page (`https://paseo.dev-one.site`),
both from `deploy/cloudflare` (see [agents.md](agents.md)). DevOne writes these into Paseo's
`config.json` at every start, so changing them in Paseo's settings does not last.

To use a different relay, set it in `config.json` and restart. This also overrides the switch in
Paseo's settings:

```json
{ "relay": "relay.example.com:443" }
```

Then choose **Agents → Remote access…** (or search **Remote access** on the Agents page), and paste
the pairing link and password into **Agents → Add a device** on the web. Without a relay, nothing
connects from outside.

The agents use DevOne's colours (`desktop/theme-plugin`, the `devone` theme colors), following light and dark. On the web,
choose **DevOne Dark** or **DevOne Light** under Paseo's **Settings → Appearance** after adding the
computer.

The app signs the page in and picks the colours by writing Paseo's saved settings
(`desktop/paseo.js`). Check that when taking a new Paseo release or changing its storage.

### Changing Paseo

Edit the code in `paseo/`, note the change in `paseo/UPSTREAM.md`, then run `bun paseo:build`
(`bun desktop:build` runs it too). It installs Paseo's own dependencies with npm, builds it and
puts the result in `desktop/paseo-runtime/`. The first build takes several minutes and about 5 GB
of disk. The web page for remote access is built from the same code (see [agents.md](agents.md)).

## Build installers

```bash
bun desktop:build
```

This runs `desktop/prepare-server.mjs` (a `BUILD_STANDALONE=true` Next.js build, copied with
`public/`, `.next/static` and `prisma/migrations` into `desktop/server`) and then electron-builder,
which writes to `desktop/dist`:

| OS      | Installer                                                        |
| ------- | ---------------------------------------------------------------- |
| macOS   | `.dmg`, and a `.zip` for updates                                 |
| Windows | `.exe` (NSIS)                                                    |
| Linux   | `.deb` (Debian, Ubuntu) and `.rpm` (Fedora, RHEL, openSUSE); `rpmbuild` must be installed |

Build each platform on that platform (for example a CI matrix): the Postgres binaries and the
server's native modules (`sharp`, `ssh2`'s optional bindings) are installed for the OS that runs
the build.

## Release

The **Desktop** workflow (`.github/workflows/desktop.yml`) ships the app. To release, bump
`version` in the root `package.json` (the desktop app takes its version from there) and merge to
`main`. If no `v<version>` tag exists yet, the workflow builds the macOS (Apple silicon DMG),
Windows (NSIS installer) and Linux (`.deb` and `.rpm`) installers on their own runners and
publishes them as the GitHub Release `v<version>`. Pushes that keep the version unchanged build
nothing; pull requests that touch `desktop/` build the Linux packages only. It can also be run by
hand from the Actions tab.

Each build also writes `latest.yml`, `latest-mac.yml` or `latest-linux.yml` and `.blockmap`
files, which the workflow attaches to the release next to the installers. The installed app reads
them to update itself.

## Updates

The installed app (`desktop/updater.js`, built on `electron-updater`) checks DevOne's GitHub
Releases 10 seconds after it starts and every 4 hours, and downloads a newer version in the
background. While it downloads, the sidebar shows its progress. When it is ready, an **Update**
button appears at the bottom of the sidebar: it stops the server, agents and database cleanly,
installs the new version and restarts DevOne. **Help → Check for Updates…** checks right away.

| OS      | How it updates                                                                     |
| ------- | ---------------------------------------------------------------------------------- |
| Windows | Installs silently. A downloaded update is also installed when you quit DevOne.     |
| Linux   | Installs the new `.deb` or `.rpm` with `dpkg` or `dnf`/`rpm`, asking for your password. DevOne stays usable while it installs, then restarts on the new version (`desktop/linux-install.js`). |
| macOS   | macOS only installs updates into a Developer ID–signed app. Unsigned builds show **Get &lt;version&gt;**, which opens the release page to download the `.dmg`. In-app updates turn on by themselves once releases are signed. |

Updates log to `devone.log` with the `[updates]` prefix. The button shows in the DevOne page of
any server version that has it; **Help → Check for Updates…** works whichever server you use.
`bun desktop:dev` doesn't check for updates.

## Connect to your own database

Choose **Built-in database** or **My own PostgreSQL** on first launch or in
**File → Connection…**. Existing local installs keep their database and session.

1. For **My own PostgreSQL**, enter a URL such as
   `postgresql://user:password@host:5432/database`. Add `?sslmode=require` if it requires TLS.
2. **Test connection** checks it. **Save and restart** tests it again, then applies the change.

The app's own screens (boot screen and this window) live in `desktop/ui/` and follow the system
light or dark theme. The boot screen shows the real startup stages (database, migrations, server)
with how long each took.

The URL is stored with the OS keychain (`database-url.bin`, or a user-only `.txt` file without a
keyring), not in `config.json`. Prisma migrations are applied to that database on every start, so the
database must exist and the user needs permission to create tables. Choose **Built-in database** to
go back.

Switching databases doesn't copy data: DevOne uses whatever is in the database you point it at, and
the other one is left untouched. If a saved database can't be reached at launch, the error dialog
offers **Connection…** so you can fix or replace the URL.

## Data and settings

Everything the app keeps is in its data folder:

| OS      | Folder                                         |
| ------- | ---------------------------------------------- |
| macOS   | `~/Library/Application Support/devone-desktop` |
| Windows | `%APPDATA%\devone-desktop`                     |
| Linux   | `~/.config/devone-desktop`                     |

- `postgres/`: the database. Back up this folder (with the app closed) to back up your data.
- `encryption-key.*`: `DEVONE_ENCRYPTION_KEY`, generated on first launch. It protects stored
  provider tokens and SSH credentials; back it up with the database, since losing it makes them
  unrecoverable.
- `database-url.*`: your own database's URL, if you set one in the app.
- `database-password.*`: the local database's password, generated on first launch.
- `devone.log`: what the database and server printed during the last launch. If DevOne can't
  start, the error dialog shows PostgreSQL's own message and points to this file.

Both secrets are encrypted with the OS keychain (`safeStorage`, the `.bin` files). On Linux without
a keyring (gnome-keyring or KWallet) they are stored as `.txt` files readable only by you.

`config.json` is optional; the defaults need no changes:

```json
{
  "url": "",
  "databaseUrl": "",
  "port": 31337,
  "env": {}
}
```

- `databaseUrl`: use this PostgreSQL instead of the built-in one. The app applies the migrations to
  it on start. Prefer the in-app setting above, which keeps the URL (and its password) encrypted.
- `port`: the local server listens on `http://127.0.0.1:<port>`, which is also its
  `DEVONE_APP_URL`. Register `http://127.0.0.1:31337/api/auth/<provider>/callback` with GitHub or
  GitLab if you want OAuth sign-in; personal access tokens work without it.
- `url`: the server origin saved by **File → Connection…**. The `DEVONE_URL` environment variable overrides it and hides the connection setting.
- `env`: any other DevOne environment variables (see `env.example.txt`). Demo mode can't be turned
  on in the desktop app.

## Troubleshooting

- **"DevOne could not start"**: the dialog includes PostgreSQL's output, and `devone.log` (with
  `postgres.log`, the database server's own log) in the data folder has the full launch log. The
  server is started with `pg_ctl`, which also lets it run from a Windows administrator account. A PostgreSQL left running by a DevOne that crashed is stopped
  automatically on the next launch, and a database folder left half-created by a failed first
  launch is created again.

## Limits

- In local mode, provider webhooks need a route to the desktop computer to deliver updates.
- Installers aren't code-signed; macOS Gatekeeper and Windows SmartScreen will warn until signing
  is configured in `desktop/electron-builder.config.cjs` and the certificates are added to the
  workflow as secrets.
