import "dotenv/config";
import bcrypt from "bcryptjs";
import { database } from "./db.js";
import { z } from "zod";

const email = process.argv[2]?.trim().toLowerCase();
const newEmail = z.email().parse(process.argv[3]?.trim().toLowerCase() ?? "admin@gmail.com");
const db = database();

try {
  const admins = await db.admin.findMany({
    where: email ? { email } : { superAdmin: true, active: true },
    select: { id: true, email: true },
  });
  if (admins.length !== 1)
    throw new Error("Specify one existing admin email: npm run reset-admin-password -- admin@example.com");
  const admin = admins[0]!;
  const passwordHash = await bcrypt.hash("admin@123", 12);
  await db.$transaction(async (tx) => {
    await tx.admin.update({
      where: { id: admin.id },
      data: { email: newEmail, passwordHash, failedAttempts: 0, lockedUntil: null },
    });
    await tx.session.updateMany({
      where: { adminId: admin.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: "admin.password_reset",
        resourceId: admin.id,
        details: { source: "local-cli" },
      },
    });
  });
  const updated = await db.admin.findUniqueOrThrow({ where: { id: admin.id } });
  if (!(await bcrypt.compare("admin@123", updated.passwordHash)))
    throw new Error("Password verification failed");
  console.log(`Password reset and verified for ${updated.email}.`);
} catch (error) {
  console.error(error instanceof Error && "code" in error && error.code === "P1001"
    ? "Cannot reset password: the configured project database is unreachable. Start it and rerun this command."
    : error instanceof Error ? error.message : "Password reset failed");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
