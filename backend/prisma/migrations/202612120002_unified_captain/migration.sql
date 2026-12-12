ALTER TABLE "CaptainAccount"
  ADD COLUMN "online" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "kyc" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "vehicle" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "settings" JSONB NOT NULL DEFAULT '{"language":"English","notifications":true,"navigationApp":"Google Maps"}',
  ADD COLUMN "photoData" TEXT,
  ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE "CaptainSupportTicket" (
  "id" TEXT PRIMARY KEY, "captainId" TEXT NOT NULL REFERENCES "CaptainAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "subject" TEXT NOT NULL, "message" TEXT NOT NULL, "category" TEXT, "orderId" TEXT, "requestId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'open', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "CaptainSupportTicket_captainId_requestId_key" ON "CaptainSupportTicket"("captainId", "requestId");
CREATE INDEX "CaptainSupportTicket_captainId_createdAt_idx" ON "CaptainSupportTicket"("captainId", "createdAt");
CREATE TABLE "CaptainIncident" (
  "id" TEXT PRIMARY KEY, "captainId" TEXT NOT NULL REFERENCES "CaptainAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "description" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CaptainIncident_captainId_createdAt_idx" ON "CaptainIncident"("captainId", "createdAt");
CREATE TABLE "CaptainDocument" (
  "id" TEXT PRIMARY KEY, "captainId" TEXT NOT NULL REFERENCES "CaptainAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "kind" TEXT NOT NULL, "mimeType" TEXT NOT NULL, "content" BYTEA NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CaptainDocument_captainId_kind_idx" ON "CaptainDocument"("captainId", "kind");
