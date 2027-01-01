import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { hashPassword, verifyPassword, dummyCompare } from "../utils/passwords.js";
import { signAccess, newRefreshToken, hashToken, setAuthCookies, clearAuthCookies } from "../utils/tokens.js";
import { nameSchema, emailSchema, passwordSchema, firstError } from "../utils/validators.js";
import { audit } from "../utils/audit.js";
import { ensureTenantContext } from "../utils/tenant.js";

const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const REUSE_GRACE_MS = 10 * 1000;

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, activeOrganizationId: u.activeOrganizationId ?? null, activeBranchId: u.activeBranchId ?? null });
const agent = (req) => (req.get("user-agent") || "").slice(0, 255);

async function startSession(req, res, user) {
  const refresh = newRefreshToken();
  await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refresh),
      userAgent: agent(req),
      ip: req.ip,
      expiresAt: new Date(Date.now() + REFRESH_MS),
    },
  });
  setAuthCookies(res, refresh);
  return signAccess(user);
}

// Public sign-up creates PATIENTS only. Doctors are created by an admin.
const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  consent: z.boolean().refine((v) => v === true, "You must accept the privacy notice"),
});

export const register = async (req, res) => {
  const p = registerSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });
  const { name, email, password } = p.data;

  if (await prisma.user.findUnique({ where: { email } }))
    return res.status(409).json({ message: "Email already registered" });

  const user = await prisma.user.create({
    data: {
      email,
      name,
      role: "patient",
      passwordHash: await hashPassword(password),
      patient: { create: { consents: { create: { purpose: "care_and_records", ip: req.ip } } } },
    },
  });

  // Send verification email instead of auto-login
  const { sendVerificationLink } = await import("./emailVerification.controller.js");
  await sendVerificationLink(user, req);

  audit(req, "auth.register", "user", user.id, null, user);
  res.status(201).json({ message: "Account created successfully. Please check your email to verify your address before signing in." });
};

const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(200) });

export const login = async (req, res) => {
  const p = loginSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });
  const { email, password } = p.data;

  const invalid = () => res.status(401).json({ message: "Invalid email or password" });
  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });

  if (!user) {
    await dummyCompare(password);
    audit(req, "auth.login_failed", "user", null, { reason: "unknown_email" });
    return invalid();
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    audit(req, "auth.login_locked", "user", user.id, null, user);
    return res.status(429).json({ message: "Account temporarily locked. Try again later." });
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    const fails = user.failedLogins + 1;
    await prisma.user.update({
      where: { id: user.id },
      data:
        fails >= MAX_FAILS
          ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) }
          : { failedLogins: fails },
    });
    audit(req, "auth.login_failed", "user", user.id, null, user);
    return invalid();
  }

  if (user.status !== "active") return res.status(403).json({ message: "Account is not active" });

  // Require email verification before login
  if (!user.emailVerifiedAt) {
    audit(req, "auth.login_unverified_email", "user", user.id, null, user);
    return res.status(403).json({ message: "Please verify your email address before signing in. Check your inbox for the verification link." });
  }

  // Check if MFA is required for admin/doctor
  const requiresMfa = (user.role === "admin" || user.role === "doctor") && user.mfaEnabled;
  if (requiresMfa) {
    // Don't create session yet, require MFA verification first
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    audit(req, "auth.login_mfa_required", "user", user.id, null, user);
    return res.json({ mfaRequired: true, userId: user.id });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await ensureTenantContext(user);
  const accessToken = await startSession(req, res, user);
  audit(req, "auth.login", "user", user.id, null, user);
  res.json({ user: publicUser(user), accessToken });
};

// Rotating refresh tokens: every refresh retires the old token and issues a new one.
export const refresh = async (req, res) => {
  const raw = req.cookies?.refresh_token;
  if (!raw) return res.status(401).json({ message: "Not authenticated" });

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { user: true },
  });
  if (!session) {
    clearAuthCookies(res);
    return res.status(401).json({ message: "Session expired" });
  }

  if (session.revokedAt) {
    // Two tabs refreshing at the same moment is normal; reuse long after rotation means a stolen token.
    if (Date.now() - session.revokedAt.getTime() < REUSE_GRACE_MS)
      return res.status(401).json({ message: "Session expired" });
    await prisma.session.updateMany({
      where: { userId: session.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    audit(req, "auth.refresh_reuse_detected", "user", session.userId, null, session.user);
    clearAuthCookies(res);
    return res.status(401).json({ message: "Session expired" });
  }

  const u = session.user;
  if (session.expiresAt < new Date() || u.deletedAt || u.status !== "active") {
    clearAuthCookies(res);
    return res.status(401).json({ message: "Session expired" });
  }

  await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  await ensureTenantContext(u);
  const accessToken = await startSession(req, res, u);
  res.json({ user: publicUser(u), accessToken });
};

export const logout = async (req, res) => {
  const raw = req.cookies?.refresh_token;
  if (raw)
    await prisma.session.updateMany({
      where: { tokenHash: hashToken(raw), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  clearAuthCookies(res);
  res.json({ ok: true });
};

export const me = (req, res) => res.json({ user: publicUser(req.user) });