# Paseo's web page, built from the paseo/ folder (the build context, see compose.yaml) and
# served by Caddy, which also terminates HTTPS for the relay.
FROM node:22 AS web
WORKDIR /paseo
# Bundling the web page needs more memory than Node allows by default.
ENV NODE_OPTIONS=--max-old-space-size=4096
COPY . .
RUN npm ci --no-audit --no-fund && npm run build:daemon-web-ui
# Allowed parent origins for the embedded bridge; DEVONE_APP_URL names the DevOne origin.
ARG DEVONE_APP_URL
RUN node -e "const fs=require('fs');let p=[];try{const v=(process.env.DEVONE_APP_URL||'').trim();const u=new URL(v.includes('://')?v:'https://'+v);if(/^https?:$/.test(u.protocol))p=[u.origin]}catch{}fs.writeFileSync('packages/server/dist/server/web-ui/devone.json',JSON.stringify({parents:p}))"

FROM caddy:2-alpine
COPY --from=web /paseo/packages/server/dist/server/web-ui /srv/paseo
