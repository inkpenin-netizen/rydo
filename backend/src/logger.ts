export function logEvent(
  level: "info" | "warn" | "error",
  event: string,
  details: Record<string, string | number | boolean | undefined> = {},
) {
  const messages: Record<string, string> = {
    "api.starting": "Starting backend...",
    "api.listening": `Backend running on port ${details.port}`,
    "api.stopping": "Stopping backend...",
    "api.listen_failed": "Backend could not start",
    "database.connected": "Database connected",
    "database.connection_failed": "Database connection failed",
    "database.disconnected": "Database disconnected",
    "aws.runtime_verified": "AWS S3 and DynamoDB read/write verified",
    "aws.runtime_failed": `AWS S3 or DynamoDB runtime check failed (${details.code})`,
    "firebase.credentials_verified": "Firebase connected",
    "firebase.authentication_failed": "Firebase authentication failed",
    "firebase.disabled": "Firebase disabled",
    "storage.configuration": details.configured
      ? "AWS S3 media storage configured"
      : "AWS S3 media storage not configured",
    "notifications.delivery_configuration": details.firebaseEnabled
      ? "Notifications configured. Start the worker to send campaigns."
      : "Notifications disabled",
    "notification.worker_ready": "Notification worker connected and ready",
    "notification.worker_stopping": "Stopping notification worker...",
    "notification.worker_stopped": "Notification worker stopped",
    "notification.worker_lock_lost": "Notification worker lost its database connection",
    "notification.worker_start_failed": "Notification worker could not start",
    "notification.poll_failed": "Could not check scheduled notifications",
    "notification.job_failed": "Notification processing failed",
    "notification.campaign_started": "Processing notification campaign",
    "notification.provider_accepted": "Firebase accepted notification",
    "notification.submission_failed": "Notification submission failed",
    "notification.campaign_results": `Campaign finished: ${details.accepted} accepted, ${details.unsuccessful} unsuccessful`,
    "notification.test_accepted": "Firebase accepted test notification",
    "notification.test_failed": "Test notification failed",
    "storage.image_uploaded": "Media uploaded to AWS S3",
    "storage.upload_failed": "Image upload failed",
    "storage.cleanup_failed": "Could not remove temporary image",
  };
  // Keep ordinary traffic quiet; report failed requests without bodies or tokens.
  if (event === "http.request_error") return;
  if (event === "http.request") {
    if (Number(details.status) < 400) return;
    console[level](`Request failed: ${details.method} ${details.path} (${details.status})`);
    return;
  }
  const message = messages[event] ?? event.replace(/[._]/g, " ");
  console[level](message.charAt(0).toUpperCase() + message.slice(1));
}

export function errorCode(error: unknown): string {
  if (typeof error === "object" && error && "code" in error && typeof error.code === "string")
    return /^[a-zA-Z0-9_/-]{1,100}$/.test(error.code) ? error.code : "unknown";
  return error instanceof Error ? error.name : "unknown";
}
