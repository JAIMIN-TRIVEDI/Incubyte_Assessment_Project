
import bcrypt from "bcrypt";
import prisma from "../config/database.js";
import AppError from "../utils/AppError.js";
import { signToken } from "../utils/jwt.js";
import { cookieOptions } from "../utils/cookieOptions.js";

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    // 1. Validate required fields
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      throw new AppError(
        "Name, email and password are required.",
        400
      );
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    // 2. Validate name
    if (!cleanName || cleanName.length > 120) {
      throw new AppError(
        "Name must contain between 1 and 120 characters.",
        400
      );
    }

    // 3. Validate email
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      cleanEmail.length > 255 ||
      !emailPattern.test(cleanEmail)
    ) {
      throw new AppError("Please provide a valid email.", 400);
    }

    // 4. Validate password
    if (password.length < 8 || password.length > 72) {
      throw new AppError(
        "Password must contain between 8 and 72 characters.",
        400
      );
    }

    // 5. Check whether the email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      throw new AppError(
        "An account with this email already exists.",
        409
      );
    }

    // 6. Hash the password
    const passwordHash = await bcrypt.hash(password, 12);

    // 7. Create customer account
    // Never accept the role from req.body.
    const user = await prisma.user.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        passwordHash,
        role: "CUSTOMER",
        status: "ACTIVE",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });

    // 8. Generate JWT
    const token = signToken(user.id);

    // 9. Set HTTP-only authentication cookie
    res.cookie("token", token, cookieOptions);

    // 10. Send safe response
    return res.status(201).json({
      success: true,
      message: "Account registered successfully.",
      data: { user },
    });
  } catch (error) {
    // Handle duplicate-email race conditions
    if (error.code === "P2002") {
      return next(
        new AppError(
          "An account with this email already exists.",
          409
        )
      );
    }

    next(error);
  }
}


export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    // Validate input
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      throw new AppError("Email and password are required.", 400);
    }

    const cleanEmail = email.trim().toLowerCase();

    // Find account
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    // Use the same message for unknown emails and wrong passwords
    if (!user || !user.passwordHash) {
      throw new AppError("Invalid email or password.", 401);
    }

    // Verify password
    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      throw new AppError("Invalid email or password.", 401);
    }

    // Reject inactive accounts
    if (user.status !== "ACTIVE") {
      throw new AppError("Your account is not active.", 403);
    }

    // Generate token
    const token = signToken(user.id);

    // Set authentication cookie
    res.cookie("token", token, cookieOptions);

    // Return only safe user fields
    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export function logout(req, res) {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });

  return res.status(200).json({
    success: true,
    message: "Logout successful.",
  });
}


export async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}