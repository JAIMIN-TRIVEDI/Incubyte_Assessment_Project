import prisma from "../config/database.js";

export async function getCategories(req, res, next) {
  try {
    const categories = await prisma.eventCategory.findMany({
      where: {
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    return res.status(200).json({
      success: true,
      results: categories.length,
      data: {
        categories,
      },
    });
  } catch (error) {
    next(error);
  }
}