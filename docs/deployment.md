# Deployment

DevOne deploys anywhere Docker runs. The included Compose stack provides the application,
PostgreSQL, Redis, and a one-shot migration service.

## Required environment

Copy `env.example.txt` to `.env` and set at least:

```dotenv
POSTGRES_PASSWORD=a-long-random-password
DATABASE_URL=postgresql://devone:a-long-random-password@localhost:5432/devone
DEVONE_DOCKER_DATABASE_URL=postgresql://devone:a-long-random-password@postgres:5432/devone
DEVONE_ENCRYPTION_KEY=base64-encoded-32-byte-key
```

Generate the encryption key with `openssl rand -base64 32`. Losing this key makes stored provider
tokens unrecoverable. Do not store it in PostgreSQL. URL-encode reserved characters in the
password portion of both database URLs; keep `POSTGRES_PASSWORD` as the unencoded value.

Bootstrap the first administrator explicitly:

1. Set `DEVONE_ALLOW_BOOTSTRAP=true`.
2. Start DevOne and sign in with GitHub or GitLab. If Clerk is configured, choose **Continue with Clerk**; a new account is created on first sign-in.
3. Set `DEVONE_ALLOW_BOOTSTRAP=false` and restart the web service.

Bootstrap and new-user registration both default to disabled, so an internet visitor cannot claim
a fresh installation.

Optional controls:

- `DEVONE_AUTH_PROVIDERS`: comma-separated `github,gitlab` values.
- `DEVONE_ALLOW_BOOTSTRAP`: temporarily permits the first login to become administrator.
- `DEVONE_ALLOW_REGISTRATION`: lets new people get an account the first time they sign in. Defaults to `false`.
- `DEVONE_ALLOWED_EMAILS`: comma-separated emails that may sign in; see [Limit who can sign in](#limit-who-can-sign-in).
- `DEVONE_TRUST_PROXY`: set `true` only when the reverse proxy overwrites `X-Forwarded-For`.
- `DEVONE_POSTGRES_PORT` and `DEVONE_REDIS_PORT`: localhost-bound development ports.

## Vercel

The **Deploy with Vercel** button in the README creates your own copy. It asks for
`DATABASE_URL` (any PostgreSQL; with Neon, also set `DATABASE_URL_UNPOOLED`, see below) and
`DEVONE_ENCRYPTION_KEY` (`openssl rand -base64 32`). Then set `DEVONE_ALLOW_BOOTSTRAP=true` to
sign in as the first administrator, and turn it off again afterwards.

Only the `main` branch deploys. `vercel.json` turns off deployments for `dev`, `staging`,
Dependabot's `dependabot/*` branches and `claude/*`, because every Vercel build runs
`prisma migrate deploy` and would otherwise apply unreleased migrations to whatever database
that environment points at. To deploy `staging` or `dev` later, give that branch its own
`DATABASE_URL` and `DEVONE_ENCRYPTION_KEY` in Vercel first, then remove it from
`git.deploymentEnabled`.

## Landing page

Signed-out visitors to `/` go straight to the sign-in page. The marketing landing page (with the
product tour) is only for DevOne's own website: set `DEVONE_LANDING_PAGE=true` to show it. A
public demo (below) shows it automatically.

## Public demo

Set `DEVONE_DEMO_MODE=true` to run a public demo that anyone can try without signing up. Run it
as a **separate deployment with its own database and encryption key**, never on the instance your
team uses.

In demo mode:

- The sign-in page shows **Start the demo** instead of the sign-in form. Each visitor gets a
  throwaway account with their own sample project ("Acme web app": tasks, docs and saved API
  requests), so nobody can change what another visitor sees.
- Demo accounts expire after 24 hours. Expired accounts and everything in them are deleted
  automatically whenever someone starts a new demo.
- Nothing connects to other machines. Git, pipelines, databases and the terminal run against
  built-in stand-ins instead: a sample repository with merge requests and CI runs, a read-only
  sample database (customers, products, orders) that answers simple SELECT queries, and a
  simulated SSH terminal that runs in the browser. Sending API requests, importing from URLs, and
  signing in with or connecting GitHub and GitLab accounts are refused. This stops anyone from
  using the demo to reach or attack other systems, and means no one enters real credentials.
- Each sample project also comes with resources (environments, release tags, a Docker image), an
  Excalidraw sketch and a draw.io diagram.
- Starting demos is rate-limited per visitor (set `DEVONE_TRUST_PROXY=true` behind a proxy such as
  Vercel's so the visitor's address is known) and capped at 300 an hour overall.

## Pooled databases (Neon, PgBouncer)

`prisma migrate deploy` takes a session-level advisory lock, which a pooled connection can't hold
reliably; the build then fails with `P1002 … Timed out trying to acquire a postgres advisory lock`.
When `DATABASE_URL` is pooled (Neon's host ends in `-pooler`), also set `DATABASE_URL_UNPOOLED` (or
`DIRECT_URL`) to the direct connection string. Migrations use it; the app keeps the pooled one.
Neon's Vercel integration sets `DATABASE_URL_UNPOOLED` for you.

## Upgrade and rollback

Back up PostgreSQL and `DEVONE_ENCRYPTION_KEY` before upgrading. An older release can run against
the migrated database until the first Clerk-only user is created or a stored Git token is removed.
If either change occurred, restore the backup before rolling back to an older release.

## Sign in with Clerk (required)

1. Create a Clerk application and enable the sign-in methods your users should have, such as GitHub.
2. In the Clerk dashboard, create a confidential OAuth application. Set the redirect URI to
   `<DEVONE_APP_URL>/api/auth/clerk/callback`, allow the `openid profile` scopes, and enable the consent screen.
3. Set these runtime variables, deploy the upgraded server and apply migrations.

   ```dotenv
   DEVONE_APP_URL=https://devone.example.com
   DEVONE_CLERK_ISSUER=https://clerk.example.com
   DEVONE_CLERK_CLIENT_ID=
   DEVONE_CLERK_CLIENT_SECRET=
   ```

   `DEVONE_CLERK_CLIENT_SECRET` can stay empty for a public OAuth client (turn on **Public** in the
   Clerk application). DevOne then signs in with PKCE alone, which is how Desktop's built-in server
   works.

   The issuer is the Clerk instance's **Frontend API URL** origin. Use the canonical HTTPS web
   address for `DEVONE_APP_URL`. The included Compose stack passes these settings to the web
   container. [Clerk OAuth setup](https://clerk.com/docs/guides/configure/auth-strategies/oauth/single-sign-on)

4. Before enabling Clerk on an existing installation, have existing users sign in and keep their
   browser sessions open. After enabling Clerk, use each active session to go to **My account → Profile → Link Clerk account**, complete the Clerk prompt,
   then test **Continue with Clerk** in a fresh browser session. Linking keeps the account's role,
   projects and connected repositories. Other existing users follow the same steps.

Signing in with a Clerk account that has no DevOne account creates one, following the normal
bootstrap and registration settings. Link Clerk to existing accounts first (step 4), or their
owners get a second, empty account. If your installation
requires GitHub organization or GitLab group membership, Clerk-only registration is unavailable.
Existing linked users must keep the original Git connection and a token that can read membership.
Complete Clerk linking before changing the sign-in GitLab URL. The original GitLab host is part
of the DevOne sign-in identity.

Clerk is the only sign-in. Without the Clerk variables the login page shows a setup message. Changing the Clerk instance
requires relinking from an existing authenticated session. Keep the old instance available for recovery of Clerk-only accounts, which have no
Git sign-in. To recover legacy sign-in after a Clerk configuration problem, unset the Clerk
variables and restart the web service. Clerk-only users need their configured Clerk instance to
sign in again.

Blocking a person in Clerk leaves their current DevOne sessions active. Also disable their
account in **DevOne Admin** to revoke those sessions and prevent further sign-in.

### Limit who can sign in

`DEVONE_ALLOW_REGISTRATION=false` stops new accounts; people who already have one can still sign in.

To allow only certain emails, first allow the `email` scope on the Clerk OAuth application, then set:

```dotenv
DEVONE_ALLOWED_EMAILS=you@example.com,teammate@example.com
```

Redeploy or restart afterwards. The person's primary Clerk email must be on the list and verified.
It is checked at every sign-in, for existing accounts and administrators too, so include your own.
A new person on the list still needs `DEVONE_ALLOW_REGISTRATION=true` for their first sign-in.
Git sign-in is refused while the list is set, because only Clerk supplies a verified email: link
existing Git accounts to Clerk first. People already signed in stay signed in until their session
ends; disable their account in **DevOne Admin** to sign them out.

### Move an account to a new Clerk login

If an owner lost their Clerk login and signed in with another one, they got a second, empty
account. Someone with database access can point the new login at the old account, which keeps its
role, projects and connections. Back up the database, then replace both usernames and run:

```sql
DO $$
DECLARE
  old_name text := 'old-username';
  new_name text := 'new-username';
  login record;
BEGIN
  SELECT "id", "clerkIssuer", "clerkUserId" INTO STRICT login
    FROM "User" WHERE "username" = new_name AND "clerkUserId" IS NOT NULL;
  PERFORM 1 FROM "User" WHERE "username" = old_name AND "id" <> login."id";
  IF NOT FOUND THEN RAISE EXCEPTION 'No other account named %', old_name; END IF;
  UPDATE "User" SET "clerkIssuer" = NULL, "clerkUserId" = NULL WHERE "id" = login."id";
  UPDATE "User" SET "clerkIssuer" = login."clerkIssuer", "clerkUserId" = login."clerkUserId"
    WHERE "username" = old_name;
  DELETE FROM "Session" WHERE "userId" = login."id"
    OR "userId" = (SELECT "id" FROM "User" WHERE "username" = old_name);
END $$;
```

Sign in again with the new login to open the old account. The lost login no longer opens it. The
second account is kept, with anything created in it, but nobody can sign in to it.

## Sign in with GitHub or GitLab (optional)

The login page accepts a personal access token when Clerk is off. With Clerk on, an existing
DevOne account can use Git sign-in to link Clerk. To also show **Continue with GitHub**
and **Continue with GitLab**, register an OAuth app with each provider and set:

```dotenv
DEVONE_APP_URL=https://devone.example.com
DEVONE_GITHUB_CLIENT_ID=
DEVONE_GITHUB_CLIENT_SECRET=
DEVONE_GITLAB_CLIENT_ID=
DEVONE_GITLAB_CLIENT_SECRET=
DEVONE_GITLAB_OAUTH_URL=https://gitlab.com
```

- `DEVONE_APP_URL` is the public address providers send users back to. On Vercel it falls back
  to the production domain.
- **GitHub:** Settings → Developer settings → OAuth Apps → New OAuth App. Use
  `https://<devone>/api/auth/github/callback` as the callback URL. DevOne asks for the
  `repo read:org read:user` scopes.
- **GitLab:** User or group Settings → Applications (or Admin → Applications on a self-hosted
  instance). Use `https://<devone>/api/auth/gitlab/callback` as the redirect URI, tick
  *Confidential*, and select the `api` and `read_user` scopes. Set `DEVONE_GITLAB_OAUTH_URL` to
  your instance for self-hosted GitLab. `DEVONE_GITLAB_ALLOWED_HOSTS` is currently unenforced.

A button appears only when its client ID, secret and `DEVONE_APP_URL` are all set. OAuth sign-ins
follow the same organization, bootstrap and registration rules as tokens, and the issued token is
stored encrypted like a personal access token. GitLab OAuth tokens expire after two hours, so
DevOne keeps the refresh token and renews them as needed.

## Drawings

Drawings come in two kinds: Excalidraw sketches and draw.io diagrams.

Excalidraw sketches run in the bundled editor and are saved in DevOne's database, one row per shape
(`DrawingElement`). When creating one you choose:

- **Live sketch**: every open copy syncs through DevOne about once a second (faster while someone
  else is in it), merging with Excalidraw's own rule (higher version wins). Everyone sees each
  other's shapes, named cursors and "who's here" avatars. No extra server is needed: sync runs as
  ordinary server actions against Postgres, so it works on Vercel.
- **Local sketch**: saved the same way, but it doesn't pull others' changes or share cursors while
  open. The **Live** switch on a sketch changes this at any time.

Sketches saved before live sync move into the shape table the first time they are opened.

Sketches created while live sketches were embedded excalidraw.com sessions (they have a `liveRoom`)
still open that session. **Import into DevOne** copies one into the bundled editor. **New drawing →
Import from Excalidraw…** does the same for any live-session link (`#room=`) or shareable link
(`#json=`). The server downloads the drawing from `firestore.googleapis.com` (live sessions),
`json.excalidraw.com` (shareable links) and `firebasestorage.googleapis.com` (images), and decrypts
it with the key in the link. Those hosts must be reachable from the server.
`NEXT_PUBLIC_EXCALIDRAW_URL` only affects those older embedded sessions.

draw.io
runs in an iframe from `https://embed.diagrams.net` in embed mode: diagrams are exchanged with the
page over `postMessage` and saved in DevOne's database, not on diagrams.net. To serve the editor
yourself (for example on a network without internet access), host [jgraph/drawio](https://github.com/jgraph/drawio)
and set `NEXT_PUBLIC_DRAWIO_URL` to its address before building.

## DevOps: pipelines and SSH terminal

**Pipelines** read the linked repository's CI through the same token as the rest of the Git
features: open pull/merge requests with their pipelines, each pipeline's jobs, and each job's log
(shown in a terminal view with its colours). GitHub publishes a job's log when the job finishes;
GitLab streams it while the job runs. Only the last 1 MB of a log is shown.

**Terminal** opens an SSH shell to any server from **DevOps → Terminal**. It asks for the host,
port, username and a password or private key; **Save these credentials** stores them encrypted
with `DEVONE_ENCRYPTION_KEY`, visible only to the person who saved them, so the server connects
in one click next time. A saved server's host key is pinned on the first connection, and a
different key later refuses to connect.

The SSH connection runs inside the DevOne server process and reaches the browser over
Server-Sent Events, so the terminal needs a **long-running Node.js server**: Docker Compose,
`next start`, or one instance behind a load balancer with sticky sessions. On serverless hosting
(Vercel) requests can land on different instances and a function is stopped after its time limit,
so terminals disconnect; the pipeline views work everywhere. DevOne's server must be able to
reach the SSH hosts (port 22 or the one entered). Each person can have 5 terminals open; an idle
one (no input or output for an hour) closes, as does one whose browser tab has been gone for
30 seconds.

## Settings, My account and Admin

- **Project settings** (sidebar → Settings): details and task-key prefix, members and roles,
  linked repositories and their production branch, DevOps controls (who may use the terminal,
  allowed SSH hosts, branches hidden from the pipeline lists) and, for owners, the project's
  activity log. Only owners can change anything.
- **My account** (click your username): profile, Clerk linking, connected GitHub/GitLab accounts
  (paste, replace or remove a token), saved SSH servers across projects (rename, reset the
  pinned host key, remove), sessions (sign out other devices) and preferences: language, theme,
  terminal font size and start page.
- **Admin** (administrators only): change roles, disable or enable people (disabling signs them
  out everywhere and refuses their sign-in), a read-only view of the sign-in environment
  variables, and the audit log of the whole installation.
- **Router** (username menu): its own screen with Providers, Endpoint & Keys, Combos, Usage and
  Settings tabs. Administrators connect multiple accounts per provider; everyone can create
  personal gateway keys. The endpoint (`/api/ai/v1`) falls back across accounts and providers.
  `DEVONE_AI_RATE_LIMIT` caps requests per person per minute (default 60, `0` for no limit). See
  [ai-router.md](./ai-router.md).

The browser and address of each sign-in are recorded for the Sessions list; the address only
when `DEVONE_TRUST_PROXY=true`.

## Languages

DevOne is available in English and Filipino. Each person picks a language under My account →
Preferences; before that, the browser's language is used. The sidebar, header, DevOps, Settings,
My account and Admin pages are translated; other pages are still in English.

Messages live in `src/i18n/messages/`. To add a language, copy `fil.ts`, translate it (the
typecheck fails until every key is present, and `bun run test` checks every `{placeholder}` is
kept), then register it in `src/i18n/messages/index.ts` and `LOCALES` in `src/i18n/config.ts`.

## Docker Compose

Start the stack after configuring `.env`:

```bash
docker compose pull
docker compose up -d
docker compose ps
```

Every release publishes two images: `ghcr.io/imnotseanwtf/devone` (the app) and
`ghcr.io/imnotseanwtf/devone-migrate` (a slim image that applies database migrations), for
`linux/amd64` and `linux/arm64`. Compose uses the `latest` tag; set `DEVONE_VERSION` in `.env` to
pin a release (e.g. `0.1.0`). To upgrade, pull again and restart. To build the images from
source instead, run `docker compose up -d --build`.

Compose waits for PostgreSQL, applies committed Prisma migrations, then starts DevOne at
`http://localhost:3000`. Put a TLS reverse proxy in front of the application for production.

Back up the `devone-postgres` volume and the installation encryption key separately. Restore both
to recover encrypted Git connections.

## Manual deployment

With an external PostgreSQL service, run migrations before starting the application:

```bash
bun install --frozen-lockfile
bun run db:deploy
bun run build
bun run start
```

Redis is provisioned now for the later queue worker but is not required by the Phase 1 web process.
