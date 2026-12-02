import * as ftp from "basic-ftp";
import { env } from "../config/env";

async function testConnection() {
  const host = env.FTP_HOST;
  const user = env.FTP_USER;
  const password = env.FTP_PASS;

  console.log(`Testing FTP connection to ${host} as ${user}...`);

  const client = new ftp.Client(10000); // 10s timeout
  client.ftp.verbose = true;

  try {
    await client.access({
      host,
      user,
      password,
      secure: false,
    });
    console.log("✅ SUCCESS: Successfully connected to FTP server!");

    console.log("Listing files in root directory:");
    const files = await client.list();
    if (files.length === 0) {
      console.log("No files found.");
    } else {
      console.log(
        files.map((f) => ` - ${f.name} (${f.size} bytes)`).join("\n"),
      );
    }
  } catch (error: any) {
    console.error("❌ FAILED: Connection test failed!");
    console.error(error);
  } finally {
    client.close();
  }
}

testConnection();
