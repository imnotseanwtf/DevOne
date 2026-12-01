ALTER TABLE "User" ALTER COLUMN "provider" DROP NOT NULL,
    ALTER COLUMN "providerUserId" DROP NOT NULL,
    ADD COLUMN "clerkIssuer" TEXT,
    ADD COLUMN "clerkUserId" TEXT;

ALTER TABLE "GitConnection" ALTER COLUMN "encryptedToken" DROP NOT NULL;

CREATE UNIQUE INDEX "User_clerkIssuer_clerkUserId_key" ON "User"("clerkIssuer", "clerkUserId");

CREATE TABLE "DesktopLoginCode" (
    "id" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "codeChallenge" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DesktopLoginCode_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DesktopLoginCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "DesktopLoginCode_codeHash_key" ON "DesktopLoginCode"("codeHash");
CREATE INDEX "DesktopLoginCode_expiresAt_idx" ON "DesktopLoginCode"("expiresAt");
