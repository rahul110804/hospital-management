import crypto from "crypto";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";
import { emailSchema, passwordSchema, firstError } from "../utils/validators.js";
import { hashPassword, verifyPassword } from "../utils/passwords.js";
import { hashToken, clearAuthCookies } from "../utils/tokens.js";
import { audit } from "../utils/audit.js";
import { sendMail } from "../services/mailer.js";
import { resetEmail, passwordChangedEmail } from "../services/mailTemplates.js";

const TTL_MINUTES = 15;
const COOLDOWN_MS = 60 * 1000;
const MAX_PER_HOUR = 5;
const SENT = { message: "A reset link has been sent to your email." };
const NOT_FOUND = "No account is associated with this email.";
const DISABLED = "This account is disabled. Please contact your clinic administrator.";
const INVALID = "This reset link is invalid or has expired.";

// 32 random bytes, base64url = always 43 characters
const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

/* ---------- 1) request a link ---------- */
async function sendResetLink(user, req) {
  const now = Date.now();
  const raw = crypto.randomBytes(32).toString("base64url");

  await prisma.$transaction([
    // only the newest link works
    prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(raw), // the raw token is never stored
        expiresAt: new Date(now + TTL_MINUTES * 60 * 1000),
        ip: req.ip,
        userAgent: (req.get("user-agent") || "").slice(0, 255),
      },
    }),
    // housekeeping
    prisma.passwordResetToken.deleteMany({ where: { createdAt: { lt: new Date(now - 7 * 24 * 60 * 60 * 1000) } } }),
  ]);

  // The link base comes from our own config, never from request headers.
  // The token is in the #fragment so it is never sent to any server or logged.
  const link = `${env.clientUrl}/reset-password#token=${raw}`;
  await sendMail({ to: user.email, ...resetEmail({ name: user.name, link, minutes: TTL_MINUTES }) });

  audit(req, "auth.password_reset_requested", "user", user.id, null, user);
}

export const forgotPassword = async (req, res) => {
  res.set("Cache-Control", "no-store");
  const p = z.object({ email: emailSchema }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });

  const user = await prisma.user.findFirst({ where: { email: p.data.email, deletedAt: null } });
  if (!user) {
    // the typed email is deliberately not logged: people sometimes paste a password into this box
    audit(req, "auth.password_reset_unknown_email", "user", null, null);
    return res.status(404).json({ message: NOT_FOUND });
  }
  if (user.status !== "active") return res.status(403).json({ message: DISABLED });

  const recent = await prisma.passwordResetToken.findMany({
    where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (recent.length >= MAX_PER_HOUR)
    return res.status(429).json({ message: "Too many reset requests for this account. Try again in an hour." });
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < COOLDOWN_MS)
    return res.status(429).json({ message: "A reset link was sent a moment ago. Please wait a minute before requesting another." });

  res.json(SENT);
  sendResetLink(user, req).catch((e) => console.error("forgot-password failed:", e.message));
};

/* ---------- 2) check a link (does not use it up) ---------- */
async function findValidToken(raw) {
  const t = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { user: true },
  });
  if (!t || t.usedAt || t.expiresAt < new Date() || t.user.deletedAt || t.user.status !== "active") return null;
  return t;
}

export const verifyResetToken = async (req, res) => {
  res.set("Cache-Control", "no-store");
  const p = z.object({ token: tokenSchema }).safeParse(req.body);
  if (!p.success || !(await findValidToken(p.data.token))) return res.status(400).json({ message: INVALID });
  res.json({ valid: true });
};

/* ---------- 3) set the new password ---------- */
const resetSchema = z.object({ token: tokenSchema, password: passwordSchema });

export const resetPassword = async (req, res) => {
  res.set("Cache-Control", "no-store");
  const p = resetSchema.safeParse(req.body);
  if (!p.success) {
    const issue = p.error.issues[0];
    return res.status(400).json({ message: issue.path[0] === "token" ? INVALID : issue.message });
  }
  const { token, password } = p.data;

  const t = await findValidToken(token);
  if (!t) return res.status(400).json({ message: INVALID });

  if (await verifyPassword(password, t.user.passwordHash))
    return res.status(400).json({ message: "New password must be different from your current password" });

  const passwordHash = await hashPassword(password);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    // Claim the token atomically: if two requests race, only one gets count = 1.
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: t.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count === 0) throw new HttpError(400, INVALID);

    await tx.user.update({
      where: { id: t.userId },
      data: {
        passwordHash,
        passwordChangedAt: now, // access tokens issued before this moment stop working
        failedLogins: 0,
        lockedUntil: null,
        emailVerifiedAt: t.user.emailVerifiedAt ?? now, // they just proved they own this mailbox
      },
    });
    await tx.passwordResetToken.updateMany({ where: { userId: t.userId, usedAt: null }, data: { usedAt: now } });
    await tx.session.updateMany({ where: { userId: t.userId, revokedAt: null }, data: { revokedAt: now } });
  });

  audit(req, "auth.password_reset_completed", "user", t.userId, null, t.user);
  sendMail({
    to: t.user.email,
    ...passwordChangedEmail({ name: t.user.name, when: now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) }),
  }).catch((e) => console.error("password-changed email failed:", e.message));

  clearAuthCookies(res);
  res.json({ message: "Password updated. Please sign in." });
};