import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getMessaging } from "firebase-admin/messaging";
import { getStorage } from "firebase-admin/storage";
import { HttpError } from "../errors.js";
export function firebaseReady() {
  return process.env.FIREBASE_ENABLED === "true";
}
function firebase() {
  if (!firebaseReady())
    throw new HttpError(503, "Firebase integration is pending configuration");
  return (
    getApps()[0] ??
    initializeApp({
      credential: applicationDefault(),
      projectId: process.env.FIREBASE_PROJECT_ID,
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    })
  );
}
export const messaging = () => getMessaging(firebase());
export const firebaseAuth = () => getAuth(firebase());
export const storage = () => {
  if (!process.env.FIREBASE_STORAGE_BUCKET)
    throw new HttpError(
      503,
      "Image storage integration is pending configuration",
    );
  return getStorage(firebase()).bucket();
};
