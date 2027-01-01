import { z } from "zod";
import crypto from "crypto";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { prisma } from "../config/prisma.js";
import { ensureTenantContext } from "../utils/tenant.js";
import { env } from "../config/env.js";
import { hashToken, verifyAccess } from "../utils/tokens.js";
import { firstError } from "../utils/validators.js";
import { audit } from "../utils/audit.js";
import { clearAuthCookies } from "../utils/tokens.js";
import { encryptMfaSecret, decryptMfaSecret, isEncrypted, reEncryptMfaSecret } from "../utils/mfaCrypto.js";

const MFA_ISSUER = "MediSync HMS";
const BACKUP_CODE_COUNT = 8;
const BACKUP_CODE_BYTES = 4; // 4 bytes = 8 hex chars per code

const setupSchema = z.object({});
const verifySchema = z.object({ code: z.string().regex(/^\d{6}$/) });
// Allow 6-digit TOTP codes OR 8-char hex backup codes
const codeSchema = z.string().regex(/^(\d{6}|[0-9a-f]{8})$/i);
const disableSchema = z.object({ password: z.string().min(1).max(200), code: codeSchema });
const loginVerifySchema = z.object({ userId: z.string().uuid(), code: codeSchema });

function createBackupCodes(count = BACKUP_CODE_COUNT) {
  const codes = [];
  for (let i = 0; i < count; i++) {
    codes.push(crypto.randomBytes(BACKUP_CODE_BYTES).toString("hex"));
  }
  return codes;
}

async function hashBackupCodes(codes) {
  const results = [];
  for (const code of codes) {
    results.push({ codeHash: crypto.createHash("sha256").update(code).digest("hex") });
  }
  return results;
}

export const setupMfa = async (req, res) => {
  const userId = req.user.id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, mfaEnabled: true, mfaSecret: true },
  });

  if (!user) return res.status(401).json({ message: "Not authenticated" });
  if (user.mfaEnabled) return res.status(400).json({ message: "MFA is already enabled" });

  const secret = authenticator.generateSecret();
  const otpauth = authenticator.keyuri(user.email, MFA_ISSUER, secret);
  const qrCodeDataUrl = await QRCode.toDataURL(otpauth);

  // Encrypt the secret before storing
  const encryptedSecret = encryptMfaSecret(secret);

  await prisma.user.update({
    where: { id: userId },
    data: { mfaSecret: encryptedSecret },
  });

  audit(req, "auth.mfa_setup_started", "user", userId, null, user);

  res.json({
    secret, // Return plaintext once for QR setup, never stored
    qrCode: qrCodeDataUrl,
    message: "Scan the QR code with your authenticator app, then verify with a 6-digit code.",
  });
};

export const verifyMfa = async (req, res) => {
  const p = verifySchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });

  const { code } = p.data;
  const userId = req.user.id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, mfaEnabled: true, mfaSecret: true },
  });

  if (!user) return res.status(401).json({ message: "Not authenticated" });
  if (user.mfaEnabled) return res.status(400).json({ message: "MFA is already enabled" });
  if (!user.mfaSecret) return res.status(400).json({ message: "MFA setup not initiated" });

  // Decrypt secret for verification
  const secret = decryptMfaSecret(user.mfaSecret);
  if (!secret) return res.status(400).json({ message: "MFA setup not initiated" });

  const valid = authenticator.check(code, secret);
  if (!valid) {
    audit(req, "auth.mfa_verify_failed", "user", userId, null, user);
    return res.status(400).json({ message: "Invalid code. Please try again." });
  }

  const backupCodes = createBackupCodes();
  const hashedCodes = await hashBackupCodes(backupCodes);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: true },
    }),
    ...hashedCodes.map((h) => prisma.mfaBackupCode.create({ data: { userId, codeHash: h.codeHash } })),
  ]);

  audit(req, "auth.mfa_enabled", "user", userId, { backupCodesCount: backupCodes.length }, user);

  res.json({
    message: "MFA enabled successfully. Save your backup codes in a safe place.",
    backupCodes,
  });
};

export const disableMfa = async (req, res) => {
  const p = disableSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });

  const { password, code } = p.data;
  const userId = req.user.id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, passwordHash: true, mfaEnabled: true, mfaSecret: true },
  });

  if (!user) return res.status(401).json({ message: "Not authenticated" });
  if (!user.mfaEnabled) return res.status(400).json({ message: "MFA is not enabled" });

  const { verifyPassword } = await import("../utils/passwords.js");
  if (!(await verifyPassword(password, user.passwordHash))) {
    audit(req, "auth.mfa_disable_failed", "user", userId, { reason: "wrong_password" }, user);
    return res.status(400).json({ message: "Password is incorrect" });
  }

  // Decrypt secret for verification
  const secret = decryptMfaSecret(user.mfaSecret);
  if (!secret) return res.status(400).json({ message: "MFA secret not found" });

  const valid = authenticator.check(code, secret);
  if (!valid) {
    const backupCode = await prisma.mfaBackupCode.findFirst({
      where: { userId, usedAt: null, codeHash: crypto.createHash("sha256").update(code).digest("hex") },
    });
    if (backupCode) {
      await prisma.mfaBackupCode.update({ where: { id: backupCode.id }, data: { usedAt: new Date() } });
    } else {
      audit(req, "auth.mfa_disable_failed", "user", userId, { reason: "invalid_code" }, user);
      return res.status(400).json({ message: "Invalid code. Please try again." });
    }
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { mfaEnabled: false, mfaSecret: null } }),
    prisma.mfaBackupCode.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } }),
  ]);

  audit(req, "auth.mfa_disabled", "user", userId, null, user);

  res.json({ message: "MFA disabled successfully." });
};

export const getMfaStatus = async (req, res) => {
  const userId = req.user.id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { mfaEnabled: true, mfaSecret: true },
  });

  if (!user) return res.status(401).json({ message: "Not authenticated" });

  const backupCodesCount = await prisma.mfaBackupCode.count({
    where: { userId, usedAt: null },
  });

  res.json({ mfaEnabled: user.mfaEnabled, backupCodesCount });
};

export const generateBackupCodes = async (req, res) => {
  const userId = req.user.id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, mfaEnabled: true },
  });

  if (!user || !user.mfaEnabled) return res.status(400).json({ message: "MFA is not enabled" });

  const backupCodes = createBackupCodes();
  const hashedCodes = await hashBackupCodes(backupCodes);

  await prisma.$transaction([
    prisma.mfaBackupCode.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } }),
    ...hashedCodes.map((h) => prisma.mfaBackupCode.create({ data: { userId, codeHash: h.codeHash } })),
  ]);

  audit(req, "auth.mfa_backup_codes_regenerated", "user", userId, { count: backupCodes.length }, user);

  res.json({ message: "New backup codes generated. Save them in a safe place.", backupCodes });
};

export const verifyMfaLogin = async (req, res) => {
  const p = loginVerifySchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: firstError(p) });

  const { userId, code } = p.data;

  const user = await prisma.user.findUnique({
    where: { id: userId, deletedAt: null, status: "active" },
    select: { id: true, email: true, name: true, role: true, mfaEnabled: true, mfaSecret: true, passwordHash: true },
  });

  if (!user) return res.status(401).json({ message: "Invalid credentials" });
  if (!user.mfaEnabled || !user.mfaSecret) return res.status(400).json({ message: "MFA not configured" });

  // Decrypt secret for verification
  const secret = decryptMfaSecret(user.mfaSecret);
  if (!secret) return res.status(400).json({ message: "MFA secret not found" });

  let valid = authenticator.check(code, secret);
  let usedBackup = false;

  if (!valid) {
    const backupCode = await prisma.mfaBackupCode.findFirst({
      where: { userId, usedAt: null, codeHash: crypto.createHash("sha256").update(code).digest("hex") },
    });
    if (backupCode) {
      await prisma.mfaBackupCode.update({ where: { id: backupCode.id }, data: { usedAt: new Date() } });
      valid = true;
      usedBackup = true;
    }
  }

  if (!valid) {
    audit(req, "auth.mfa_login_failed", "user", userId, { backupUsed: usedBackup }, user);
    return res.status(400).json({ message: "Invalid code. Please try again." });
  }

  const { signAccess, newRefreshToken, setAuthCookies } = await import("../utils/tokens.js");
  const refresh = newRefreshToken();

  await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refresh),
      userAgent: (req.get("user-agent") || "").slice(0, 255),
      ip: req.ip,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  const fullUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, name: true, email: true, role: true, activeOrganizationId: true, activeBranchId: true },
  });
  await ensureTenantContext(fullUser);
  setAuthCookies(res, signAccess(fullUser), refresh);

  audit(req, "auth.mfa_login", "user", userId, { backupUsed: usedBackup }, user);

  res.json({ user: { id: fullUser.id, name: fullUser.name, email: fullUser.email, role: fullUser.role, activeOrganizationId: fullUser.activeOrganizationId, activeBranchId: fullUser.activeBranchId }, accessToken: signAccess(fullUser) });
};