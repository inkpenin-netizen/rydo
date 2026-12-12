-- CreateTable
CREATE TABLE "DeliveryQuote" (
    "id" TEXT NOT NULL,
    "environment" TEXT NOT NULL,
    "pickup" JSONB NOT NULL,
    "dropoff" JSONB NOT NULL,
    "distanceMeters" INTEGER NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "pickupEtaMinutes" INTEGER NOT NULL,
    "farePaise" INTEGER NOT NULL,
    "captainFeePaise" INTEGER NOT NULL,
    "distanceSource" TEXT NOT NULL,
    "pricingVersion" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryQuote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryOrder" (
    "id" TEXT NOT NULL,
    "environment" TEXT NOT NULL,
    "externalOrderId" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "quoteId" TEXT NOT NULL,
    "pickup" JSONB NOT NULL,
    "dropoff" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'requested',
    "version" INTEGER NOT NULL DEFAULT 0,
    "captainId" TEXT,
    "captain" JSONB,
    "activeCaptainKey" TEXT,
    "trackingToken" TEXT NOT NULL,
    "assignmentDeadline" TIMESTAMP(3) NOT NULL,
    "failureReason" TEXT,
    "pickupAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryPhoto" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "content" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryEvent" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "environment" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveredAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,

    CONSTRAINT "DeliveryEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryBridgeNonce" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryBridgeNonce_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryPricing" (
    "environment" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "baseFeePaise" INTEGER NOT NULL,
    "includedMeters" INTEGER NOT NULL,
    "perKmPaise" INTEGER NOT NULL,
    "minimumFeePaise" INTEGER NOT NULL,
    "commissionPercent" DOUBLE PRECISION NOT NULL,
    "nightChargePaise" INTEGER NOT NULL DEFAULT 0,
    "taxIncluded" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryPricing_pkey" PRIMARY KEY ("environment")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryOrder_quoteId_key" ON "DeliveryOrder"("quoteId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryOrder_activeCaptainKey_key" ON "DeliveryOrder"("activeCaptainKey");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryOrder_trackingToken_key" ON "DeliveryOrder"("trackingToken");

-- CreateIndex
CREATE INDEX "DeliveryOrder_environment_status_assignmentDeadline_idx" ON "DeliveryOrder"("environment", "status", "assignmentDeadline");

-- CreateIndex
CREATE INDEX "DeliveryOrder_environment_captainId_idx" ON "DeliveryOrder"("environment", "captainId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryOrder_environment_externalOrderId_key" ON "DeliveryOrder"("environment", "externalOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryPhoto_orderId_stage_key" ON "DeliveryPhoto"("orderId", "stage");

-- CreateIndex
CREATE INDEX "DeliveryEvent_deliveredAt_nextAttemptAt_idx" ON "DeliveryEvent"("deliveredAt", "nextAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryEvent_orderId_version_key" ON "DeliveryEvent"("orderId", "version");

-- AddForeignKey
ALTER TABLE "DeliveryOrder" ADD CONSTRAINT "DeliveryOrder_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "DeliveryQuote"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryPhoto" ADD CONSTRAINT "DeliveryPhoto_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "DeliveryOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryEvent" ADD CONSTRAINT "DeliveryEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "DeliveryOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
