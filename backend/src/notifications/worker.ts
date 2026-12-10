import "dotenv/config";
import { Queue, Worker } from "bullmq";
import { database } from "../db.js";
import { processCampaign } from "./process.js";
import { firebaseReady, messaging } from "./firebase.js";
if (!firebaseReady() || !process.env.REDIS_URL)
  throw new Error(
    "Configure FIREBASE_ENABLED, application-default credentials and REDIS_URL before starting the notification worker",
  );
const redisUrl = new URL(process.env.REDIS_URL);
if (!["redis:", "rediss:"].includes(redisUrl.protocol))
  throw new Error("REDIS_URL must use redis:// or rediss://");
const connection = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port || 6379),
  username: redisUrl.username
    ? decodeURIComponent(redisUrl.username)
    : undefined,
  password: redisUrl.password
    ? decodeURIComponent(redisUrl.password)
    : undefined,
  db: Number(redisUrl.pathname.slice(1) || 0),
  ...(redisUrl.protocol === "rediss:" ? { tls: {} } : {}),
  maxRetriesPerRequest: null,
};
const db = database(),
  queue = new Queue("pickus-notifications", { connection });
const worker = new Worker(
  "pickus-notifications",
  (job) => processCampaign(db, (message) => messaging().send(message), job),
  { connection, concurrency: 1, limiter: { max: 1, duration: 1000 } },
);
worker.on("error", (error) =>
  console.error("Notification worker error:", error.message),
);
worker.on("failed", (job, error) => {
  console.error("Notification job failed:", job?.id, error.message);
  if (job && job.attemptsMade >= 3)
    void db
      .$transaction(async (tx) => {
        await tx.notificationSubmission.updateMany({
          where: { campaignId: String(job.data.campaignId), status: "SENDING" },
          data: { status: "UNKNOWN", errorCode: "worker-interrupted" },
        });
        await tx.notificationCampaign.updateMany({
          where: { id: String(job.data.campaignId), status: "PROCESSING" },
          data: { status: "FAILED" },
        });
      })
      .catch((e) => console.error("Failed to finalize campaign:", e.message));
});
async function poll() {
  const due = await db.notificationCampaign.findMany({
    where: {
      status: { in: ["SCHEDULED", "PROCESSING"] },
      scheduledAt: { lte: new Date() },
    },
    select: { id: true },
    take: 100,
  });
  for (const c of due) {
    const existing = await queue.getJob(c.id);
    if (existing && (await existing.getState()) === "failed")
      await existing.remove();
    await queue.add(
      "campaign",
      { campaignId: c.id },
      {
        jobId: c.id,
        attempts: 3,
        backoff: { type: "exponential", delay: 30000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );
  }
}
await poll();
const timer = setInterval(() => {
  void poll().catch((error) =>
    console.error("Notification scheduling failed:", error.message),
  );
}, 15000);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    clearInterval(timer);
    void worker
      .close()
      .then(() => queue.close())
      .then(() => db.$disconnect())
      .then(() => process.exit(0));
  });
