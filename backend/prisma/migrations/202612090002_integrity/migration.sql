-- Audit records are append-only even when a future route accidentally attempts
-- to modify them. Production DB roles must not own or bypass this trigger.
CREATE FUNCTION prevent_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Audit records are append-only';
END;
$$;
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE ON "AuditLog"
FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();

ALTER TABLE "MobileAccount" ADD CONSTRAINT mobile_application_check CHECK (application IN ('CAPTAIN', 'MEDICAL'));
ALTER TABLE "DeviceToken" ADD CONSTRAINT device_platform_check CHECK (platform IN ('ANDROID', 'IOS'));
ALTER TABLE "NotificationMedia" ADD CONSTRAINT notification_media_size_check CHECK (bytes > 0 AND bytes <= 1000000 AND width > 0 AND height > 0);
ALTER TABLE "NotificationCampaign" ADD CONSTRAINT campaign_application_check CHECK (application IN ('CAPTAIN', 'MEDICAL'));
ALTER TABLE "NotificationCampaign" ADD CONSTRAINT campaign_priority_check CHECK (priority IN ('NORMAL', 'HIGH'));
ALTER TABLE "NotificationCampaign" ADD CONSTRAINT campaign_schedule_check CHECK ("scheduledAt" IS NULL OR "scheduledAt" < "expiresAt");
