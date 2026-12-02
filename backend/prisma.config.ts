/// <reference types="node" />
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { defineConfig } from "prisma/config";

// Load .env from backend/.env or root/.env
const possibleEnvPaths = [
  path.resolve(__dirname, ".env"),
  path.resolve(__dirname, "../.env"),
  path.resolve(process.cwd(), "backend", ".env"),
  path.resolve(process.cwd(), ".env"),
];

for (const p of possibleEnvPaths) {
  if (fs.existsSync(p)) {
    dotenv.config({ path: p });
    break;
  }
}

function cleanEnv(val: string | undefined): string | undefined {
  if (!val) return undefined;
  let s = val.trim();
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

const rawUrl = cleanEnv(process.env["DATABASE_URL"]);
const host = cleanEnv(process.env.DB_HOST) || "127.0.0.1";
const port = cleanEnv(process.env.DB_PORT) || "1433";
const user = cleanEnv(process.env.DB_USER) || "sa";
const pass = cleanEnv(process.env.DB_PASS || process.env.DB_PASSWORD) || "";
const name = cleanEnv(process.env.DB_NAME) || "reporting_db";

const databaseUrl =
  rawUrl ||
  `sqlserver://${host}:${port};database=${name};user=${user};password=${pass};encrypt=false;trustServerCertificate=true;`;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrl,
  },
});
