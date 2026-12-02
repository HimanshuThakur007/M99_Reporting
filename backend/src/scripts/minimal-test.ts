import sql from "mssql";
import { env } from "../config/env";

const config: sql.config = {
  server: env.MSSQL_HOST,
  port: env.MSSQL_PORT,
  database: env.MSSQL_DATABASE,
  user: env.MSSQL_USERNAME,
  password: env.MSSQL_PASSWORD,
  connectionTimeout: 10000,
  requestTimeout: 10000,
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

async function testConnection() {
  console.log(`Connecting to ${config.server}:${config.port}/${config.database} as ${config.user}...`);
  try {
    const pool = await sql.connect(config);
    const result = await pool.request().query(`
      SELECT @@SERVERNAME AS serverName,
             DB_NAME() AS databaseName
    `);

    console.log("✅ SUCCESS! Connected to SQL Server:");
    console.log(result.recordset);
    await pool.close();
  } catch (error) {
    console.error("❌ SQL connection failed:", error);
  }
}

testConnection();
