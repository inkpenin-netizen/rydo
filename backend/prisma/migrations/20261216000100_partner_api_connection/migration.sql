CREATE TABLE "PartnerApiConnection" (
  "environment" TEXT NOT NULL,
  "settings" JSONB NOT NULL,
  "encryptedCredential" TEXT,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "lastTestAt" TIMESTAMP(3),
  "lastTestOk" BOOLEAN,
  "lastTestMessage" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PartnerApiConnection_pkey" PRIMARY KEY ("environment"),
  CONSTRAINT "PartnerApiConnection_environment_check" CHECK ("environment" IN ('test', 'live'))
);
