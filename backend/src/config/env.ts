import dotenv from "dotenv";
import path from "path";
import fs from "fs";

// Locate .env file dynamically across standard working directories
const possibleEnvPaths = [
  path.resolve(__dirname, "../../.env"), // backend/.env when running from src or dist
  path.resolve(process.cwd(), "backend", ".env"), // backend/.env when running from project root
  path.resolve(process.cwd(), ".env"), // .env when running directly in backend or root
];

let loadedEnvPath: string | null = null;
for (const p of possibleEnvPaths) {
  if (fs.existsSync(p)) {
    dotenv.config({ path: p });
    loadedEnvPath = p;
    break;
  }
}

// Fallback to default dotenv config if no explicit path was found
if (!loadedEnvPath) {
  dotenv.config();
}

function cleanEnvString(val: string | undefined): string | undefined {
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

const rawDbHost = cleanEnvString(process.env.DB_HOST) || "127.0.0.1";
const rawDbPort = Number(process.env.DB_PORT) || 1433;
const rawDbUser = cleanEnvString(process.env.DB_USER) || "sa";
const rawDbPass =
  cleanEnvString(process.env.DB_PASS || process.env.DB_PASSWORD) || "";
const rawDbName = cleanEnvString(process.env.DB_NAME) || "reporting_db";

function resolveDatabaseUrl(): string {
  const explicitUrl = cleanEnvString(process.env.DATABASE_URL);
  if (explicitUrl && explicitUrl.length > 0) {
    let url = explicitUrl;
    if (!url.toLowerCase().includes("sockettimeout")) {
      url += (url.endsWith(";") ? "" : ";") + "socketTimeout=300000;connectionTimeout=60000;";
    }
    return url;
  }
  return `sqlserver://${rawDbHost}:${rawDbPort};database=${rawDbName};user=${rawDbUser};password=${rawDbPass};encrypt=false;trustServerCertificate=true;socketTimeout=300000;connectionTimeout=60000;`;
}
const resolvedDatabaseUrl = resolveDatabaseUrl();

const nodeEnv = cleanEnvString(process.env.NODE_ENV) || "development";
const jwtSecret = cleanEnvString(process.env.JWT_SECRET);
if (!jwtSecret) {
  throw new Error("JWT_SECRET environment variable is required.");
}

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: nodeEnv,
  CORS_ORIGINS: (
    cleanEnvString(process.env.CORS_ORIGINS) ||
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  DB_HOST: rawDbHost,
  DB_PORT: rawDbPort,
  DB_USER: rawDbUser,
  DB_PASSWORD: rawDbPass,
  DB_NAME: rawDbName,
  DATABASE_URL: resolvedDatabaseUrl,
  JWT_SECRET: jwtSecret,
  FTP_HOST: cleanEnvString(process.env.FTP_HOST) ?? "",
  FTP_USER: cleanEnvString(process.env.FTP_USER) ?? "",
  FTP_PASS: cleanEnvString(process.env.FTP_PASS) ?? "",
  BRANCH_SYNC_API_URL:
    cleanEnvString(process.env.BRANCH_SYNC_API_URL) ||
    "https://www.market99.tech/api/branchmaster",
  ITEM_SYNC_API_URL:
    cleanEnvString(process.env.ITEM_SYNC_API_URL) ||
    "https://market99.tech/api/item_master",
  SCHEME_SYNC_API_URL:
    cleanEnvString(process.env.SCHEME_SYNC_API_URL) ||
    "https://market99.tech/api/reg_offer",
  LOADED_ENV_PATH: loadedEnvPath,

  // External Remote MSSQL Server Configuration
  MSSQL_HOST: cleanEnvString(process.env.MSSQL_HOST) || "",
  MSSQL_PORT: Number(process.env.MSSQL_PORT) || 1433,
  MSSQL_USERNAME: cleanEnvString(process.env.MSSQL_USERNAME) || "",
  MSSQL_PASSWORD: cleanEnvString(process.env.MSSQL_PASSWORD) || "",
  MSSQL_DATABASE: cleanEnvString(process.env.MSSQL_DATABASE) || "cpdb",
  MSSQL_DATABASE2: cleanEnvString(process.env.MSSQL_DATABASE2) || "LOGICDBS99",
  MSSQL_ENCRYPT:
    cleanEnvString(process.env.MSSQL_ENCRYPT)?.toLowerCase() === "yes" ||
    cleanEnvString(process.env.MSSQL_ENCRYPT)?.toLowerCase() === "true",
  MSSQL_TRUST_CERT:
    cleanEnvString(process.env.MSSQL_TRUST_CERT)?.toLowerCase() !== "false",
  MSSQL_POOL_MIN: Number(process.env.MSSQL_POOL_MIN) || 0,
  MSSQL_POOL_MAX: Number(process.env.MSSQL_POOL_MAX) || 10,
  MSSQL_TIMEOUT: Number(process.env.MSSQL_TIMEOUT) || 60000,
  MSSQL_CONNECT_TIMEOUT: Number(process.env.MSSQL_CONNECT_TIMEOUT) || 30000,
};
