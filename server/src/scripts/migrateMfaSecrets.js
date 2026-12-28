import { PrismaClient } from "../generated/prisma/index.js";
import { encryptMfaSecret, isEncrypted } from "../utils/mfaCrypto.js";

const prisma = new PrismaClient();

async function migrate() {
  console.log("Starting MFA secret migration...");

  const users = await prisma.user.findMany({
    where: {
      mfaSecret: {
        not: null,
      },
    },
    select: {
      id: true,
      email: true,
      mfaSecret: true,
    },
  });

  console.log(`Found ${users.length} users with MFA secrets.`);

  let migratedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;

  for (const user of users) {
    try {
      if (isEncrypted(user.mfaSecret)) {
        console.log(`Skipping ${user.email} (already encrypted)`);
        skippedCount++;
        continue;
      }

      const encrypted = encryptMfaSecret(user.mfaSecret);

      await prisma.user.update({
        where: { id: user.id },
        data: { mfaSecret: encrypted },
      });

      console.log(`Migrated ${user.email}`);
      migratedCount++;
    } catch (error) {
      console.error(`Failed to migrate ${user.email}:`, error.message);
      errorCount++;
    }
  }

  console.log("\nMigration complete:");
  console.log(`- Migrated: ${migratedCount}`);
  console.log(`- Skipped:  ${skippedCount}`);
  console.log(`- Errors:   ${errorCount}`);

  await prisma.$disconnect();
}

migrate().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
