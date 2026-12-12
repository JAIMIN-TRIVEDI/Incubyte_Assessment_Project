
import "dotenv/config";

import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing from .env");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const categories = [
  {
    name: "Concerts & Music Festivals",
    slug: "concerts-music-festivals",
    description: "Live concerts, music shows and music festivals.",
  },
  {
    name: "Sports",
    slug: "sports",
    description: "Live sports events and competitions.",
  },
  {
    name: "Conferences & Workshops",
    slug: "conferences-workshops",
    description: "Professional conferences, seminars and workshops.",
  },
  {
    name: "Theatre & Performing Arts",
    slug: "theatre-performing-arts",
    description: "Theatre, dance, drama and performing arts.",
  },
  {
    name: "Comedy",
    slug: "comedy",
    description: "Stand-up comedy and comedy performances.",
  },
  {
    name: "Educational",
    slug: "educational",
    description: "Educational sessions, lectures and learning events.",
  },
  {
    name: "Other",
    slug: "other",
    description: "Events that do not fit another category.",
  },
];

async function seedCategories() {
  for (const category of categories) {
    await prisma.eventCategory.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        isActive: true,
      },
      create: category,
    });
  }

  console.log(`Seeded ${categories.length} event categories.`);
}

async function seedAdmin() {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error(
      "ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env"
    );
  }

  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must contain at least 12 characters.");
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    if (existingUser.role !== "ADMIN") {
      throw new Error(
        "The configured admin email already belongs to a non-admin user. Choose another email."
      );
    }

    console.log(`Admin account already exists: ${email}`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });

  console.log(`Created initial admin account: ${email}`);
}

async function main() {
  await seedCategories();
  await seedAdmin();

  console.log("Database seeding completed successfully.");
}

main()
  .catch((error) => {
    console.error("Database seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
