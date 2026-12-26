import { createApp } from "./app.ts";
import { env } from "./config/env.ts";
import { checkDatabase, pool } from "./db/pool.ts";
import { analyzePdf } from "./modules/analysis/analyze.ts";
import { saveAnalysis } from "./modules/analysis/analysis.repository.ts";

const app = createApp({ checkDatabase, analyzePdf, saveAnalysis });
const server = app.listen(env.port, "127.0.0.1", () => {
  console.info(`CV Reflow API listening on http://127.0.0.1:${env.port}`);
});

function shutdown() {
  server.close(() => pool.end());
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
