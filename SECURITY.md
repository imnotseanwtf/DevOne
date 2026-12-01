# Security policy

DevOne stores provider tokens, saved SSH credentials and database connection details, so we take security reports seriously.

## Reporting a vulnerability

Please **don't open a public issue**. Report it privately through
[GitHub's private vulnerability reporting](https://github.com/imnotseanwtf/devone/security/advisories/new).

Include what you found, how to reproduce it, and the version or commit you tested. We aim to acknowledge reports within a few days and will keep you updated until it's fixed. With your permission, we'll credit you in the release notes.

## Supported versions

Security fixes go into the latest release and the `main` branch.

## Running DevOne safely

- Generate `DEVONE_ENCRYPTION_KEY` with `openssl rand -base64 32` and keep it secret. It encrypts every stored token and credential.
- Serve DevOne over HTTPS.
- Leave `DEVONE_ALLOW_REGISTRATION` off unless you want eligible users to create accounts. Use `DEVONE_GITHUB_ALLOWED_ORGS` and `DEVONE_GITLAB_ALLOWED_GROUPS` to restrict DevOne by Git membership.
- Keep your Clerk OAuth client secret in the server environment. DevOne links identities by Clerk issuer and user ID. Disable an account in DevOne Admin to revoke its DevOne sessions when you block the person in Clerk.
- Desktop sign-in uses a short-lived, single-use code tied to the app's local PKCE verifier. Give remote servers their own HTTPS origin. Configure reverse-proxy access logs to omit query strings on sign-in callback routes.
- Keep the SSH host allowlist as narrow as you can.
