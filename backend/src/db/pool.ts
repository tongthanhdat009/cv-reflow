import { Pool } from "pg";
import { env } from "../config/env.ts";

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 5,
  connectionTimeoutMillis: 5000,
  query_timeout: 5000,
});

pool.on("error", () => {
  console.error("An idle PostgreSQL connection was lost.");
});

export async function checkDatabase() {
  await pool.query("SELECT 1");
}
