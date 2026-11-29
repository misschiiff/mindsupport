import "dotenv/config";
import { hashPassword, validatePassword } from "./auth.js";
import { prisma } from "./db.js";

try {
  const email = process.env.ADMIN_RECOVERY_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_RECOVERY_PASSWORD ?? "";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Set a valid ADMIN_RECOVERY_EMAIL in the private service environment.");
  }
  if (!validatePassword(password)) {
    throw new Error("ADMIN_RECOVERY_PASSWORD must be 14-128 characters and include lowercase, uppercase, number, and symbol.");
  }

  const passwordHash = await hashPassword(password);
  const existing = await prisma.adminUser.findUnique({ where: { email }, select: { id: true, active: true } });
  if (existing && !existing.active) {
    throw new Error("The configured staff account is inactive. Have an active administrator review it before recovery.");
  }

  const admin = await prisma.$transaction(async (transaction) => {
    const staff = existing
      ? await transaction.adminUser.update({
          where: { id: existing.id },
          data: { passwordHash, failedLoginCount: 0, lockedUntil: null },
          select: { id: true },
        })
      : await transaction.adminUser.create({
          data: { email, passwordHash, role: "ADMIN" },
          select: { id: true },
        });

    await transaction.adminSession.updateMany({
      where: { userId: staff.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await transaction.auditEvent.create({
      data: {
        action: existing ? "staff.password_recovered" : "staff.created_by_recovery",
        entityType: "admin_user",
        entityId: staff.id,
      },
    });
    return staff;
  });

  console.info(existing ? "Staff password recovered and existing sessions revoked." : "Staff account created and ready for sign-in.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Could not recover the staff account.");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
