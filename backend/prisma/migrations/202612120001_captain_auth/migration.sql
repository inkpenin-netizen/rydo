CREATE TABLE "CaptainAccount" (
  "id" TEXT NOT NULL,
  "firebaseUid" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "username" TEXT,
  "passwordHash" TEXT,
  "name" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "city" TEXT NOT NULL DEFAULT '',
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CaptainAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CaptainAccount_firebaseUid_key" ON "CaptainAccount"("firebaseUid");
CREATE UNIQUE INDEX "CaptainAccount_phone_key" ON "CaptainAccount"("phone");
CREATE UNIQUE INDEX "CaptainAccount_username_key" ON "CaptainAccount"("username");
