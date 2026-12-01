# Desktop server connection, Clerk sign-in and Git tokens — implementation plan

> **For agentic workers:** execute task by task (superpowers:executing-plans). Steps use `- [ ]`.

**Goal:** Enter a self-hosted DevOne URL once in Desktop, sign in through the browser with that
server's Clerk, and see the same workspace as on the web. Signed-in settings let each person paste,
replace and remove GitHub and GitLab personal access tokens.

**Architecture:** Clerk is an OAuth identity provider; DevOne keeps its own sessions, users and
database. Desktop is a window onto the server: the system browser signs in, then hands Desktop a
one-time code over a loopback redirect with PKCE. Tokens stay in the existing encrypted
`GitConnection`.

**Stack:** Next.js 16, Prisma 7, Electron, `node:crypto`, `node:http`. No new dependency.

## Decisions

| Decision | Why |
|---|---|
| Use a **Clerk OAuth application** (authorization code + S256 PKCE), not `@clerk/nextjs` | One prebuilt Docker image works for every host: no build-time publishable key, no Clerk domain setup per DevOne domain, no second session system. Every existing `requireUser()` stays as it is |
| Identity is `(issuer, sub)`; never match by email or username | Matching on those allows account takeover |
| Existing owners link Clerk from a signed-in DevOne session | Same `User.id`, so projects, memberships, role and connections stay attached |
| "Remove token" clears the secret and keeps the connection row | Deleting the row cascades to `Repository`, `ProjectRepository` and `IssueGitLink`, for teammates too |
| Loopback redirect, not a `devone://` scheme | Works in dev and every package without OS registration, and the code can only reach the same machine |
| Desktop keeps Built-in and My own PostgreSQL | Existing local installs must keep their data |
| Clerk unset means today's sign-in, unchanged | Existing servers, local Desktop mode and the demo are unaffected. Unsetting Clerk is also the lockout recovery |

Clerk facts, from its docs ([OAuth](https://clerk.com/docs/guides/configure/auth-strategies/oauth/how-clerk-implements-oauth),
[IdP](https://clerk.com/docs/advanced-usage/clerk-idp)): endpoints are `/oauth/authorize`,
`/oauth/token` and `/oauth/userinfo` on the instance's Frontend API URL; PKCE `S256` applies to
confidential clients; the token endpoint supports `client_secret_basic` (not post); userinfo returns
`sub`, `preferred_username`, `name`, `picture`. Not documented, so check in Task 7: localhost
redirect URIs and whether banned users are refused.

## Global constraints

- Commit only when the repository owner asks.
- The tree already has uncommitted Agents work. Save `git diff` and `git status` first. Make additive
  edits only in these dirty files: `package.json`, `src/app/account/page.tsx`,
  `src/i18n/messages/{en,fil}.ts`. Leave the other dirty or untracked Agents files alone, including
  `src/app/page.tsx` and `scripts/check-core.ts`.
- **A live DevOne (`devone-local`, `next start` on port 3000) runs from this checkout's `.next` and
  database.** Never run `next build`, `prisma migrate` or `test:db` against them. Run `test:db` with
  an explicit throwaway `DATABASE_URL` and `DEVONE_ENCRYPTION_KEY`. Build in a scratch copy without
  `.env` or `.next`, using another port. Do not restart or upgrade `devone-local`; hand that to the owner.
- Never log, return or audit a token, authorization code, verifier, client secret or session token.
- Icons from `@/components/icons`; new account and admin text in `en.ts` and `fil.ts`.

## Review focus

- An unknown Clerk identity never becomes or merges into an existing user automatically.
- A disabled user, or one who left a required org, is refused on the Clerk path too.
- Removing or failing to replace a token leaves the project's repositories and issue links intact.
- Remote pages get no Electron API, and an old server, http LAN URL or offline server gets a clear error.
- Local Desktop installs start exactly as before.

---

## Task 1: Schema and identity hardening

**Files:** modify `prisma/schema.prisma`, `src/features/auth/service.ts`, `src/features/git/service.ts`,
`src/features/account/service.ts` (types), `src/app/account/page.tsx`,
`src/features/admin/components/users-table.tsx`, `scripts/check-database.ts`; create
`prisma/migrations/20261130120000_clerk_desktop_tokens/migration.sql`.

Schema (additive; no row is rewritten or deleted):

```prisma
// User
provider       GitProvider?   // was required; null for people who only use Clerk
providerUserId String?
clerkIssuer    String?
clerkUserId    String?
desktopCodes   DesktopLoginCode[]
@@unique([clerkIssuer, clerkUserId])

// GitConnection
encryptedToken String?        // null after "Remove token"

model DesktopLoginCode {
  id            String   @id @default(cuid())
  codeHash      String   @unique
  codeChallenge String
  userId        String
  expiresAt     DateTime
  createdAt     DateTime @default(now())
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([expiresAt])
}
```

- [ ] Write the migration as `DROP NOT NULL` on three columns, `ADD COLUMN` for two, one unique
      index and one table. Keep `@@unique([provider, providerUserId])`; PostgreSQL allows many nulls.
- [ ] `connectionToken()`: throw `ProviderAuthenticationError` when `encryptedToken` is null.
      `listConnectionsForUser()`: only rows with a token.
- [ ] **Close an existing takeover hole.** `signInWithToken` finds a user by `(provider,
      providerUserId)` and ignores the GitLab host, so a hostile GitLab that reports someone's
      numeric ID signs in as that person. For an existing user, also require one of *their*
      connections to match `(provider, providerUserId, identity.baseUrl)`; otherwise refuse before
      any write. Sign-in rows can never be deleted, so this binding persists.
- [ ] `listAssignableCollaborators`: match `provider` + `providerUserId` + `baseUrl` through a user's
      connections, so Clerk-only users are assignable and hosts are not mixed up.
- [ ] Handle a null provider in the profile and admin table (Clerk label and a neutral icon).
- [ ] Checks in `check-database.ts`: a user, project, membership, repository and issue link made
      before the change are unchanged; two null-provider users coexist; the wrong-host GitLab sign-in
      writes nothing. Split the user lookup out of `signInWithToken` so it runs without `next/headers`.
- [ ] Apply the migration to a throwaway database populated at the previous migration and compare row
      counts per table.

**Rollback:** older images cannot read a null `provider` or token. Document a database backup before
upgrading, and that rollback is safe only until the first Clerk-only user or removed token.

## Task 2: Token settings

Add and replace already exist in My account → Connected accounts, so extend them.

**Files:** modify `src/features/account/{service,actions}.ts`,
`src/features/account/components/connections-settings.tsx`, `src/features/git/actions.ts`,
`src/features/devops/actions.ts` (error text), `en.ts`, `fil.ts`, `scripts/check-database.ts`.

**Interfaces:** `clearConnectionToken(userId, connectionId): Promise<void>`;
`listConnections` adds `hasToken: boolean`, `canRemoveToken: boolean`.

- [ ] `connectAccount`: before writing, call `getIdentity` **and** `getRepositories` with the pasted
      token, so one that cannot list repositories never replaces a working one. Write with a
      condition on `(userId, provider, baseUrl, providerUserId)` so a concurrent replace cannot store
      another account's token. Handle a unique conflict as "try again".
- [ ] `connectAccountAction`: rate-limit by user with `authRateLimitKey('connect:' + provider, null,
      user.id)`; clear on success. Set the token maximum to 2048, matching sign-in.
- [ ] `clearConnectionToken`: `updateMany` scoped by `id` and `userId`, setting the token, refresh
      token and expiry to null; count 0 means not found. Audit `account.connection.clear`.
- [ ] `canRemoveToken` is true unless this is the sign-in connection and either the person isn't
      linked to the configured Clerk, or that provider has an org restriction (clearing it would
      lock them out).
- [ ] Keep `removeConnection` (with its existing warning) as **Delete connection**, offered only on a
      row without a token that isn't the sign-in connection. Enforce both conditions in the service.
- [ ] Component: rows show "No token", **Paste token** or **Replace**, and **Remove token**. The
      confirmation says repositories stay linked but Git and pipelines stop working for everyone
      using this connection. Add an empty state for Clerk-only users. Token input:
      `type=password`, `autoComplete='off'`, `spellCheck={false}`; clear it on close.
- [ ] Replace "Your stored token was rejected. Sign in again." with "Add a new token under My account
      → Connected accounts".
- [ ] Checks: invalid token keeps the old ciphertext byte for byte; another user's connection ID is
      refused for clear and delete; clearing keeps `Repository`, `ProjectRepository` and
      `IssueGitLink`; pasting again restores access; a different account on that host is refused;
      serialized `listConnections` output contains neither plaintext nor ciphertext.

Members of a project already read its linked repositories through the linker's token
(`openRepository`). Keep that. Ownership scoping covers managing, listing and linking with a connection.

## Task 3: Clerk sign-in and account linking

**Files:** create `src/lib/auth/clerk.ts` (config, URL, exchange, userinfo),
`src/features/auth/clerk-service.ts` (account decisions), `src/app/api/auth/clerk/route.ts`,
`src/app/api/auth/clerk/callback/route.ts`, `src/features/account/components/clerk-link-card.tsx`,
`scripts/check-clerk.ts`. Modify `src/features/auth/{actions,service}.ts`, `login-form.tsx`,
`src/app/login/page.tsx`, `src/app/account/page.tsx`, `src/features/git/service.ts`,
`next.config.ts`, `env.example.txt`, `compose.yaml`, `package.json`, `en.ts`, `fil.ts`.

**Interfaces:**

```ts
getClerkConfig(env?): { issuer: string; clientId: string; clientSecret: string } | null
exchangeClerkCode(config, { code, verifier, redirectUri }, fetcher?): Promise<ClerkIdentity>
interface ClerkIdentity { issuer: string; sub: string; username: string | null; name: string | null; avatarUrl: string | null }
type ClerkIntent = 'signin' | 'register' | 'link'
resolveClerkSignIn(identity, intent, linkUserId?): Promise<{ ok: true; userId: string } | { ok: false; reason: ClerkRefusal }>
```

- [ ] Config: `DEVONE_CLERK_ISSUER`, `DEVONE_CLERK_CLIENT_ID`, `DEVONE_CLERK_CLIENT_SECRET` and
      `DEVONE_APP_URL`. Off if any is missing or in demo mode. Issuer is an `https` origin (loopback
      `http` outside production, for tests). Pass these and `DEVONE_APP_URL` through `compose.yaml`,
      which currently omits it.
- [ ] Start: scope `openid profile`, 32-byte state, PKCE verifier. Cookie `devone_clerk_state`:
      `encryptSecret` of `{state, verifier, intent, userId, expiresAt}`, httpOnly, Lax, Secure in
      production, path `/api/auth/clerk`, 10 minutes. Set it on the start response and delete it first
      thing in the callback.
- [ ] GET starts `signin` only. `register` and `link` start from server actions (CSRF-checked) that set
      the cookie and return `/api/auth/clerk?continue=1`, opened as a full navigation; that GET only
      redirects from an existing valid cookie. Keeping the first hop same-origin lets Desktop catch it
      (Task 5). `link` records the current user and the callback requires that user to be signed in.
- [ ] Exchange: `client_secret_basic` with form-encoded ID and secret, `redirect: 'error'`, 10 s
      timeout, `cache: 'no-store'`, Zod-parsed userinfo. Discard the Clerk tokens. Redirects use
      `getAppUrl()`, never the request host.
- [ ] Decide, in a Serializable transaction:

| Identity | Intent | Result |
|---|---|---|
| Linked, enabled, org check passes | signin, register | Sign in, update `lastLoginAt` only |
| Linked, disabled or org check fails | any | Refuse |
| Unknown | signin | `/login` offers "I already use DevOne" and, if policy allows, "Create account" |
| Unknown | register | `decideRegistration()`: admin on allowed bootstrap, member on allowed registration, else refuse |
| Unknown, current user unlinked (or linked to an old issuer) | link | Link; audit `account.clerk.link` |
| Linked to the same user | link | Success, no change |
| Linked to another user, or the user has another Clerk ID at this issuer | link | Refuse, change nothing |

- [ ] Org restriction: if `user.provider` has an allowed list, check memberships with that identity's
      stored connection; no token, a rejected token or a provider error refuses. A Clerk-only user is
      refused if any list is set. Add `identityMemberships(userId)` to `git/service.ts` for this.
- [ ] New users: sanitised `preferred_username`, then name, then `user`; add a suffix until unique
      ignoring case, since members are added by username. Linking never overwrites the existing
      username, name, avatar or role.
- [ ] Provider sign-in (pasted token **and** provider OAuth) while Clerk is configured: only an
      existing user not linked to this issuer may use it; check before the connection upsert. New
      people get "Sign in with Clerk". Linked people get "This account signs in with Clerk".
- [ ] Login page with Clerk: primary **Continue with Clerk**; the old form sits under "Existing
      account? Sign in once to link it". Without Clerk: unchanged. After such a sign-in, the account
      page shows the link card.
- [ ] Rate-limit the callback with the existing limiter when a trusted address is available. Add
      `/api/auth/` and `/login/desktop` to the request-log ignore list.
- [ ] `check-clerk.ts` (fake fetcher; add to `bun run test`): config gating, PKCE challenge, Basic
      header, missing `sub`, error and oversized responses. `check-database.ts`: every table row,
      concurrent bootstrap gives one admin, concurrent link gives one owner, username suffixing,
      linked user keeps the same ID, projects, role and connections.

## Task 4: Desktop handoff on the server

**Files:** create `src/lib/auth/desktop-login.ts`, `src/app/api/desktop/route.ts`,
`src/app/api/auth/desktop/route.ts`, `src/app/api/auth/desktop/token/route.ts`,
`src/app/login/desktop/page.tsx`, `src/features/auth/components/desktop-approval.tsx`. Modify
`src/features/auth/{actions,schema}.ts`, `login-form.tsx`, `src/app/login/page.tsx`, both provider and
Clerk callbacks, `scripts/check-database.ts`.

1. Desktop opens `GET /api/auth/desktop?state&challenge&port`. Zod checks: 43-character base64url
   state and challenge, port 1024–65535. Store them in httpOnly cookie `devone_desktop_login`
   (10 minutes, Lax, path `/`) and redirect to `/login/desktop`.
2. Signed out: go to `/login`. `afterSignInPath()` returns the constant `/login/desktop` while that
   cookie is valid, else `/`. Use it in `loginAction`, both callbacks and the signed-in redirect on
   `/login`. No `next` parameter, so no open redirect.
3. `/login/desktop` shows the account and server, with **Open DevOne Desktop** and **Cancel**. Approval
   is a server action that stores a hashed 32-byte code (60 s), clears the cookie and returns
   `http://127.0.0.1:<port>/callback?code&state`. Cancel returns `error=access_denied&state`.
4. `POST /api/auth/desktop/token` with `{code, verifier}`.

- [ ] Token route: require `application/json` and no foreign `Origin` (blocks cross-site login), send
      no CORS headers, delete the code atomically *before* checking expiry and PKCE (any attempt burns
      it), recheck disabled and demo-expired, `createSession`, return 204 with `no-store` and the normal
      httpOnly cookie. One generic 400 for every failure. Delete expired codes when issuing.
- [ ] `GET /api/desktop` returns `{ app: 'devone', desktopLogin: 1 }`, or `desktopLogin: 0` in demo
      mode, where the other routes refuse. No user data, no authentication.
- [ ] Works with any sign-in method, so Desktop also reaches a server without Clerk.
- [ ] Checks: replay, expiry, wrong verifier, concurrent double exchange (one wins), user disabled
      after approval, code hash only in the database, demo refusal.

## Task 5: Desktop connection and sign-in

**Files:** create `desktop/server-url.js`, `desktop/sign-in.js`, `desktop/ui/connect.html`,
`desktop/connection-test.cjs`. Modify `desktop/main.js`, `desktop/splash-preload.js`,
`desktop/settings-preload.js`, `desktop/ui/settings.html`, `desktop/electron-builder.config.cjs`
(add the two modules to `files`, or packaged builds fail).

**Interfaces:**

```js
serverOrigin(input)   // → origin; throws a readable Error
partitionFor(origin)  // → 'persist:server-' + sha256(origin) prefix
startSignIn({ origin, openExternal, timeoutMs }) // → { result: Promise<{code, verifier}>, cancel() }
```

- [ ] `serverOrigin`: add `https://` when no scheme; `http` only for localhost, 127.0.0.1 or [::1];
      refuse credentials, path, query and hash. For an existing plain-http LAN `config.url`, show the
      HTTPS explanation and the connection window; do not delete the setting.
- [ ] Settings: first tile **DevOne server** with a URL, then the two existing tiles. Preselect it on
      first run, otherwise the current mode. Note that local data stays on this computer and isn't
      copied. `server:save` probes `/api/desktop` (10 s, manual redirects, no certificate bypass):
      redirect names the other origin; 404 or `desktopLogin` ≠ 1 says the server must be updated. Save
      `config.url` and `setupDone` only after success, then relaunch. Built-in or PostgreSQL save
      clears `config.url`; server mode never touches `database-url.*`, keys or `postgres/`.
- [ ] Startup: recompute remote after first run. Remote mode never calls `startLocalServer`. Rename the
      menu item **Connection…** and enable it in remote mode, except when `DEVONE_URL` is set. Keep
      `DEVONE_URL` > `config.url` > local.
- [ ] Remote window uses `partitionFor(origin)`. Local mode keeps the default session, so existing
      local users stay signed in. Set `mainWindow` again on macOS `activate`.
- [ ] No session cookie, or navigation to `/login` (`will-navigate`, `will-redirect`, `did-navigate`,
      `did-navigate-in-page`): show `connect.html` with the server, **Sign in with browser**,
      **Cancel** while waiting, and **Change server**. A main-frame load failure (ignore -3) shows the
      same screen with **Retry**.
- [ ] `startSignIn`: listener on `127.0.0.1:0`; accept only `GET /callback` with the exact Host; compare
      state in constant time; wrong state gets 400 and keeps waiting; reply with a plain "Return to
      DevOne" page (`no-store`, `no-referrer`); close after one result, cancel, quit or 5 minutes. One
      attempt at a time; changing server cancels it.
- [ ] Exchange in the main process with that partition's `session.fetch` (`credentials: 'include'`,
      `redirect: 'error'`) against the attempt's stored origin, never one from the callback. Confirm
      `devone_session` is in the partition, flush cookies, load the origin, focus the window. Electron's
      docs don't clearly state that response cookies are stored, so test this first; if not, parse that
      one header in the main process and use `cookies.set`.
- [ ] Isolation: the preload exposes its API on `file:` pages only, and every handler checks the
      sender is the main window **and** its frame is the expected local file. Remote main window: send
      off-origin navigation to the system browser. `/api/auth/*` navigation opens `<origin>/account`
      in the browser instead (the link flow needs the browser's cookies). `openExternal` allows only
      `http`, `https`, `mailto` and `vscode`. Apply the same guard to child windows. Permissions:
      allow the server origin and a loopback frame only what Agents and drawings use (clipboard,
      microphone, fullscreen, local network); deny the rest.
- [ ] Logout deletes the server session, then shows `connect.html`. Cookies stay separate per server.
- [ ] `connection-test.cjs` (plain Node): URL table, partition separation, state mismatch then success,
      cancel, timeout, wrong path and Host, verifier/challenge pair, port closed afterwards, and a code
      from server A refused by a fake server B.

## Task 6: Docs and CI

**Files:** `docs/desktop.md`, `docs/deployment.md`, `docs/tech-stack.md`, `README.md`, `SECURITY.md`,
`CHANGELOG.md` (Unreleased), `env.example.txt`, `.github/workflows/desktop.yml`, `package.json`.

- [ ] Server owner: back up; create a Clerk application and enable GitHub or other methods; add an OAuth
      application with callback `<DEVONE_APP_URL>/api/auth/clerk/callback`, scopes `openid profile`,
      consent screen on; set the variables; link the existing administrator **before** announcing it.
- [ ] Explain: blocking someone in Clerk doesn't end DevOne sessions, so also disable them in DevOne
      Admin; changing Clerk instance needs relinking; a GitLab URL change needs linking first;
      recovery is to unset Clerk and restart (Clerk-only people cannot sign in until it returns).
- [ ] User flow: URL → browser → workspace → My account → Connected accounts → paste token. List the
      scopes already shown in the app.
- [ ] Run `connection-test.cjs` in `bun run test` and on all three desktop CI systems; keep
      `smoke-test.cjs` (it covers the new migration).

## Task 7: Verification

- [ ] `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run test`;
      `lint:strict` has 20 known old warnings, so compare rather than claim it passes.
- [ ] Throwaway database: `db:deploy`, `test:db`, then `node desktop/smoke-test.cjs`.
      Scratch copy: `bun run build`, then the same with `BUILD_STANDALONE=true`.
- [ ] Browser, with a fake issuer: each table row, cancel, state mismatch, replay, expired cookie,
      legacy sign-in then link, and Clerk unset.
- [ ] Electron, against the scratch server: first run, sign in, reopen without signing in, cancel,
      denial, offline then retry, logout, two servers with separate sessions, old server, and an
      existing local install still opening its own projects. `/agents`, a drawing and VS Code links work.
- [ ] Same project IDs on web and Desktop; a second user cannot see or manage the first user's
      connection; search logs, RSC payloads and audit rows for planted fake secrets.
- [ ] Live, only with credentials the owner supplies through a secret prompt: a Clerk development
      instance (including localhost redirect and a banned user), one GitHub and one GitLab token
      listing repositories. Report as **not verified** if unavailable.
- [ ] Final `git diff` against the saved baseline: the Agents changes are all still there.

## Out of scope

Automatic Git token creation, Clerk Organizations, email matching, account merging, Clerk unlinking,
copying local data to a server, several open servers at once, base-path installs, plain-http LAN
servers, and enforcing `DEVONE_GITLAB_ALLOWED_HOSTS` (documented but not enforced today; report it).
