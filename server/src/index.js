import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import app from "./app.js";

await prisma.$queryRaw`SELECT 1`;
console.log("Connected to PostgreSQL");

const server = app.listen(env.port, () => console.log(`API on :${env.port}`));

const shutdown = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);