import "dotenv/config";
import { database } from "./db.js";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { password } from "./security.js";
const input = z
  .object({
    BOOTSTRAP_EMAIL: z.email().transform((v) => v.toLowerCase()),
    BOOTSTRAP_PASSWORD: password,
  })
  .parse(process.env);
const db = database();
try {
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(601281)`;
    if ((await tx.admin.count()) !== 0)
      throw new Error("Bootstrap is disabled after the first admin exists");
    const admin = await tx.admin.create({
      data: {
        email: input.BOOTSTRAP_EMAIL,
        name: "Super Admin",
        passwordHash: await bcrypt.hash(input.BOOTSTRAP_PASSWORD, 12),
        superAdmin: true,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: "admin.bootstrapped",
        resourceId: admin.id,
        details: {},
      },
    });
  });
  console.log(
    "Super Admin created. Remove bootstrap credentials from the environment.",
  );
} finally {
  await db.$disconnect();
}
