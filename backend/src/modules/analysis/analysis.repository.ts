import { pool } from "../../db/pool.ts";
import type { Analysis } from "./format.ts";

export async function saveAnalysis(result: Analysis, bytes: number) {
  const saved = await pool.query<{ id: string }>(
    "INSERT INTO cv_analyses (result, pdf_bytes) VALUES ($1, $2) RETURNING id",
    [result, bytes],
  );
  const id = saved.rows[0]?.id;
  if (!id) throw new Error("Missing analysis ID");
  return id;
}
