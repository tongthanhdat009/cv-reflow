import express from "express";
import { createAnalysisRouter, type AnalysisDependencies } from "./modules/analysis/analysis.routes.ts";
import { createHealthRouter, type HealthDependencies } from "./modules/health/health.routes.ts";

export function createApp(dependencies: HealthDependencies | AnalysisDependencies) {
  const app = express();
  app.use("/api/health", createHealthRouter(dependencies));
  if ("analyzePdf" in dependencies) app.use("/api/analyses", createAnalysisRouter(dependencies));
  return app;
}
