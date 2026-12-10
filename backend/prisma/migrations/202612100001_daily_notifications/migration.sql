ALTER TABLE "NotificationCampaign" ADD COLUMN "repeatDaily" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "NotificationCampaign" ADD COLUMN "nextRepeatAt" TIMESTAMP(3);
CREATE INDEX "NotificationCampaign_repeat_due_idx" ON "NotificationCampaign" ("repeatDaily", "nextRepeatAt");
