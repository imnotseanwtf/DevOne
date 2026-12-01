# Paseo Source Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** DevOne keeps Paseo's source in `paseo/` and builds its desktop app and remote web page from it.

**Architecture:** `paseo/` is a plain copy of release `v0.18.1` with its own npm lockfile. `scripts/build-paseo.mjs` builds it, packs the packages and installs them into `desktop/paseo-runtime/`, which the desktop app runs and packages whole.

**Tech Stack:** npm workspaces (Paseo), bun (DevOne), Electron 44, wrangler.

**Spec:** `docs/superpowers/specs/2026-12-01-paseo-source-design.md`

## Global Constraints

- Source: tag `v0.18.1`, commit `57bdc689cc2db3b310e3588cf535137114a317d4`.
- Keep `paseo/LICENSE`; `paseo/UPSTREAM.md` records release, commit, removals and changes.
- Left out: `packages/website`, `packages/desktop`, `fastlane`, `.github`, translated readmes.
- DevOne's type check, lint, format, tests, Tailwind scan and Docker build skip `paseo/`.
- No commits or pushes (the user asks for those). No secrets printed.

## Review Focus

- Installing in `paseo/` must not add git hooks to DevOne's repository (Task 1).
- DevOne's ignore rules must not silently drop copied files (Task 1).
- A failed build must not leave a half-made runtime that packaging would accept (Task 2).
- A packaged app must never ship a runtime older than the source (Task 3).
- Quitting with a terminal open must leave no process behind (Task 5).

---

### Task 1: Copy the source

**Files:** Create `paseo/**`, `paseo/UPSTREAM.md`. Modify `paseo/package.json`, `paseo/package-lock.json`, `.gitignore`, `.dockerignore`, `tsconfig.json`, `.oxlintrc.json`, `.oxfmtrc.json`, `src/styles/globals.css`.

- [x] Export the tag's tracked files into `paseo/` without the left-out paths.
- [x] Remove the two workspaces and the `prepare` (lefthook) script from `paseo/package.json`; `npm install --package-lock-only --ignore-scripts`.
- [x] Add the exclusions; un-ignore `paseo/package-lock.json`.
- [x] Check: `git ls-files --others --exclude-standard paseo | wc -l` equals the number of copied files; `bun run typecheck`, `bun run lint:strict` match their counts from before.

### Task 2: Build script

**Files:** Create `scripts/build-paseo.mjs`. Modify `.gitignore` (`/desktop/paseo-runtime`), `package.json` (`"paseo:build"`).

**Produces:** `desktop/paseo-runtime/node_modules/@getpaseo/cli/bin/paseo`, with the web page at `.../@getpaseo/server/dist/server/web-ui`.

- [x] In `paseo/`: `npm ci`, `npm run build:server`, `npm run build:daemon-web-ui`.
- [x] `npm pack` highlight, protocol, client, plugin, relay, server, cli into a temp folder.
- [x] Install them into `desktop/paseo-runtime.tmp` (`npm install --omit=dev`, seeded with Paseo's lockfile for the same dependency versions), delete `@anthropic-ai/claude-agent-sdk-<os>-*`, then rename over `desktop/paseo-runtime`.
- [x] Check: git hooks unchanged; the runtime's `paseo --version` prints `0.18.1`.

### Task 3: Desktop uses the runtime

**Files:** Modify `desktop/paseo.js`, `desktop/package.json`, `desktop/bun.lock`, `desktop/after-pack.cjs`, `desktop/electron-builder.config.cjs`, root `package.json` (`desktop:*` scripts), `.github/workflows/desktop.yml`, `docs/desktop.md`.

- [x] `paseo.js` runs `path.join(__dirname, 'paseo-runtime', 'node_modules', '@getpaseo', 'cli', 'bin', 'paseo')`.
- [x] Remove `@getpaseo/cli` from desktop dependencies. `after-pack.cjs` copies the runtime to `resources/app/paseo-runtime`, fails when it is missing, and drops its earlier `@getpaseo` and SDK handling.
- [x] `desktop:build` runs `paseo:build` before packaging.
- [x] Check: `bun run test`, `bun run typecheck`, `bun run lint:strict`.

### Task 4: Remote web page from the source

**Files:** Modify `deploy/cloudflare/package.json`, `deploy/paseo/Dockerfile`, `deploy/paseo/compose.yaml`, `docs/agents.md`.

- [x] `web:files` copies the built `web-ui` from `paseo/` (building it first); the Dockerfile builds it from the `paseo/` context.
- [x] Check: `web:files` yields `public/index.html`, no file over 25 MiB.

### Task 5: Prove it

- [x] Package on a test copy; run the packaged-app test: start, signed in, colors light and dark, terminal with no Paseo errors, quit leaves nothing.
- [x] Pair from the web page through the relay.
- [x] Change one visible text in `paseo/packages/app`, rebuild, see it in app and web page, revert.

### Task 6: Hand over

- [x] Back up the local `devone` database, apply pending migrations, rebuild and restart `devone-local` (port 3000).
- [x] Set the desktop relay to `relay.dev-one.site:443`, start the new desktop app, remove test containers and copies.
- [ ] Ask before redeploying the Cloudflare web page (it is public).
