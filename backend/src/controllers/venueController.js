
import prisma from "../config/database.js";
import AppError from "../utils/AppError.js";

export async function createVenue(req, res, next) {
  try {
    const {
      name,
      address,
      city,
      state,
      country = "India",
      postalCode,
      capacity,
      latitude,
      longitude,
    } = req.body;

    // Required fields
    if (
      typeof name !== "string" ||
      typeof address !== "string" ||
      typeof city !== "string" ||
      typeof state !== "string" ||
      !name.trim() ||
      !address.trim() ||
      !city.trim() ||
      !state.trim()
    ) {
      throw new AppError(
        "Name, address, city and state are required.",
        400
      );
    }

    if (name.trim().length > 180 ||
        city.trim().length > 100 ||
        state.trim().length > 100) {
      throw new AppError("One or more text fields exceed their allowed length.", 400);
    }

    if (typeof country !== "string" || !country.trim() || country.trim().length > 100) {
      throw new AppError("Please provide a valid country.", 400);
    }

    // Optional capacity
    if (
      capacity !== undefined &&
      capacity !== null &&
      (!Number.isInteger(capacity) || capacity <= 0)
    ) {
      throw new AppError("Capacity must be a positive integer.", 400);
    }

    // Optional coordinates
    const hasLatitude = latitude !== undefined && latitude !== null;
    const hasLongitude = longitude !== undefined && longitude !== null;

    if (hasLatitude !== hasLongitude) {
      throw new AppError("Latitude and longitude must be provided together.", 400);
    }

    if (hasLatitude) {
      const lat = Number(latitude);
      const lng = Number(longitude);

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        throw new AppError("Invalid latitude or longitude.", 400);
      }
    }

    if (postalCode !== undefined && postalCode !== null &&
        (typeof postalCode !== "string" || postalCode.length > 15)) {
      throw new AppError("Postal code must be a string of at most 15 characters.", 400);
    }

    const existingVenue = await prisma.venue.findFirst({
      where: {
        name: { equals: name.trim(), mode: "insensitive" },
        city: { equals: city.trim(), mode: "insensitive" },
        state: { equals: state.trim(), mode: "insensitive" },
        country: { equals: country.trim(), mode: "insensitive" },
      },
    });

    if (existingVenue) {
      return res.status(200).json({
        success: true,
        message: "Venue already exists.",
        data: { venue: existingVenue },
      });
    }

    const venue = await prisma.venue.create({
      data: {
        name: name.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        country: country.trim(),
        postalCode: postalCode?.trim() || null,
        capacity: capacity ?? null,
        latitude: hasLatitude ? Number(latitude) : null,
        longitude: hasLongitude ? Number(longitude) : null,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Venue created successfully.",
      data: { venue },
    });
  } catch (error) {
    next(error);
  }
}

export async function getVenues(req, res, next) {
  try {
    const {
      city,
      search,
      page = "1",
      limit = "10",
    } = req.query;

    const pageNumber = Number(page);
    const pageSize = Number(limit);

    if (
      !Number.isInteger(pageNumber) ||
      !Number.isInteger(pageSize) ||
      pageNumber < 1 ||
      pageSize < 1 ||
      pageSize > 100
    ) {
      throw new AppError("Invalid pagination parameters.", 400);
    }

    const where = {};

    if (typeof city === "string" && city.trim()) {
      where.city = {
        equals: city.trim(),
        mode: "insensitive",
      };
    }

    if (typeof search === "string" && search.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: "insensitive" } },
        { address: { contains: search.trim(), mode: "insensitive" } },
        { city: { contains: search.trim(), mode: "insensitive" } },
      ];
    }

    const [venues, total] = await prisma.$transaction([
      prisma.venue.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (pageNumber - 1) * pageSize,
        take: pageSize,
      }),
      prisma.venue.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      results: venues.length,
      pagination: {
        page: pageNumber,
        limit: pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
      data: { venues },
    });
  } catch (error) {
    next(error);
  }
}
