import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { hashPassword, verifyPassword } from "../utils/passwords.js";
import { firstError } from "../utils/validators.js";
import { audit } from "../utils/audit.js";
import { clearAuthCookies } from "../utils/tokens.js";
import { sendMail } from "../services/mailer.js";
import { passwordChangedEmail } from "../services/mailTemplates.js";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10).max(200).regex(/[A-Za-z]/).regex(/\d/),
});

export const changePassword = async (req, res) => {
  const p = changePasswordSchema.safeParse(req.body);
  if (!p.success) {
    const issue = p.error.issues[0];
    return res.status(400).json({ message: issue.message });
  }

  const { currentPassword, newPassword } = p.data;
  const userId = req.user.id;

  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null, status: "active" },
    select: { id: true, passwordHash: true, name: true, email: true },
  });

  if (!user) return res.status(401).json({ message: "Not authenticated" });

  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    audit(req, "auth.change_password_failed", "user", userId, { reason: "wrong_current_password" }, user);
    return res.status(400).json({ message: "Current password is incorrect" });
  }

  if (await verifyPassword(newPassword, user.passwordHash))
    return res.status(400).json({ message: "New password must be different from your current password" });

  const passwordHash = await hashPassword(newPassword);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        passwordChangedAt: now,
        failedLogins: 0,
        lockedUntil: null,
      },
    });
    await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
  });

  audit(req, "auth.password_changed", "user", userId, null, user);

  sendMail({
    to: user.email,
    ...passwordChangedEmail({ name: user.name, when: now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) }),
  }).catch((e) => console.error("password-changed email failed:", e.message));

  clearAuthCookies(res);
  res.json({ message: "Password updated. Please sign in with your new password." });
};