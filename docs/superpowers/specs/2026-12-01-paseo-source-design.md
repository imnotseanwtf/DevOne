# Paseo's code inside DevOne

## Intent

DevOne Desktop runs Paseo (the agents) and the web version controls it remotely. Today
DevOne uses Paseo's published package, so only colors and small add-ons can change. The
code should live in DevOne so any part of it can be modified.

## Goals

- Paseo's source is in this repository, and DevOne builds its desktop app and its remote
  web page from that source.
- The first build behaves exactly like today's: same screens, DevOne colors, remote access.
- Later changes are ordinary edits to files in `paseo/`.

Not goals: removing the frame (that needs the screens rewritten as DevOne pages), the
Paseo phone apps, their desktop app, their website.

## Approaches

1. **Copy the code into DevOne (picked).** Change anything. We merge Paseo's new releases
   ourselves. The screens stay a separate app shown inside DevOne.
2. Rewrite the screens as DevOne pages. No frame, but a very large job.
3. Keep the published package. Least work, almost nothing can be changed.

## Design

- **Where:** `paseo/`, a plain copy of the `v0.18.1` release (the version already tested
  here). Left out: `packages/website`, `packages/desktop`, app-store files and translated
  readmes. About 84 MB. Their `LICENSE` stays, and `paseo/UPSTREAM.md` records the
  release and what we changed, as Apache 2.0 asks.
- **Separate project:** it keeps its own npm lockfile and tools. DevOne's type check,
  lint, format and Docker build skip `paseo/`.
- **Build:** one script runs `npm ci`, `build:server` and `build:daemon-web-ui` in
  `paseo/`, then packs the results.
- **Desktop:** installs those packed results in place of `@getpaseo/cli` from npm.
  `desktop/paseo.js` and Remote access stay as they are.
- **Web remote:** `deploy/cloudflare` publishes the web page built from `paseo/`, so
  changes show on both. The relay does not change.
- **Colors:** the current theme add-on stays for now.
- **CI:** the desktop workflow runs the build script before packaging.

## Left to the builder

Exact packing method, which of Paseo's other build files must be kept, and the checks.

## Done when

The packaged app built from `paseo/` starts the agents, opens a terminal with no errors,
pairs through the relay from the web page, and quits cleanly. A small visible edit in
`paseo/` shows up in both the app and the web page.
