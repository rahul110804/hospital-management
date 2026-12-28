import "dotenv/config";

const required = (key) => {
  const v = process.env[key];
  if (!v) {
    console.error(`Missing ${key} in server/.env`);
    process.exit(1);
  }
  return v;
};

const jwtSecret = required("JWT_SECRET");
if (jwtSecret.length < 32) {
  console.error("JWT_SECRET must be at least 32 characters");
  process.exit(1);
}
required("DATABASE_URL");

// MFA Master Key for envelope encryption of TOTP secrets
// Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
const mfaMasterKeyB64 = required("MFA_MASTER_KEY");
let mfaMasterKey;
try {
  mfaMasterKey = Buffer.from(mfaMasterKeyB64, "base64");
} catch {
  console.error("MFA_MASTER_KEY must be valid base64");
  process.exit(1);
}
if (mfaMasterKey.length !== 32) {
  console.error("MFA_MASTER_KEY must decode to exactly 32 bytes (256-bit)");
  process.exit(1);
}

const isProd = process.env.NODE_ENV === "production";

const smtp = {
  host: process.env.SMTP_HOST || "",
  port: Number(process.env.SMTP_PORT) || 465,
  user: process.env.SMTP_USER || "",
  pass: process.env.SMTP_PASS || "",
  from: process.env.MAIL_FROM || process.env.SMTP_USER || "MediSync <no-reply@medisync.local>",
};

if (isProd && !smtp.host) {
  console.error("SMTP_HOST is required in production (password reset emails)");
  process.exit(1);
}

const cloudflare = {
  accountId: process.env.CLOUDFLARE_ACCOUNT_ID || "",
  apiKey: process.env.CLOUDFLARE_API_KEY || "",
  visionModel: process.env.CLOUDFLARE_VISION_MODEL || "@cf/meta/llama-3.2-11b-vision-instruct",
  visionTimeout: Number(process.env.CLOUDFLARE_VISION_TIMEOUT) || 60000,
};

export const env = {
  isProd,
  port: Number(process.env.PORT) || 5000,
  clientUrl: (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, ""),
  jwtSecret,
  smtp,
  cloudflare,
  mfaMasterKey,
};