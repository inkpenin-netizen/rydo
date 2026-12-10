import "dotenv/config";
import pg from "pg";
import { enqueueDailyCampaigns } from "./recurrence.js";
import { setTimeout as delay } from "node:timers/promises";
import { database } from "../db.js";
import { processCampaign } from "./process.js";
import { firebaseReady, messaging } from "./firebase.js";
import { logEvent, errorCode } from "../logger.js";

if (!firebaseReady())
  throw new Error("Configure Firebase before starting the notification worker");
const db = database();
// A dedicated PostgreSQL session owns the worker lock, including provider calls.
// All worker instances use this lock so campaign processors never overlap.
const lock = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10000,
});
let stopping = false;
const controller = new AbortController();
lock.on("error", (error) => {
  logEvent("error", "notification.worker_lock_lost", {
    code: errorCode(error),
  });
  process.exit(1);
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    stopping = true;
    controller.abort();
    logEvent("info", "notification.worker_stopping", { signal });
  });
try {
  await lock.connect();
  const result = await lock.query(
    "SELECT pg_try_advisory_lock(601282) AS acquired",
  );
  if (!result.rows[0]?.acquired)
    throw new Error("Another notification worker is already running");
  await db.$queryRaw`SELECT 1`;
  logEvent("info", "notification.worker_ready", {
    queue: "postgresql",
    pollIntervalMs: 15000,
  });
  while (!stopping) {
    try {
      // Also verifies the lock-owning connection before each batch.
      await lock.query("SELECT 1");
      await enqueueDailyCampaigns(db);
      const due = await db.notificationCampaign.findMany({
        where: {
          status: { in: ["SCHEDULED", "PROCESSING"] },
          scheduledAt: { lte: new Date() },
        },
        orderBy: { scheduledAt: "asc" },
        select: { id: true },
        take: 100,
      });
      for (const campaign of due) {
        if (stopping) break;
        for (let attempt = 0; attempt < 3; attempt++) {
          if (stopping) break;
          try {
            await processCampaign(db, (message) => messaging().send(message), {
              data: { campaignId: campaign.id },
              attemptsMade: attempt,
            });
            break;
          } catch (error) {
            logEvent("error", "notification.job_failed", {
              campaignId: campaign.id,
              attempt: attempt + 1,
              code: errorCode(error),
            });
            if (attempt < 2) {
              await delay(30000 * 2 ** attempt, undefined, {
                signal: controller.signal,
              });
            } else {
              await db.$transaction(async (tx) => {
                await tx.notificationSubmission.updateMany({
                  where: { campaignId: campaign.id, status: "SENDING" },
                  data: { status: "UNKNOWN", errorCode: "worker-interrupted" },
                });
                await tx.notificationCampaign.updateMany({
                  where: { id: campaign.id, status: "PROCESSING" },
                  data: { status: "FAILED" },
                });
              });
            }
          }
        }
      }
    } catch (error) {
      if (!stopping)
        logEvent("error", "notification.poll_failed", {
          code: errorCode(error),
        });
    }
    if (!stopping)
      await delay(15000, undefined, { signal: controller.signal }).catch(
        () => {},
      );
  }
} catch (error) {
  logEvent("error", "notification.worker_start_failed", {
    code: errorCode(error),
  });
  process.exitCode = 1;
} finally {
  await db.$disconnect();
  await lock.end();
  logEvent("info", "notification.worker_stopped");
}
