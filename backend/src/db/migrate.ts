import { pool } from "./pool.ts";

try {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cv_analyses (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      created_at timestamptz NOT NULL DEFAULT now(),
      pdf_bytes integer NOT NULL CHECK (pdf_bytes BETWEEN 1 AND 5000000),
      result jsonb NOT NULL
    );
    ALTER TABLE cv_analyses
      DROP CONSTRAINT IF EXISTS cv_analyses_result_check,
      ADD CONSTRAINT cv_analyses_result_check CHECK ((
        jsonb_typeof(result->'cv') = 'object'
        AND jsonb_typeof(result->'pending') = 'array'
        AND jsonb_typeof(result->'pages') = 'number'
        AND (result->>'pages')::int > 0
      ) IS TRUE)
  `);
  console.info("CV analysis table ready.");
} finally {
  await pool.end();
}
