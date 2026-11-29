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

export const env = {
  isProd: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT) || 5000,
  clientUrl: (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, ""),
  jwtSecret,
};