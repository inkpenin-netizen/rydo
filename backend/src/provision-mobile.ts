import "dotenv/config";
import { z } from "zod";
import { database } from "./db.js";
import { firebaseAuth } from "./notifications/firebase.js";
// Deployment-only identity mapping. Never infer a match by name or phone number.
const input = z
  .object({
    MOBILE_FIREBASE_UID: z.string().min(1).max(128),
    MOBILE_APPLICATION: z.enum(["CAPTAIN", "MEDICAL"]),
    MOBILE_EXTERNAL_ID: z.string().min(1).max(100),
    MOBILE_CITY: z.string().max(100).optional(),
    MOBILE_ZONE: z.string().max(100).optional(),
  })
  .parse(process.env);
const user = await firebaseAuth().getUser(input.MOBILE_FIREBASE_UID);
if (user.disabled) throw new Error("Firebase user is disabled");
const db = database();
try {
  await db.$transaction(async (tx) => {
    const account = await tx.mobileAccount.create({
      data: {
        firebaseUid: user.uid,
        application: input.MOBILE_APPLICATION,
        externalId: input.MOBILE_EXTERNAL_ID,
        city: input.MOBILE_CITY,
        zone: input.MOBILE_ZONE,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: null,
        action: "mobile.identity_provisioned",
        resourceId: account.id,
        details: {
          application: input.MOBILE_APPLICATION,
          externalId: input.MOBILE_EXTERNAL_ID,
        },
      },
    });
  });
  console.log(
    "Mobile identity provisioned with promotional notifications opted out by default.",
  );
} finally {
  await db.$disconnect();
}
