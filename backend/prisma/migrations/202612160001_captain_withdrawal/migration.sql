ALTER TABLE "CaptainAccount" ADD COLUMN "gpayNumber" TEXT;
CREATE TABLE "CaptainWithdrawal" (
  "id" TEXT PRIMARY KEY,
  "captainId" TEXT NOT NULL REFERENCES "CaptainAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "environment" TEXT NOT NULL,
  "weekKey" TEXT NOT NULL,
  "amountPaise" INTEGER NOT NULL,
  "gpayNumber" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'requested',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "CaptainWithdrawal_captainId_environment_weekKey_key" ON "CaptainWithdrawal"("captainId", "environment", "weekKey");
CREATE INDEX "CaptainWithdrawal_captainId_environment_createdAt_idx" ON "CaptainWithdrawal"("captainId", "environment", "createdAt");
