import prisma from "../config/database.js";
import AppError from "../utils/AppError.js";
import { verifyToken } from "../utils/jwt.js";

async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.token;

    if (!token) {
      throw new AppError("Please log in to access this resource.", 401);
    }

    const decoded = verifyToken(token);

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
      },
    });

    if (!user || user.status !== "ACTIVE") {
      throw new AppError("Your account is not active or no longer exists.", 401);
    }

    // Make authenticated user available to the next handler
    req.user = user;

    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return next(new AppError("Invalid or expired authentication token.", 401));
    }

    next(error);
  }
}

export default authenticate;