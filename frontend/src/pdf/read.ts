import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { Line } from "../cv/parse.ts";
import { AnalysisFailure, type AnalysisStage, requestAnalysis } from "./analysis.ts";
import { pageLines } from "./lines.ts";
import { collectLinks, type SourceLinks } from "./links.ts";

export { pageLines };

GlobalWorkerOptions.workerSrc = workerUrl;

export function openPdf(data: ArrayBuffer) {
  return getDocument({ data, useWasm: false, verbosity: 0 });
}

export async function readPdf(file: File, signal: AbortSignal, report: (stage: AnalysisStage) => void) {
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  if (!new TextDecoder().decode(data.slice(0, 1024)).includes("%PDF-"))
    throw new Error("Choose a PDF file.");
  const pages: Line[][] = [];
  const links: SourceLinks = new Map();
  const task = openPdf(data);
  const abort = () => void task.destroy();
  signal.addEventListener("abort", abort, { once: true });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 50) throw new AnalysisFailure("too_much_text");
    for (let page = 1; page <= pdf.numPages; page++) {
      signal.throwIfAborted();
      const source = await pdf.getPage(page);
      const lines = await pageLines(source);
      pages.push(lines);
      await collectLinks(source, lines, links);
      source.cleanup();
    }
    if (!pages.some((lines) => lines.length)) throw new Error("No selectable text.");
  } finally {
    signal.removeEventListener("abort", abort);
    await task.destroy();
  }
  signal.throwIfAborted();
  return requestAnalysis(file, pages, signal, report, links);
}
