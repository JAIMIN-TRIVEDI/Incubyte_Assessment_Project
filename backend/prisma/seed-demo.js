import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

if (process.env.RUN_DEMO_SEED !== "true") {
  console.error(
    "Refusing to run demo seeder: set RUN_DEMO_SEED=true to confirm demo database population."
  );
  process.exit(1);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is missing.");
}

const demoPassword = process.env.DEMO_CUSTOMER_PASSWORD;
if (!demoPassword || demoPassword.length < 8) {
  throw new Error(
    "DEMO_CUSTOMER_PASSWORD must be set and contain at least 8 characters."
  );
}

console.warn(
  "[Demo Seeder] WARNING: This script populates demo records and is intended for demo/non-critical environments."
);

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const DEMO_CUSTOMERS = [
  { name: "Aarav Patel", email: "demo.aarav@evently.test" },
  { name: "Priya Sharma", email: "demo.priya@evently.test" },
  { name: "Vivaan Mehta", email: "demo.vivaan@evently.test" },
  { name: "Ananya Iyer", email: "demo.ananya@evently.test" },
  { name: "Rohan Kulkarni", email: "demo.rohan@evently.test" },
];

const DEMO_VENUES = [
  {
    name: "Tagore Hall",
    address: "Paldi Cross Road, Near Sanskar Kendra",
    city: "Ahmedabad",
    state: "Gujarat",
    country: "India",
    postalCode: "380007",
    capacity: 750,
  },
  {
    name: "NCPA Tata Theatre",
    address: "NCPA Marg, Nariman Point",
    city: "Mumbai",
    state: "Maharashtra",
    country: "India",
    postalCode: "400021",
    capacity: 1000,
  },
  {
    name: "Bangalore International Centre",
    address: "7, 4th Main Road, Domlur II Stage",
    city: "Bengaluru",
    state: "Karnataka",
    country: "India",
    postalCode: "560071",
    capacity: 600,
  },
  {
    name: "Siri Fort Auditorium",
    address: "August Kranti Marg, Siri Institutional Area",
    city: "New Delhi",
    state: "Delhi",
    country: "India",
    postalCode: "110049",
    capacity: 1800,
  },
  {
    name: "Balgandharva Rangmandir",
    address: "Jangli Maharaj Road, Shivajinagar",
    city: "Pune",
    state: "Maharashtra",
    country: "India",
    postalCode: "411004",
    capacity: 900,
  },
];

function futureDate(daysFromNow, hour = 18) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
}

const DEMO_EVENTS = [
  {
    slug: "demo-ahmedabad-indie-music-fest",
    title: "Ahmedabad Indie Music Fest",
    description: "An evening of live indie bands and acoustic performances.",
    categorySlug: "concerts-music-festivals",
    venueIndex: 0,
    status: "PUBLISHED",
    daysFromNow: 14,
    tickets: [
      { name: "Early Bird", pricePaise: 49900n, totalQuantity: 100 },
      { name: "General", pricePaise: 79900n, totalQuantity: 200 },
      { name: "VIP", pricePaise: 149900n, totalQuantity: 50 },
    ],
  },
  {
    slug: "demo-mumbai-symphony-night",
    title: "Mumbai Symphony Night",
    description: "Classical fusion orchestra live at Nariman Point.",
    categorySlug: "concerts-music-festivals",
    venueIndex: 1,
    status: "PUBLISHED",
    daysFromNow: 21,
    tickets: [
      { name: "General", pricePaise: 99900n, totalQuantity: 180 },
      { name: "Premium", pricePaise: 199900n, totalQuantity: 80 },
    ],
  },
  {
    slug: "demo-gujarat-premier-cricket-cup",
    title: "Gujarat Premier T20 Cup",
    description: "Floodlit T20 exhibition match featuring regional stars.",
    categorySlug: "sports",
    venueIndex: 0,
    status: "PUBLISHED",
    daysFromNow: 25,
    tickets: [
      { name: "General", pricePaise: 39900n, totalQuantity: 300 },
      { name: "VIP", pricePaise: 129900n, totalQuantity: 60 },
    ],
  },
  {
    slug: "demo-bengaluru-marathon-expo",
    title: "Bengaluru Runners & Fitness Expo",
    description: "Community fitness challenge, workshops, and gear showcase.",
    categorySlug: "sports",
    venueIndex: 2,
    status: "PUBLISHED",
    daysFromNow: 30,
    tickets: [
      { name: "Early Bird", pricePaise: 29900n, totalQuantity: 150 },
      { name: "General", pricePaise: 49900n, totalQuantity: 200 },
    ],
  },
  {
    slug: "demo-india-cloud-ai-summit",
    title: "India Cloud & AI Summit",
    description: "Full-day engineering conference on distributed systems and AI.",
    categorySlug: "conferences-workshops",
    venueIndex: 2,
    status: "PUBLISHED",
    daysFromNow: 18,
    tickets: [
      { name: "General", pricePaise: 149900n, totalQuantity: 200 },
      { name: "VIP", pricePaise: 299900n, totalQuantity: 50 },
    ],
  },
  {
    slug: "demo-pune-fullstack-workshop",
    title: "Pune Full-Stack Architecture Workshop",
    description: "Hands-on Node.js, PostgreSQL, and React workshop.",
    categorySlug: "conferences-workshops",
    venueIndex: 4,
    status: "PUBLISHED",
    daysFromNow: 28,
    tickets: [
      { name: "Early Bird", pricePaise: 69900n, totalQuantity: 60 },
      { name: "General", pricePaise: 99900n, totalQuantity: 90 },
    ],
  },
  {
    slug: "demo-tagore-classic-drama",
    title: "The Classic Stage Play",
    description: "Award-winning contemporary Gujarati and Hindi theatre production.",
    categorySlug: "theatre-performing-arts",
    venueIndex: 0,
    status: "PUBLISHED",
    daysFromNow: 16,
    tickets: [
      { name: "General", pricePaise: 29900n, totalQuantity: 150 },
      { name: "Premium", pricePaise: 59900n, totalQuantity: 75 },
    ],
  },
  {
    slug: "demo-delhi-classical-dance-gala",
    title: "Delhi Classical Dance Gala",
    description: "Kathak and Bharatanatyam evening showcase.",
    categorySlug: "theatre-performing-arts",
    venueIndex: 3,
    status: "PUBLISHED",
    daysFromNow: 35,
    tickets: [
      { name: "General", pricePaise: 49900n, totalQuantity: 250 },
      { name: "VIP", pricePaise: 119900n, totalQuantity: 60 },
    ],
  },
  {
    slug: "demo-ahmedabad-standup-special",
    title: "Ahmedabad Stand-Up Comedy Night",
    description: "90 minutes of clean observational comedy.",
    categorySlug: "comedy",
    venueIndex: 0,
    status: "PUBLISHED",
    daysFromNow: 12,
    tickets: [
      { name: "Early Bird", pricePaise: 34900n, totalQuantity: 80 },
      { name: "General", pricePaise: 49900n, totalQuantity: 120 },
    ],
  },
  {
    slug: "demo-mumbai-late-night-laughs",
    title: "Mumbai Late-Night Comedy Club",
    description: "Curated line-up of Mumbai's top stand-up comics.",
    categorySlug: "comedy",
    venueIndex: 1,
    status: "PUBLISHED",
    daysFromNow: 22,
    tickets: [
      { name: "General", pricePaise: 59900n, totalQuantity: 140 },
      { name: "Premium", pricePaise: 89900n, totalQuantity: 60 },
    ],
  },
  {
    slug: "demo-startup-finance-bootcamp",
    title: "Startup Finance & Product Bootcamp",
    description: "Practical seminar for early-stage founders and students.",
    categorySlug: "educational",
    venueIndex: 3,
    status: "PUBLISHED",
    daysFromNow: 40,
    tickets: [
      { name: "General", pricePaise: 39900n, totalQuantity: 180 },
      { name: "VIP", pricePaise: 79900n, totalQuantity: 40 },
    ],
  },
  {
    slug: "demo-design-thinking-masterclass",
    title: "Design Thinking Masterclass",
    description: "Interactive product design and UX research session.",
    categorySlug: "educational",
    venueIndex: 4,
    status: "PUBLISHED",
    daysFromNow: 33,
    tickets: [
      { name: "General", pricePaise: 49900n, totalQuantity: 100 },
      { name: "Premium", pricePaise: 89900n, totalQuantity: 40 },
    ],
  },
  {
    slug: "demo-winter-craft-bazaar",
    title: "Winter Artisan & Craft Bazaar",
    description: "Weekend cultural showcase featuring local artisans.",
    categorySlug: "other",
    venueIndex: 0,
    status: "DRAFT",
    daysFromNow: 45,
    tickets: [
      { name: "General", pricePaise: 19900n, totalQuantity: 200 },
      { name: "VIP", pricePaise: 49900n, totalQuantity: 50 },
    ],
  },
  {
    slug: "demo-spring-jazz-preview",
    title: "Spring Jazz Preview (Draft)",
    description: "Upcoming jazz quartet evening currently in draft.",
    categorySlug: "concerts-music-festivals",
    venueIndex: 1,
    status: "DRAFT",
    daysFromNow: 50,
    tickets: [
      { name: "General", pricePaise: 69900n, totalQuantity: 120 },
      { name: "VIP", pricePaise: 129900n, totalQuantity: 30 },
    ],
  },
  {
    slug: "demo-monsoon-open-air-concert",
    title: "Monsoon Open-Air Concert (Cancelled)",
    description: "Rescheduled outdoor concert.",
    categorySlug: "concerts-music-festivals",
    venueIndex: 4,
    status: "CANCELLED",
    daysFromNow: 20,
    tickets: [
      { name: "General", pricePaise: 59900n, totalQuantity: 150 },
      { name: "VIP", pricePaise: 119900n, totalQuantity: 40 },
    ],
  },
];

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminUser = adminEmail
    ? await prisma.user.findUnique({ where: { email: adminEmail } })
    : await prisma.user.findFirst({ where: { role: "ADMIN" } });

  if (!adminUser) {
    throw new Error("No ADMIN user found. Run prisma/seed.js first.");
  }

  const passwordHash = await bcrypt.hash(demoPassword, 10);
  const customers = [];
  for (const c of DEMO_CUSTOMERS) {
    const user = await prisma.user.upsert({
      where: { email: c.email },
      update: { name: c.name },
      create: {
        name: c.name,
        email: c.email,
        passwordHash,
        role: "CUSTOMER",
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
      },
    });
    customers.push(user);
  }

  const venues = [];
  for (const v of DEMO_VENUES) {
    let venue = await prisma.venue.findFirst({
      where: { name: v.name, city: v.city },
    });
    if (!venue) {
      venue = await prisma.venue.create({ data: v });
    }
    venues.push(venue);
  }

  const categories = await prisma.eventCategory.findMany();
  const categoryMap = new Map(categories.map((cat) => [cat.slug, cat.id]));

  const seededEvents = [];
  for (const ev of DEMO_EVENTS) {
    const categoryId = categoryMap.get(ev.categorySlug);
    if (!categoryId) {
      throw new Error(`Missing category ${ev.categorySlug}. Run prisma/seed.js first.`);
    }
    const startAt = futureDate(ev.daysFromNow, 18);
    const endAt = futureDate(ev.daysFromNow, 21);

    const event = await prisma.event.upsert({
      where: { slug: ev.slug },
      update: {},
      create: {
        title: ev.title,
        slug: ev.slug,
        description: ev.description,
        status: ev.status,
        categoryId,
        venueId: venues[ev.venueIndex].id,
        createdById: adminUser.id,
        startAt,
        endAt,
      },
    });

    const ticketTypes = [];
    for (const tt of ev.tickets) {
      let existingTt = await prisma.ticketType.findFirst({
        where: { eventId: event.id, name: tt.name },
      });
      if (!existingTt) {
        existingTt = await prisma.ticketType.create({
          data: {
            eventId: event.id,
            name: tt.name,
            pricePaise: tt.pricePaise,
            totalQuantity: tt.totalQuantity,
          },
        });
      }
      ticketTypes.push(existingTt);
    }

    seededEvents.push({ event, ticketTypes });
  }

  const publishedEvents = seededEvents.filter((e) => e.event.status === "PUBLISHED");
  const bookingStatuses = ["CONFIRMED", "CONFIRMED", "CONFIRMED", "PENDING", "CANCELLED", "EXPIRED"];

  let createdBookings = 0;
  for (let i = 0; i < 24; i++) {
    const ref = `EVT-DEMO-${String(i + 1).padStart(3, "0")}`;
    const existing = await prisma.booking.findUnique({ where: { bookingReference: ref } });
    if (existing) continue;

    const target = publishedEvents[i % publishedEvents.length];
    const customer = customers[i % customers.length];
    const tt = target.ticketTypes[0];
    const qty = (i % 3) + 1;
    const status = bookingStatuses[i % bookingStatuses.length];
    const subtotalPaise = BigInt(tt.pricePaise) * BigInt(qty);

    await prisma.$transaction(async (tx) => {
      await tx.booking.create({
        data: {
          bookingReference: ref,
          userId: customer.id,
          status,
          totalAmountPaise: subtotalPaise,
          confirmedAt: status === "CONFIRMED" ? new Date() : null,
          cancelledAt: status === "CANCELLED" ? new Date() : null,
          expiresAt: status === "PENDING" ? futureDate(1, 12) : null,
          items: {
            create: {
              ticketTypeId: tt.id,
              quantity: qty,
              unitPricePaise: tt.pricePaise,
              subtotalPaise,
              status:
                status === "CONFIRMED"
                  ? "CONFIRMED"
                  : status === "CANCELLED"
                    ? "CANCELLED"
                    : "PENDING",
            },
          },
        },
      });

      if (status === "CONFIRMED") {
        await tx.ticketType.update({
          where: { id: tt.id },
          data: { soldQuantity: { increment: qty } },
        });
      } else if (status === "PENDING") {
        await tx.ticketType.update({
          where: { id: tt.id },
          data: { reservedQuantity: { increment: qty } },
        });
      }
    });
    createdBookings++;
  }

  console.log(
    `Demo seed complete: ${customers.length} customers, ${venues.length} venues, ${seededEvents.length} events, ${createdBookings} new bookings.`
  );
}

main()
  .catch((err) => {
    console.error("Demo seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
