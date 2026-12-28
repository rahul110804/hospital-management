import crypto from "crypto";
import { env } from "../config/env.js";

/**
 * Envelope encryption for MFA TOTP secrets.
 *
 * Format: v1$<base64(iv)>$<base64(ciphertext)>$<base64(authTag)>
 * - v1 = key version tag for zero-downtime rotation
 * - iv = 12-byte random nonce (per-record, unique)
 * - ciphertext = AES-256-GCM encrypted secret
 * - authTag = 16-byte GCM authentication tag
 *
 * Master key from env.MFA_MASTER_KEY (32 bytes base64-decoded).
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KEY_VERSION = "v1";

export function encryptMfaSecret(plaintext) {
  if (!plaintext) return null;

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, env.mfaMasterKey, iv);

  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format: v1$iv$ciphertext$authTag (all base64)
  return `${KEY_VERSION}$${iv.toString("base64")}$${ciphertext.toString("base64")}$${authTag.toString("base64")}`;
}

export function decryptMfaSecret(encrypted) {
  if (!encrypted) return null;

  // Handle legacy unencrypted secrets (for migration)
  if (!encrypted.startsWith(`${KEY_VERSION}$`)) {
    // Legacy plaintext secret - return as-is for verification,
    // will be re-encrypted on next write
    return encrypted;
  }

  const parts = encrypted.split("$");
  if (parts.length !== 4) {
    throw new Error("Invalid encrypted MFA secret format");
  }

  const [version, ivB64, ciphertextB64, authTagB64] = parts;

  if (version !== KEY_VERSION) {
    throw new Error(`Unsupported key version: ${version}`);
  }

  const iv = Buffer.from(ivB64, "base64");
  const ciphertext = Buffer.from(ciphertextB64, "base64");
  const authTag = Buffer.from(authTagB64, "base64");

  if (iv.length !== IV_LENGTH) {
    throw new Error("Invalid IV length");
  }
  if (authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error("Invalid auth tag length");
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, env.mfaMasterKey, iv);
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString("utf8");
}

/**
 * Check if a secret is already encrypted with current version
 */
export function isEncrypted(encrypted) {
  return encrypted && encrypted.startsWith(`${KEY_VERSION}$`);
}

/**
 * Re-encrypt a secret (used for key rotation)
 * Returns new encrypted value or null if input was null
 */
export function reEncryptMfaSecret(encrypted) {
  const plaintext = decryptMfaSecret(encrypted);
  if (!plaintext) return null;
  return encryptMfaSecret(plaintext);
}