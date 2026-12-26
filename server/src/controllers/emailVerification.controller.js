import crypto from "crypto";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";
import { emailSchema, firstError } from "../utils/validators.js";
import { audit } from "../utils/audit.js";
import { sendMail } from "../services/mailer.js";
import { verificationEmail } from "../services/mailTemplates.js";

const TTL_MINUTES = 15;
const COOLDOWN_MS = 60 * 1000;
const MAX_PER_HOUR = 5;

const SENT = { message: "A verification link has been sent to your email." };
const INVALID = "This verification link is invalid or has expired.";

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export async function sendVerificationLink(user, req) {
  const now = Date.now();
  const raw = crypto.randomBytes(32).toString("base64url");

  await prisma.$transaction([
    prisma.emailVerificationToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
    prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: crypto.createHash("sha256").update(raw).digest("hex"),
        expiresAt: new Date(now + TTL_MINUTES * 60 * 1000),
        ip: req.ip,
        userAgent: (req.get("user-agent") || "").slice(0, 255),
      },
    }),
    prisma.emailVerificationToken.deleteMany({ where: { createdAt: { lt: new Date(now - 7 * 24 * 60 * 60 * 1000) } } }),
  ]);

  const link = `${env.clientUrl}/verify-email#token=${raw}`;
  await sendMail({ to: user.email, ...verificationEmail({ name: user.name, link, minutes: TTL_MINUTES }) });

  audit(req, "auth.verification_email_sent", "user", user.id, null, user);
}

export const sendVerificationEmail = async (req, res) => {
  res.set("Cache-Control", "no-store");
  const p = z.object({ email: emailSchema }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });

  const user = await prisma.user.findFirst({ where: { email: p.data.email, deletedAt: null } });
  if (!user) {
    audit(req, "auth.verification_unknown_email", "user", null, null);
    return res.json(SENT);
  }
  if (user.emailVerifiedAt) return res.json(SENT);

  const recent = await prisma.emailVerificationToken.findMany({
    where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (recent.length >= MAX_PER_HOUR)
    return res.status(429).json({ message: "Too many verification requests. Try again in an hour." });
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < COOLDOWN_MS)
    return res.status(429).json({ message: "A verification link was sent a moment ago. Please wait a minute before requesting another." });

  res.json(SENT);
  sendVerificationLink(user, req).catch((e) => console.error("send-verification failed:", e.message));
};

async function findValidToken(raw) {
  const t = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash: crypto.createHash("sha256").update(raw).digest("hex") },
    include: { user: true },
  });
  if (!t || t.usedAt || t.expiresAt < new Date() || t.user.deletedAt) return null;
  return t;
}

export const verifyEmail = async (req, res) => {
  res.set("Cache-Control", "no-store");
  const p = z.object({ token: tokenSchema }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: INVALID });

  const t = await findValidToken(p.data.token);
  if (!t) return res.status(400).json({ message: INVALID });

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.emailVerificationToken.updateMany({
      where: { id: t.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count === 0) throw new HttpError(400, INVALID);

    await tx.user.update({
      where: { id: t.userId },
      data: { emailVerifiedAt: now },
    });
    await tx.emailVerificationToken.updateMany({ where: { userId: t.userId, usedAt: null }, data: { usedAt: now } });
  });

  audit(req, "auth.email_verified", "user", t.userId, null, t.user);
  res.json({ message: "Email verified successfully. You can now sign in." });
};

export const resendVerification = async (req, res) => {
  res.set("Cache-Control", "no-store");
  const p = z.object({ email: emailSchema }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });

  const user = await prisma.user.findFirst({ where: { email: p.data.email, deletedAt: null } });
  if (!user || user.emailVerifiedAt) return res.json(SENT);

  const recent = await prisma.emailVerificationToken.findMany({
    where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (recent.length >= MAX_PER_HOUR)
    return res.status(429).json({ message: "Too many verification requests. Try again in an hour." });
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < COOLDOWN_MS)
    return res.status(429).json({ message: "A verification link was sent a moment ago. Please wait a minute before requesting another." });

  res.json(SENT);
  sendVerificationLink(user, req).catch((e) => console.error("resend-verification failed:", e.message));
};