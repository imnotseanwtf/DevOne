# Paseo inside DevOne Desktop — design

Date: 2026-12-01. Status: draft, awaiting approval.

## Intent

DevOne Desktop is where agents run: Paseo is part of the app, with no separate Paseo install or
app. DevOne on the web is the remote control for it, through the installation's own relay.

## Goals

- Opening **Agents** in DevOne Desktop shows Paseo at once: no setup steps, address or password
  typing.
- **Remote access** in the desktop app gives a pairing link and password to paste into the web's
  **Add a device**.

## Non-goals

- No copy of Paseo's source. DevOne depends on the published `@getpaseo/cli` package.
- No features that exist only in Paseo's desktop app (built-in browser, SSH connections).
- Claude Code, Codex and other agents are not bundled; people install and sign in to them.

## Anti-goals

The work has failed if an existing desktop install stops starting, if a hosted DevOne page can
read the Paseo password, or if the desktop's Agents page depends on the internet.

## Approaches

| Approach | Trade-off |
|---|---|
| **Run Paseo's published package inside the app (chosen)** | Small code, updates by version, bigger installer |
| Require the Paseo app | Rejected: the owner wants one app |
| Move Paseo's source into DevOne | Two interface stacks to maintain |

## Design

### Server (`desktop/paseo.js`, new)

- Starts `paseo daemon run` with the app's own engine (`ELECTRON_RUN_AS_NODE=1`) and stops it,
  including its terminals, when the app quits.
- Data in `userData/paseo`, listening on `127.0.0.1` only, default port 31338.
- Web app on. Voice and dictation off, so nothing is downloaded.
- Password: random, made once, kept like the app's other secrets.
- Agents need the person's shell `PATH`; it is read from the login shell on Linux and macOS.
- If Paseo can't start, DevOne still starts and the Agents page says why in the log.

### Showing it

- The app puts the local Paseo address in a cookie for the DevOne origin it is showing. The
  Agents page uses it when it is a loopback address, ahead of `DEVONE_PASEO_WEB_URL`. This works
  for both the built-in server and a hosted DevOne, and gives web pages no Electron API.
- When the Paseo frame loads, the app writes the connection, with the password, into that frame's
  own storage (`@paseo:daemon-registry`) and reloads it once. Only the Paseo origin gets it.

### Remote access

- `config.json` gains `"relay": "relay.example.com:443"`. Empty means remote access is off and
  Paseo makes no outside connection.
- Menu **Agents → Remote access…**, also **Remote access** in the command palette on desktop,
  shows a dialog with **Copy pairing link** and **Copy password**.

### Packaging

`@getpaseo/cli` is a desktop dependency; `paseo.js` joins the packaged files.

## What the test showed (2026-12-01, Linux)

| Check | Result |
|---|---|
| Paseo 0.18.1 server on Electron 44.5.1's engine | Runs; web app served |
| Real terminal in it | Command ran and printed its output |
| New window connects by writing the saved connection first | Connected with no typing |

Not tested: packaged installers, macOS, Windows, real agents.

## Limits

- Quitting DevOne stops agents; the web can't reach the computer until it is open.
- The packaged app grows by several hundred MB (the test install with Paseo's dependencies was
  about 700 MB unpacked).
- The writing of the saved connection relies on Paseo's internal storage format, so it must be
  checked when the Paseo version changes.

## Left to the builder

Dialog wording, log messages and how the port is chosen when 31338 is taken.
