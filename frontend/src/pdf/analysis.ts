import { z } from "zod";
import { cvSchema, draftSchema, hasData, layoutOf, newDraft, rowsOf } from "../cv/model.ts";
import type { Line } from "../cv/parse.ts";
import { restoreLinks, type SourceLinks } from "./links.ts";

const responseSchema = z.object({
  id: z.uuid(),
  pages: z.number().int().positive(),
  cv: cvSchema.refine((cv) =>
    layoutOf(cv).some(({ id, hidden }) => !hidden && rowsOf(cv, id).some(hasData)),
  ),
  pending: draftSchema.shape.pending.refine(
    (items) =>
      items.every((item) => item.id.trim() && !item.decision) &&
      new Set(items.map((item) => item.id)).size === items.length,
  ),
});

const messages = {
  invalid_pdf: "We couldn’t read this PDF.",
  pdf_required: "Choose a PDF file.",
  no_text: "No selectable text.",
  job_description: "This looks like a job posting.",
  not_cv: "We couldn’t identify a CV.",
  too_large: "This file exceeds 5 MB.",
  too_much_text: "This PDF is too long.",
  busy: "CV analysis is busy right now.",
  timeout: "Analysis took too long.",
  invalid_analysis: "We couldn’t read your CV details.",
  database_unavailable: "We couldn’t save the analysis.",
  analysis_unavailable: "CV analysis is unavailable.",
};

export class AnalysisFailure extends Error {
  readonly retryable: boolean;
  readonly code: keyof typeof messages;

  constructor(code: keyof typeof messages) {
    super(messages[code]);
    this.code = code;
    this.retryable = ["busy", "timeout", "database_unavailable", "analysis_unavailable"].includes(code);
  }
}

export const analysisStages = ["upload", "extract", "connect", "analyze", "save"] as const;
export type AnalysisStage = (typeof analysisStages)[number];
type Report = (stage: AnalysisStage) => void;

const streamEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("stage"), stage: z.enum(analysisStages) }),
  z.object({ type: z.literal("result"), data: z.unknown() }),
  z.object({ type: z.literal("error"), error: z.string() }),
]);

async function readEvents(body: ReadableStream<Uint8Array>, signal: AbortSignal, report?: Report) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) throw new AnalysisFailure("analysis_unavailable");
      const lines = (buffer + decoder.decode(value, { stream: true })).split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        signal.throwIfAborted();
        if (!line.trim()) continue;
        const event = streamEvent.parse(JSON.parse(line));
        if (event.type === "result") return event.data;
        if (event.type === "error") return event;
        report?.(event.stage);
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

function normalizeLine(text: string) {
  return text.replace(/\s+\|\s+|\s+/g, " ").trim();
}

export async function requestAnalysis(
  file: File,
  pages: Line[][],
  signal: AbortSignal,
  report?: Report,
  links?: SourceLinks,
) {
  const timeout = AbortSignal.timeout(210_000);
  const requestSignal = AbortSignal.any([signal, timeout]);
  let response: Response;
  let result: unknown;
  try {
    response = await fetch("/api/analyses", {
      method: "POST",
      headers: { "Content-Type": "application/pdf", Accept: "application/x-ndjson" },
      body: file,
      signal: requestSignal,
    });
    const contentType = response.headers.get("content-type");
    if (!response.ok && !contentType?.startsWith("application/json"))
      throw new AnalysisFailure("analysis_unavailable");
    result =
      response.body && contentType?.startsWith("application/x-ndjson")
        ? await readEvents(response.body, requestSignal, report)
        : await response.json();
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof AnalysisFailure) throw error;
    if (error instanceof SyntaxError || error instanceof z.ZodError)
      throw new AnalysisFailure("invalid_analysis");
    throw new AnalysisFailure(timeout.aborted ? "timeout" : "analysis_unavailable");
  }
  signal.throwIfAborted();
  if (!response.ok || (result && typeof result === "object" && "error" in result)) {
    const code = z
      .object({ error: z.enum(Object.keys(messages) as (keyof typeof messages)[]) })
      .safeParse(result);
    throw new AnalysisFailure(code.success ? code.data.error : "analysis_unavailable");
  }
  const parsed = responseSchema.safeParse(result);
  if (!parsed.success || parsed.data.pages !== pages.length)
    throw new AnalysisFailure("invalid_analysis");
  const { cv, pending, id } = parsed.data;
  for (const { source } of cv.Experience) {
    if (!source) continue;
    const lines = pages[source.page - 1];
    if (!lines) throw new AnalysisFailure("invalid_analysis");
    const target = normalizeLine(source.text);
    const matches = (line: Line) =>
      normalizeLine(line.text) === target || ` | ${line.text} | `.includes(` | ${source.text} | `);
    const index = lines.findIndex(matches);
    const line = lines[index];
    if (
      !line ||
      index !== lines.findLastIndex(matches) ||
      line.text.indexOf(source.text) !== line.text.lastIndexOf(source.text)
    ) {
      source.lineIndex = null;
      continue;
    }
    if (normalizeLine(line.text) === target) source.text = line.text;
    source.lineIndex = index;
  }
  if (pending.some((item) => item.page > pages.length)) throw new AnalysisFailure("invalid_analysis");
  if (links) restoreLinks(cv, pages, links);
  return { ...newDraft(file.name, file, pages.length, cv, pending), id };
}
