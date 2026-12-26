import { Router } from "express";

export type HealthDependencies = {
  checkDatabase: () => Promise<void>;
};

export function createHealthRouter({ checkDatabase }: HealthDependencies) {
  const router = Router();

  router.get("/", async (_request, response) => {
    response.set("Cache-Control", "no-store");
    try {
      await checkDatabase();
    } catch {
      response.status(503).json({ status: "database_unavailable" });
      return;
    }
    response.json({ status: "ok" });
  });

  return router;
}
