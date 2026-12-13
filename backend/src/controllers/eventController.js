
import prisma from "../config/database.js";
import AppError from "../utils/AppError.js";
import { createBooking } from "./bookingController.js";
import { recordAdminAuditLog } from "../services/auditLogService.js";

function createSlug(text) {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

async function generateUniqueSlug(title) {
    const baseSlug = createSlug(title);

    if (!baseSlug) {
        throw new AppError("Title must contain letters or numbers.", 400);
    }

    let slug = baseSlug;
    let counter = 1;

    while (await prisma.event.findUnique({ where: { slug } })) {
        slug = `${baseSlug}-${counter}`;
        counter++;
    }

    return slug;
}

// ADMIN: Create an event
export async function createEvent(req, res, next) {
    try {
        const {
            title,
            description,
            categoryId,
            venueId,
            startAt,
            endAt,
            customerCancellationAllowed = true,
            cancellationCutoffHours = 24,
            refundPercentage = 100,
        } = req.body;

        // Validate required fields
        if (
            typeof title !== "string" ||
            typeof description !== "string" ||
            typeof categoryId !== "string" ||
            typeof venueId !== "string" ||
            !title.trim() ||
            !description.trim() ||
            !categoryId.trim() ||
            !venueId.trim() ||
            !startAt ||
            !endAt
        ) {
            throw new AppError(
                "Title, description, category, venue, start date and end date are required.",
                400
            );
        }

        if (title.trim().length > 200) {
            throw new AppError("Event title cannot exceed 200 characters.", 400);
        }

        // Validate dates
        const startDate = new Date(startAt);
        const endDate = new Date(endAt);

        if (
            Number.isNaN(startDate.getTime()) ||
            Number.isNaN(endDate.getTime())
        ) {
            throw new AppError("Please provide valid event dates.", 400);
        }

        if (endDate <= startDate) {
            throw new AppError("Event end time must be after its start time.", 400);
        }

        // Validate cancellation settings
        if (typeof customerCancellationAllowed !== "boolean") {
            throw new AppError(
                "customerCancellationAllowed must be true or false.",
                400
            );
        }

        if (
            !Number.isInteger(cancellationCutoffHours) ||
            cancellationCutoffHours < 0
        ) {
            throw new AppError(
                "Cancellation cutoff must be a non-negative integer.",
                400
            );
        }

        if (
            !Number.isInteger(refundPercentage) ||
            refundPercentage < 0 ||
            refundPercentage > 100
        ) {
            throw new AppError(
                "Refund percentage must be between 0 and 100.",
                400
            );
        }

        // Verify category and venue exist
        const [category, venue] = await Promise.all([
            prisma.eventCategory.findUnique({
                where: { id: categoryId },
            }),
            prisma.venue.findUnique({
                where: { id: venueId },
            }),
        ]);

        if (!category || !category.isActive) {
            throw new AppError("Selected event category does not exist or is inactive.", 404);
        }

        if (!venue) {
            throw new AppError("Selected venue does not exist.", 404);
        }

        const slug = await generateUniqueSlug(title);

        // Create event. Public requests cannot choose the status.
        const event = await prisma.event.create({
            data: {
                title: title.trim(),
                slug,
                description: description.trim(),
                categoryId,
                venueId,
                createdById: req.user.id,
                startAt: startDate,
                endAt: endDate,
                customerCancellationAllowed,
                cancellationCutoffHours,
                refundPercentage,
                status: "DRAFT",
            },
            include: {
                category: true,
                venue: true,
            },
        });

        await recordAdminAuditLog({
            adminId: req.user?.id,
            action: "EVENT_CREATED",
            entityType: "Event",
            entityId: event.id,
            details: { title: event.title, venueId: event.venueId, startAt: event.startAt },
            ipAddress: req.ip,
        });

        return res.status(201).json({
            success: true,
            message: "Event created successfully as a draft.",
            data: { event },
        });
    } catch (error) {
        if (error.code === "P2002") {
            return next(new AppError("An event with this slug already exists. Please try again.", 409));
        }

        next(error);
    }
}

// PUBLIC: List published events
export async function getEvents(req, res, next) {
    try {
        const {
            category,
            city,
            search,
            startDate,
            endDate,
            minPrice,
            maxPrice,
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

        const where = {
            status: "PUBLISHED",
        };

        if (typeof category === "string" && category.trim()) {
            where.category = {
                is: {
                    slug: category.trim(),
                    isActive: true,
                },
            };
        }

        if (typeof city === "string" && city.trim()) {
            where.venue = {
                is: {
                    city: {
                        equals: city.trim(),
                        mode: "insensitive",
                    },
                },
            };
        }

        if (startDate || endDate) {
            where.startAt = {};
            if (startDate) {
                const parsedStart = new Date(startDate);
                if (Number.isNaN(parsedStart.getTime())) {
                    throw new AppError("Invalid startDate filter.", 400);
                }
                where.startAt.gte = parsedStart;
            }
            if (endDate) {
                const parsedEnd = new Date(endDate);
                if (Number.isNaN(parsedEnd.getTime())) {
                    throw new AppError("Invalid endDate filter.", 400);
                }
                if (typeof endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())) {
                    parsedEnd.setUTCHours(23, 59, 59, 999);
                }
                where.startAt.lte = parsedEnd;
            }
            if (where.startAt.gte && where.startAt.lte && where.startAt.gte > where.startAt.lte) {
                throw new AppError("startDate cannot be after endDate.", 400);
            }
        }

        if ((minPrice !== undefined && minPrice !== "") || (maxPrice !== undefined && maxPrice !== "")) {
            const priceFilter = {};
            if (minPrice !== undefined && minPrice !== "") {
                const parsedMin = Number(minPrice);
                if (Number.isNaN(parsedMin) || parsedMin < 0) {
                    throw new AppError("Invalid minPrice filter.", 400);
                }
                priceFilter.gte = BigInt(Math.round(parsedMin * 100));
            }
            if (maxPrice !== undefined && maxPrice !== "") {
                const parsedMax = Number(maxPrice);
                if (Number.isNaN(parsedMax) || parsedMax < 0) {
                    throw new AppError("Invalid maxPrice filter.", 400);
                }
                priceFilter.lte = BigInt(Math.round(parsedMax * 100));
            }
            if (
                priceFilter.gte !== undefined &&
                priceFilter.lte !== undefined &&
                priceFilter.gte > priceFilter.lte
            ) {
                throw new AppError("minPrice cannot be greater than maxPrice.", 400);
            }
            where.ticketTypes = {
                some: {
                    isActive: true,
                    pricePaise: priceFilter,
                },
            };
        }

        if (typeof search === "string" && search.trim()) {
            where.OR = [
                {
                    title: {
                        contains: search.trim(),
                        mode: "insensitive",
                    },
                },
                {
                    description: {
                        contains: search.trim(),
                        mode: "insensitive",
                    },
                },
            ];
        }

        const [events, total] = await prisma.$transaction([
            prisma.event.findMany({
                where,
                include: {
                    category: true,
                    venue: true,
                    ticketTypes: {
                        where: { isActive: true },
                        select: {
                            id: true,
                            name: true,
                            pricePaise: true,
                            totalQuantity: true,
                            reservedQuantity: true,
                            soldQuantity: true,
                        },
                    },
                },
                orderBy: {
                    startAt: "asc",
                },
                skip: (pageNumber - 1) * pageSize,
                take: pageSize,
            }),
            prisma.event.count({ where }),
        ]);

        const serializedEvents = events.map((event) => ({
            ...event,
            ticketTypes: event.ticketTypes.map((ticket) => ({
                ...ticket,
                pricePaise: ticket.pricePaise.toString(),
            })),
        }));

        return res.status(200).json({
            success: true,
            results: serializedEvents.length,
            pagination: {
                page: pageNumber,
                limit: pageSize,
                total,
                totalPages: Math.ceil(total / pageSize),
            },
            data: {
                events: serializedEvents,
            },
        });
    } catch (error) {
        next(error);
    }
}


export async function publishEvent(req, res, next) {
    try {
        const { eventId } = req.params;

        const event = await prisma.event.findUnique({
            where: { id: eventId },
            include: {
                ticketTypes: {
                    where: { isActive: true },
                    select: {
                        id: true,
                        totalQuantity: true,
                    },
                },
            },
        });

        if (!event) {
            return next(new AppError("Event not found.", 404));
        }

        if (event.status !== "DRAFT") {
            return next(
                new AppError("Only draft events can be published.", 400)
            );
        }

        if (event.startAt <= new Date()) {
            return next(
                new AppError("Event start time must be in the future.", 400)
            );
        }

        if (event.endAt <= event.startAt) {
            return next(
                new AppError("Event end time must be after its start time.", 400)
            );
        }

        if (event.ticketTypes.length === 0) {
            return next(
                new AppError(
                    "Add at least one active ticket type before publishing.",
                    400
                )
            );
        }

        const updatedEvent = await prisma.event.update({
            where: { id: eventId },
            data: {
                status: "PUBLISHED",
            },
            include: {
                category: true,
                venue: true,
                ticketTypes: {
                    where: { isActive: true },
                    select: {
                        id: true,
                        name: true,
                        pricePaise: true,
                        totalQuantity: true,
                    },
                },
            },
        });

        await recordAdminAuditLog({
            adminId: req.user?.id,
            action: "EVENT_PUBLISHED",
            entityType: "Event",
            entityId: updatedEvent?.id || req.params.eventId,
            details: { title: updatedEvent?.title },
            ipAddress: req.ip,
        });

        return res.status(200).json({
            success: true,
            message: "Event published successfully.",
            data: {
                event: {
                    ...updatedEvent,
                    ticketTypes: updatedEvent.ticketTypes.map((ticket) => ({
                        ...ticket,
                        pricePaise: ticket.pricePaise.toString(),
                    })),
                },
            },
        });
    } catch (error) {
        next(error);
    }
}

export async function getEventById(req, res, next) {
    try {
        const { eventId } = req.params;

        const event = await prisma.event.findFirst({
            where: {
                id: eventId,
                status: "PUBLISHED",
            },
            include: {
                category: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                    },
                },
                venue: true,
                ticketTypes: {
                    where: {
                        isActive: true,
                    },
                    select: {
                        id: true,
                        name: true,
                        description: true,
                        pricePaise: true,
                        totalQuantity: true,
                        reservedQuantity: true,
                        soldQuantity: true,
                        salesStartAt: true,
                        salesEndAt: true,
                    },
                    orderBy: {
                        pricePaise: "asc",
                    },
                },
            },
        });

        if (!event) {
            return next(new AppError("Published event not found.", 404));
        }

        return res.status(200).json({
            success: true,
            data: {
                event: {
                    ...event,
                    ticketTypes: event.ticketTypes.map((ticket) => ({
                        ...ticket,
                        pricePaise: ticket.pricePaise.toString(),
                        availableQuantity:
                            ticket.totalQuantity -
                            ticket.reservedQuantity -
                            ticket.soldQuantity,
                    })),
                },
            },
        });
    } catch (error) {
        next(error);
    }
}

export async function getAdminEvents(req, res, next) {
    try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            100,
            Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
        );

        const status = req.query.status;

        const validStatuses = [
            "DRAFT",
            "PUBLISHED",
            "CANCELLED",
            "COMPLETED",
        ];

        if (status && !validStatuses.includes(status)) {
            return next(new AppError("Invalid event status filter.", 400));
        }

        const where = status ? { status } : {};

        const [events, total] = await prisma.$transaction([
            prisma.event.findMany({
                where,
                include: {
                    category: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                    venue: {
                        select: {
                            id: true,
                            name: true,
                            city: true,
                        },
                    },
                    _count: {
                        select: {
                            ticketTypes: true,
                        },
                    },
                },
                orderBy: {
                    createdAt: "desc",
                },
                skip: (page - 1) * limit,
                take: limit,
            }),

            prisma.event.count({ where }),
        ]);

        return res.status(200).json({
            success: true,
            results: events.length,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
            data: {
                events,
            },
        });
    } catch (error) {
        next(error);
    }
}

export async function updateEvent(req, res, next) {
    try {
        const { eventId } = req.params;

        const {
            title,
            description,
            categoryId,
            venueId,
            startAt,
            endAt,
            customerCancellationAllowed,
            cancellationCutoffHours,
            refundPercentage,
        } = req.body;

        const existingEvent = await prisma.event.findUnique({
            where: { id: eventId },
        });

        if (!existingEvent) {
            return next(new AppError("Event not found.", 404));
        }

        if (existingEvent.status !== "DRAFT") {
            return next(
                new AppError("Only draft events can currently be edited.", 400)
            );
        }

        const data = {};

        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                !title.trim() ||
                title.trim().length > 200
            ) {
                return next(new AppError("Invalid event title.", 400));
            }

            data.title = title.trim();
        }

        if (description !== undefined) {
            if (typeof description !== "string" || !description.trim()) {
                return next(new AppError("Invalid event description.", 400));
            }

            data.description = description.trim();
        }

        if (categoryId !== undefined) {
            if (typeof categoryId !== "string") {
                return next(new AppError("Invalid category ID.", 400));
            }

            const category = await prisma.eventCategory.findFirst({
                where: { id: categoryId, isActive: true },
            });

            if (!category) {
                return next(new AppError("Active category not found.", 404));
            }

            data.categoryId = categoryId;
        }

        if (venueId !== undefined) {
            if (typeof venueId !== "string") {
                return next(new AppError("Invalid venue ID.", 400));
            }

            const venue = await prisma.venue.findUnique({
                where: { id: venueId },
            });

            if (!venue) {
                return next(new AppError("Venue not found.", 404));
            }

            data.venueId = venueId;
        }

        const nextStartAt =
            startAt !== undefined ? new Date(startAt) : existingEvent.startAt;

        const nextEndAt =
            endAt !== undefined ? new Date(endAt) : existingEvent.endAt;

        if (
            Number.isNaN(nextStartAt.getTime()) ||
            Number.isNaN(nextEndAt.getTime()) ||
            nextEndAt <= nextStartAt
        ) {
            return next(new AppError("Invalid event schedule.", 400));
        }

        if (startAt !== undefined) data.startAt = nextStartAt;
        if (endAt !== undefined) data.endAt = nextEndAt;

        if (customerCancellationAllowed !== undefined) {
            if (typeof customerCancellationAllowed !== "boolean") {
                return next(
                    new AppError("customerCancellationAllowed must be boolean.", 400)
                );
            }

            data.customerCancellationAllowed = customerCancellationAllowed;
        }

        if (cancellationCutoffHours !== undefined) {
            if (
                !Number.isInteger(cancellationCutoffHours) ||
                cancellationCutoffHours < 0
            ) {
                return next(
                    new AppError("Invalid cancellation cutoff hours.", 400)
                );
            }

            data.cancellationCutoffHours = cancellationCutoffHours;
        }

        if (refundPercentage !== undefined) {
            if (
                !Number.isInteger(refundPercentage) ||
                refundPercentage < 0 ||
                refundPercentage > 100
            ) {
                return next(new AppError("Refund percentage must be 0–100.", 400));
            }

            data.refundPercentage = refundPercentage;
        }

        const updatedEvent = await prisma.event.update({
            where: { id: eventId },
            data,
            include: {
                category: true,
                venue: true,
            },
        });

        await recordAdminAuditLog({
            adminId: req.user?.id,
            action: "EVENT_UPDATED",
            entityType: "Event",
            entityId: updatedEvent.id,
            details: {
                title: updatedEvent.title,
                venueChanged: Boolean(req.body?.venueId),
                scheduleChanged: Boolean(req.body?.startAt || req.body?.endAt),
            },
            ipAddress: req.ip,
        });

        return res.status(200).json({
            success: true,
            message: "Event updated successfully.",
            data: { event: updatedEvent },
        });
    } catch (error) {
        next(error);
    }
}

export async function cancelEvent(req, res, next) {
  try {
    const { eventId } = req.params;

    const event = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!event) {
      return next(new AppError("Event not found.", 404));
    }

    if (event.status === "CANCELLED") {
      return next(new AppError("Event is already cancelled.", 400));
    }

    if (event.status === "COMPLETED") {
      return next(
        new AppError("Completed events cannot be cancelled.", 400)
      );
    }

    const cancelledEvent = await prisma.event.update({
      where: { id: eventId },
      data: {
        status: "CANCELLED",
      },
    });

    await recordAdminAuditLog({
        adminId: req.user?.id,
        action: "EVENT_CANCELLED",
        entityType: "Event",
        entityId: cancelledEvent.id,
        details: { title: cancelledEvent.title },
        ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Event cancelled successfully.",
      data: {
        event: cancelledEvent,
      },
    });
  } catch (error) {
    next(error);
  }
}


const EVENT_UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function deleteEvent(req, res, next) {
    try {
        const { eventId } = req.params;

        if (!eventId || !EVENT_UUID_REGEX.test(eventId)) {
            throw new AppError("Invalid event ID.", 400);
        }

        const event = await prisma.event.findUnique({
            where: { id: eventId },
            select: {
                id: true,
                _count: {
                    select: {
                        bookingItems: true,
                    },
                },
            },
        });

        if (!event) {
            throw new AppError("Event not found.", 404);
        }

        if (event._count.bookingItems > 0) {
            throw new AppError(
                "Cannot delete an event with existing bookings. Cancel the event instead.",
                409
            );
        }

        await prisma.$transaction(async (tx) => {
            await tx.ticketType.deleteMany({
                where: { eventId },
            });

            await tx.event.delete({
                where: { id: eventId },
            });
        });

        await recordAdminAuditLog({
            adminId: req.user?.id,
            action: "EVENT_DELETED",
            entityType: "Event",
            entityId: eventId,
            details: { deleted: true },
            ipAddress: req.ip,
        });

        return res.status(200).json({
            success: true,
            message: "Event deleted successfully.",
        });
    } catch (error) {
        next(error);
    }
}


export async function bookEventByTickets(req, res, next) {
    try {
        const { eventId } = req.params;
        const { tickets } = req.body || {};

        if (!Number.isInteger(tickets) || tickets < 1) {
            throw new AppError("tickets must be an integer of at least 1.", 400);
        }

        const ticketTypes = await prisma.ticketType.findMany({
            where: { eventId, isActive: true },
            select: { id: true },
        });

        if (ticketTypes.length === 0) {
            throw new AppError("No active ticket types found for this event.", 404);
        }

        if (ticketTypes.length > 1) {
            throw new AppError(
                "Multiple ticket types exist for this event; specify ticketTypeId via POST /api/bookings.",
                400
            );
        }

        req.body = { items: [{ ticketTypeId: ticketTypes[0].id, quantity: tickets }] };
        return createBooking(req, res, next);
    } catch (error) {
        next(error);
    }
}

export async function addSeatsToEvent(req, res, next) {
    try {
        const { eventId } = req.params;
        const { seats } = req.body || {};

        if (!Number.isInteger(seats) || seats < 1) {
            throw new AppError("seats must be an integer of at least 1.", 400);
        }

        const ticketTypes = await prisma.ticketType.findMany({
            where: { eventId, isActive: true },
            select: { id: true, totalQuantity: true },
        });

        if (ticketTypes.length === 0) {
            throw new AppError("No active ticket types found for this event.", 404);
        }

        if (ticketTypes.length > 1) {
            throw new AppError(
                "Multiple ticket types exist; update a specific ticket type instead.",
                400
            );
        }

        const updated = await prisma.ticketType.update({
            where: { id: ticketTypes[0].id },
            data: { totalQuantity: { increment: seats } },
            select: { id: true, name: true, totalQuantity: true, reservedQuantity: true, soldQuantity: true },
        });

        await recordAdminAuditLog({
            adminId: req.user?.id,
            action: "TICKET_CAPACITY_INCREASED",
            entityType: "TicketType",
            entityId: updated?.id || null,
            details: { eventId, addedSeats: seats, totalQuantity: updated?.totalQuantity },
            ipAddress: req.ip,
        });

        return res.status(200).json({
            success: true,
            message: "Seats added successfully.",
            data: { ticketType: updated },
        });
    } catch (error) {
        next(error);
    }
}
