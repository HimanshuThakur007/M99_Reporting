import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import jwt from "jsonwebtoken";
import app from "../app";
import prisma from "../database/prisma";
import { env } from "../config/env";
import { AUTH_COOKIE_NAME } from "../modules/auth/utils/authCookie";

let server: http.Server;
let baseUrl = "";

const origUserFindUnique = prisma.user.findUnique.bind(prisma.user);
const origRoleFindUnique = prisma.role.findUnique.bind(prisma.role);
const origQueryRaw = prisma.$queryRaw.bind(prisma);
const origExecuteRaw = prisma.$executeRaw.bind(prisma);
const origExecuteRawUnsafe = prisma.$executeRawUnsafe.bind(prisma);

interface MockUser {
  id: number;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  branchCode: number | null;
  department: string | null;
}

let currentMockUsers: Record<number, MockUser> = {
  1: {
    id: 1,
    email: "admin@m99.local",
    name: "Admin User",
    role: "ADMIN",
    isActive: true,
    branchCode: null,
    department: null,
  },
  2: {
    id: 2,
    email: "store@m99.local",
    name: "Store User",
    role: "STORE_USER",
    isActive: true,
    branchCode: 5003,
    department: "APPAREL",
  },
  3: {
    id: 3,
    email: "inactive@m99.local",
    name: "Inactive User",
    role: "STORE_USER",
    isActive: false,
    branchCode: 5004,
    department: null,
  },
};

function signUserToken(user: MockUser): string {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: "1h" }
  );
}

before(async () => {
  // Stub Prisma calls used by auth middleware, token blacklist, and persistent rate limiter
  (prisma.user as any).findUnique = async (args: any) => {
    const id = args?.where?.id;
    if (typeof id === "number" && currentMockUsers[id]) {
      return { ...currentMockUsers[id] };
    }
    return null;
  };

  (prisma.role as any).findUnique = async (args: any) => {
    const code = String(args?.where?.code || "").toUpperCase();
    return {
      code,
      label: code,
      permissions: JSON.stringify(code === "ADMIN" ? ["*"] : ["/dashboard"]),
      badgeTone: "teal",
    };
  };

  (prisma as any).$queryRaw = async () => [];
  (prisma as any).$executeRaw = async () => 0;
  (prisma as any).$executeRawUnsafe = async () => 0;

  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") {
    throw new Error("Failed to bind test HTTP server");
  }
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  (prisma.user as any).findUnique = origUserFindUnique;
  (prisma.role as any).findUnique = origRoleFindUnique;
  (prisma as any).$queryRaw = origQueryRaw;
  (prisma as any).$executeRaw = origExecuteRaw;
  (prisma as any).$executeRawUnsafe = origExecuteRawUnsafe;

  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("Auth: /api/auth/me rejects unauthenticated and invalid tokens with 401", async () => {
  const noAuth = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(noAuth.status, 401);
  assert.equal(noAuth.headers.get("x-content-type-options"), "nosniff");
  assert.equal(noAuth.headers.get("x-frame-options"), "DENY");

  const badAuth = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: "Bearer invalid.jwt.token" },
  });
  assert.equal(badAuth.status, 401);
});

test("Auth: /api/auth/me accepts Bearer token and HttpOnly cookie", async () => {
  const token = signUserToken(currentMockUsers[2]);

  const bearerRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(bearerRes.status, 200);
  const bearerJson = (await bearerRes.json()) as any;
  assert.equal(bearerJson.success, true);
  assert.equal(bearerJson.data.user.email, "store@m99.local");
  assert.equal(bearerJson.data.user.role, "STORE_USER");

  const cookieRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}` },
  });
  assert.equal(cookieRes.status, 200);
  const cookieJson = (await cookieRes.json()) as any;
  assert.equal(cookieJson.success, true);
  assert.equal(cookieJson.data.user.id, 2);
});

test("Auth: deactivated user receives 403 on protected routes", async () => {
  const token = signUserToken(currentMockUsers[3]);
  const res = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 403);
});

test("Auth: /api/auth/login validates missing credentials with 400", async () => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "", password: "" }),
  });
  assert.equal(res.status, 400);
});

test("Permissions (RBAC): non-ADMIN users are blocked from admin-only endpoints with 403", async () => {
  const storeToken = signUserToken(currentMockUsers[2]);
  const headers = {
    Authorization: `Bearer ${storeToken}`,
    "Content-Type": "application/json",
  };

  const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email: "new@m99.local", password: "Password123!", name: "New" }),
  });
  assert.equal(registerRes.status, 403);

  const syncTriggerRes = await fetch(`${baseUrl}/api/sync/trigger/branches`, {
    method: "POST",
    headers,
  });
  assert.equal(syncTriggerRes.status, 403);

  const syncAllRes = await fetch(`${baseUrl}/api/sync/all`, {
    method: "POST",
    headers,
  });
  assert.equal(syncAllRes.status, 403);
});

test("Sync & Report endpoints require authentication and respond when authenticated", async () => {
  const unauthSync = await fetch(`${baseUrl}/api/sync/active`);
  assert.equal(unauthSync.status, 401);

  const unauthReport = await fetch(`${baseUrl}/api/reports/branch-master`);
  assert.equal(unauthReport.status, 401);

  const adminToken = signUserToken(currentMockUsers[1]);
  const authSync = await fetch(`${baseUrl}/api/sync/active`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(authSync.status, 200);
  const json = (await authSync.json()) as any;
  assert.equal(json.success, true);
  assert.ok(Array.isArray(json.activeKeys));
});

test("Retired duplicate root routes return 404", async () => {
  for (const retiredPath of ["/reports", "/stock", "/agg-sale-day", "/agg-sale-month", "/api-catalog"]) {
    const res = await fetch(`${baseUrl}${retiredPath}`);
    assert.equal(res.status, 404, `Expected ${retiredPath} to return 404`);
  }
});
