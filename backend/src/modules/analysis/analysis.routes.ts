import { raw, Router, type ErrorRequestHandler } from "express";
import { AnalysisError, type AnalysisStage, type analyzePdf } from "./analyze.ts";
import type { Analysis } from "./format.ts";

export type AnalysisDependencies = {
  checkDatabase: () => Promise<void>;
  analyzePdf: typeof analyzePdf;
  saveAnalysis: (analysis: Analysis, bytes: number) => Promise<string>;
};

const pdfBody = raw({ type: "application/pdf", limit: 5_000_000, inflate: false });

function eventLine(event: object) {
  return `${JSON.stringify(event)}\n`;
}

export function createAnalysisRouter({ checkDatabase, analyzePdf, saveAnalysis }: AnalysisDependencies) {
  const router = Router();
  let active = 0;

  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.post("/", pdfBody, async (req, res) => {
    if (!req.is("application/pdf")) {
      res.status(415).json({ error: "pdf_required" });
      return;
    }
    const pdf = req.body;
    if (!Buffer.isBuffer(pdf) || !pdf.subarray(0, 1024).includes("%PDF-")) {
      res.status(422).json({ error: "invalid_pdf" });
      return;
    }
    if (active >= 2) {
      res.status(429).json({ error: "busy" });
      return;
    }

    const client = new AbortController();
    res.once("close", () => client.abort());
    const signal = AbortSignal.any([client.signal, AbortSignal.timeout(375_000)]);
    const stream = req.get("Accept") === "application/x-ndjson";
    const report = (stage: AnalysisStage) => {
      if (!stream || signal.aborted || res.destroyed) return;
      res.write(eventLine({ type: "stage", stage }));
    };
    let fallback = "database_unavailable";
    let heartbeat: NodeJS.Timeout | undefined;
    active++;
    try {
      await checkDatabase();
      signal.throwIfAborted();
      if (stream) {
        res.set({
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-store, no-transform",
          "X-Accel-Buffering": "no",
        });
        report("extract");
        heartbeat = setInterval(() => res.write("\n"), 20_000);
        res.once("close", () => clearInterval(heartbeat));
      }
      fallback = "analysis_unavailable";
      const result = await analyzePdf(pdf, signal, report);
      signal.throwIfAborted();
      fallback = "database_unavailable";
      report("save");
      const id = await saveAnalysis(result, pdf.length);
      if (res.destroyed) return;
      const data = { id, ...result };
      if (stream) res.end(eventLine({ type: "result", data }));
      else res.status(201).json(data);
    } catch (error) {
      if (res.destroyed) return;
      const failure = signal.aborted
        ? new AnalysisError(504, "timeout")
        : error instanceof AnalysisError
          ? error
          : new AnalysisError(503, fallback);
      if (res.headersSent) res.end(eventLine({ type: "error", error: failure.message }));
      else res.status(failure.status).json({ error: failure.message });
    } finally {
      clearInterval(heartbeat);
      active--;
    }
  });

  const bodyError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err.status === 413) res.status(413).json({ error: "too_large" });
    else res.status(400).json({ error: "invalid_pdf" });
  };
  router.use(bodyError);
  return router;
}
