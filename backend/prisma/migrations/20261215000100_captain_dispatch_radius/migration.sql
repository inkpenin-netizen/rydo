ALTER TABLE "CaptainAccount"
  ADD COLUMN "latitude" DOUBLE PRECISION,
  ADD COLUMN "longitude" DOUBLE PRECISION,
  ADD COLUMN "locationAccuracy" DOUBLE PRECISION,
  ADD COLUMN "locationUpdatedAt" TIMESTAMP(3);

CREATE TABLE "DeliveryDispatchSettings" (
  "environment" TEXT NOT NULL PRIMARY KEY,
  "radiusEnabled" BOOLEAN NOT NULL DEFAULT true,
  "radiusMeters" INTEGER NOT NULL DEFAULT 5000,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "dispatch_radius_range" CHECK ("radiusMeters" BETWEEN 100 AND 100000)
);
INSERT INTO "DeliveryDispatchSettings" ("environment") VALUES ('test'), ('live');
