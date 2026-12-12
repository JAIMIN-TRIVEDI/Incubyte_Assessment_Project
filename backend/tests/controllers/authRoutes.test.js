import http from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/config/database.js", () => ({
  default: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("../../src/utils/jwt.js", () => ({
  signToken: vi.fn(),
  verifyToken: vi.fn(),
}));



vi.mock("../../src/config/razorpay.js", () => ({
  razorpay: {
    orders: { all: vi.fn(), fetch: vi.fn(), create: vi.fn() },
    payments: { fetch: vi.fn() },
  },
  keyId: "rzp_test_mock_key",
}));

import prisma from "../../src/config/database.js";
import { signToken, verifyToken } from "../../src/utils/jwt.js";
import bcrypt from "bcrypt";
import app from "../../src/app.js";

describe("Auth Routes HTTP Integration (/api/auth)", () => {
  let server;
  let baseUrl;

  const userId = "22222222-2222-4222-8222-222222222222";

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    vi.resetAllMocks();
    signToken.mockReturnValue("signed-jwt-token");
  });

  async function request(method, path, { body, cookie } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (cookie) {
      headers.Cookie = cookie;
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, headers: res.headers, data };
  }

  it("registers a new user and sets auth cookie", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: userId,
      name: "Alice",
      email: "alice@example.com",
      role: "CUSTOMER",
      status: "ACTIVE",
      createdAt: new Date(),
    });

    const res = await request("POST", "/api/auth/register", {
      body: { name: "Alice", email: "alice@example.com", password: "Password123!" },
    });

    expect(res.status).toBe(201);
    expect(res.data.success).toBe(true);
    expect(res.headers.get("set-cookie")).toContain("token=signed-jwt-token");
  });

  it("rejects duplicate email registration with 409", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: userId, email: "alice@example.com" });

    const res = await request("POST", "/api/auth/register", {
      body: { name: "Alice", email: "alice@example.com", password: "Password123!" },
    });

    expect(res.status).toBe(409);
  });

  it("rejects invalid registration input with 400", async () => {
    const res = await request("POST", "/api/auth/register", {
      body: { name: "", email: "not-an-email", password: "123" },
    });

    expect(res.status).toBe(400);
  });

  it("logs in an existing active user with valid password", async () => {
    const passwordHash = await bcrypt.hash("Password123!", 4);
    prisma.user.findUnique.mockResolvedValue({
      id: userId,
      name: "Alice",
      email: "alice@example.com",
      passwordHash,
      role: "CUSTOMER",
      status: "ACTIVE",
    });

    const res = await request("POST", "/api/auth/login", {
      body: { email: "alice@example.com", password: "Password123!" },
    });

    expect(res.status).toBe(200);
    expect(res.data.success).toBe(true);
    expect(res.headers.get("set-cookie")).toContain("token=signed-jwt-token");
  });

  it("rejects login with incorrect password with 401", async () => {
    const passwordHash = await bcrypt.hash("Password123!", 4);
    prisma.user.findUnique.mockResolvedValue({
      id: userId,
      email: "alice@example.com",
      passwordHash,
      role: "CUSTOMER",
      status: "ACTIVE",
    });

    const res = await request("POST", "/api/auth/login", {
      body: { email: "alice@example.com", password: "WrongPassword!" },
    });

    expect(res.status).toBe(401);
  });

  it("rejects login for nonexistent user with 401", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    const res = await request("POST", "/api/auth/login", {
      body: { email: "missing@example.com", password: "Password123!" },
    });

    expect(res.status).toBe(401);
  });

  it("returns current user on GET /api/auth/me when authenticated", async () => {
    verifyToken.mockReturnValue({ id: userId });
    prisma.user.findUnique.mockResolvedValue({
      id: userId,
      name: "Alice",
      email: "alice@example.com",
      role: "CUSTOMER",
      status: "ACTIVE",
    });

    const res = await request("GET", "/api/auth/me", {
      cookie: "token=valid-jwt-token",
    });

    expect(res.status).toBe(200);
    expect(res.data.data.user.id).toBe(userId);
  });

  it("rejects GET /api/auth/me when unauthenticated or token is invalid", async () => {
    const unauth = await request("GET", "/api/auth/me");
    expect(unauth.status).toBe(401);

    verifyToken.mockImplementation(() => {
      throw Object.assign(new Error("jwt malformed"), { name: "JsonWebTokenError" });
    });
    const invalid = await request("GET", "/api/auth/me", {
      cookie: "token=bad-token",
    });
    expect(invalid.status).toBe(401);
  });

  it("clears auth cookie on POST /api/auth/logout", async () => {
    const res = await request("POST", "/api/auth/logout");

    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toContain("token=;");
  });
});
