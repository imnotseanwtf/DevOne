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

The two pages talk with `postMessage` (`src/features/agents/bridge.ts`). DevOne never receives
Paseo's password; it receives each chat's title, project, Git remote, branch, agent, state and time. Paseo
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
