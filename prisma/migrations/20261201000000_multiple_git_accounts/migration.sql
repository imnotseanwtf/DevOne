BEGIN;
ALTER TABLE "GitConnection" ADD COLUMN "providerUsername" TEXT;
UPDATE "GitConnection" c SET "providerUsername" = u.username
FROM "User" u WHERE c."userId" = u.id AND c.provider = u.provider AND c."providerUserId" = u."providerUserId";
CREATE UNIQUE INDEX "GitConnection_user_provider_host_identity_key"
ON "GitConnection" ("userId", "provider", "baseUrl", "providerUserId");
DROP INDEX "GitConnection_userId_provider_baseUrl_key";
COMMIT;
