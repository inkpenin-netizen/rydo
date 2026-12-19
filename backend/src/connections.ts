import { imageStorageReady } from "./notifications/image-storage.js";
import type { PrismaClient } from "@prisma/client";
import { applicationDefault } from "firebase-admin/app";
import { errorCode, logEvent } from "./logger.js";
import { verifyAwsRuntime } from "./aws-runtime-check.js";

export async function checkConnections(db: PrismaClient) {
  if (process.env.AWS_RUNTIME_CHECK_ON_START === "true") {
    try {
      await verifyAwsRuntime();
      logEvent("info", "aws.runtime_verified");
    } catch (error) {
      logEvent("error", "aws.runtime_failed", { code: errorCode(error) });
      throw error;
    }
  }
  const start = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    logEvent("info", "database.connected", { durationMs: Date.now() - start });
  } catch (error) {
    logEvent("error", "database.connection_failed", { code: errorCode(error) });
    throw error;
  }
  if (process.env.FIREBASE_ENABLED === "true") {
    try {
      await applicationDefault().getAccessToken();
      logEvent("info", "firebase.credentials_verified", {
        project: process.env.FIREBASE_PROJECT_ID,
      });
    } catch (error) {
      logEvent("error", "firebase.authentication_failed", {
        code: errorCode(error),
      });
    }
  } else logEvent("warn", "firebase.disabled");
  logEvent(
    process.env.FIREBASE_ENABLED === "true" ? "info" : "warn",
    "notifications.delivery_configuration",
    {
      queue: process.env.DATASTORE === 'dynamodb' ? 'dynamodb' : 'postgresql',
      workerRequired: true,
      firebaseEnabled: process.env.FIREBASE_ENABLED === "true",
    },
  );
  logEvent(
    imageStorageReady() ? "info" : "warn",
    "storage.configuration",
    {
      provider: "s3",
      configured: imageStorageReady(),
    },
  );
}
