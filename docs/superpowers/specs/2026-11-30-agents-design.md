# Agents: Paseo inside DevOne — design

Date: 2026-11-30. Status: draft, awaiting approval.

Screenshots come from a throwaway prototype: a copy of DevOne in demo mode and an isolated
Paseo 0.18.1, captured with Playwright. The chats use Paseo's built-in fake agent, so their
text is test data. The local folder path and machine name were replaced in the captures.

## Intent

DevOne gets a chat-style home for coding agents with the features of Paseo, while every
existing DevOne feature stays as it is.

## Goals

- An **Agents** page shows Paseo's own web app inside DevOne.
- It is DevOne's home page.
- All other pages keep working.

## Non-goals

- No rebuild or copy of Paseo's interface or server.
- DevOne does not store Paseo passwords, chats or code.
- No separate DevOne chatbot. The docs **Ask AI** panel stays.

## Anti-goals

The work has failed if an existing page stops working, or if someone without Paseo is left
looking at an empty or broken page.

## Approaches

| Approach | Trade-off |
|---|---|
| **Embed Paseo's web app (chosen)** | Small, and updates with Paseo. It keeps Paseo's look and needs Paseo on the machine |
| Rebuild natively with Paseo's library | Matches DevOne, but is months of work and always behind |
| Merge Paseo's source | Two interface stacks to maintain in one app |

## Screens

### Agents, with an agent waiting for approval

The DevOne sidebar starts as icons, so Paseo's own sidebar is the main navigation.

![Agent chat with a plan waiting for approval](2026-11-30-agents-design/agents-approval.png)

### Agents, reviewing changes

![File changes and diff inside DevOne](2026-11-30-agents-design/agents-diff.png)

### First sign-in

The password is typed into Paseo's frame. DevOne cannot read it.

![Paseo connection form inside DevOne](2026-11-30-agents-design/sign-in.png)

### Paseo not reachable

![Setup instructions](2026-11-30-agents-design/setup.png)

### Existing pages

One menu entry is added; the page is unchanged.

![Board with the new Agents menu entry](2026-11-30-agents-design/board.png)

## Design

### Page and navigation

- New route `/agents`, using `DashboardShell` with a `compact` option that starts the sidebar
  as icons.
- **Agents** is the first item in `src/config/nav-config.ts`, with its name in `en.ts` and
  `fil.ts`. It shows even when the person has no projects.
- The command palette gets it from the navigation config.
- `startPage` gains `agents` and it becomes the default. People who saved preferences keep
  their choice.

### Frame

- Full height under the header with nothing around it: no address, no buttons.
- `allow="clipboard-read; clipboard-write; microphone; local-network-access; loopback-network"`.
- Default address `http://127.0.0.1:6767`. It can be changed under **Advanced** on the setup
  screen, which **Set up Paseo** in the command palette also opens. It is kept in that browser.
  Only `http:` and `https:` addresses are accepted.
- Before showing the frame, two things a page may ask of another site: a `no-cors` request to
  `/api/health` (does anything answer?) and the web app's icon loaded as an image (is the web app
  on?). Neither needs a change to Paseo's allowed origins. They can't tell Paseo from another
  server with an icon on that port.

### States

| State | What shows |
|---|---|
| Checking | Spinner |
| Reachable, web app on | The frame |
| Reachable, no web app (the Paseo desktop app) | Steps to turn it on once, **Check again** |
| Not reachable | Setup steps, **Check again** |
| Hosted HTTPS site | The same, plus a note to allow local network access when the browser asks |
| Public demo | Agents is hidden and the start page is unchanged |

The address, **Open in a new tab** and **Show it anyway** are under **Advanced**.

### Together with the Paseo desktop app

Both are windows onto one Paseo server, so they show the same projects and chats. The desktop
app's server has no web app files, so it is pointed at a copy once:

```bash
npm install -g @getpaseo/cli
paseo daemon config set features.webUi.enabled true
paseo daemon config set features.webUi.distDir "$(npm root -g)/@getpaseo/cli/node_modules/@getpaseo/server/dist/server/web-ui"
paseo daemon restart
```

Quitting the desktop app stops its server by default, and DevOne then shows the setup screen.

### Setup shown to the person

```bash
npm install -g @getpaseo/cli
paseo daemon config set features.webUi.enabled true
paseo daemon set-password
paseo daemon start
```

### Code

`src/features/agents/components/`, the two files in `src/app/agents/`, and small edits to the
shell, navigation, preferences and translations. No new dependency, database change or server
route.

## What the prototype showed

| Check | Result |
|---|---|
| Paseo loads inside DevOne on `http://localhost` | Works |
| Sign-in, plan approval screen, file changes and diff | Shown in the frame |
| Still signed in after reload | Yes |
| Project pages load with the new menu entry | All 11 returned 200, no page errors during capture |
| Desktop app 0.18.1 and DevOne open on one server (hidden copy, isolated) | Same project and chat; permission and messages sync both ways |
| Pairing through a relay on its own hostname, inside DevOne | Works |
| Pairing kept in Brave, hosted DevOne with `app.paseo.sh` | Lost after the tab is closed 45 s; kept when the web app is on DevOne's own domain |
| HTTPS page to the local address, Chromium 158, permission not granted | **Blocked** (`ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`) |
| Same, with local network access granted | Paseo's welcome screen loads |

The HTTPS test used a simulated public address in a headless browser, so the browser's
permission prompt itself was not seen.

Not tested: Firefox, Safari, the Electron desktop app, a real hosted deployment, voice,
terminals, answering an approval, and real agents.

## Limits

- `127.0.0.1` means the device running the browser. A phone needs Paseo's mobile app, or an
  address on the computer that the phone can reach.
- DevOne's theme and shortcuts do not reach inside the frame. Paseo has a **Pure black** theme
  that matches DevOne's dark theme; the person picks it in Paseo.
- DevOne's address bar stays `/agents` while moving around inside Paseo.
- Paseo's built-in browser tools need Paseo's desktop app.

## Later

**Start agent** on a Board task, using `@getpaseo/client`. It gets its own design.

## Left to the builder

Wording, spacing and where the address field sits.
