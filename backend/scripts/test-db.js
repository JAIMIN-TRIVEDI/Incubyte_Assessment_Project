
import { prisma } from "../src/lib/prisma.js";

async function testDatabaseConnection() {
  try {
    const result = await prisma.$queryRaw`
      SELECT
        current_database() AS database,
        current_user AS username,
        NOW() AS server_time
    `;

    console.log("Database connection successful!");
    console.log(result);
  } catch (error) {
    console.error("Database connection failed:");
    console.error(error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

testDatabaseConnection();
