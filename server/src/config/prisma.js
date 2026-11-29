import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.ts";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing in server/.env");

// Supabase requires TLS. rejectUnauthorized:false skips certificate verification, which is OK for
// development; for production, pin Supabase's CA certificate instead. Set DB_SSL=false for a local Postgres.
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === "false" ? false : { rejectUnauthorized: false },
});

export const prisma = new PrismaClient({ adapter });