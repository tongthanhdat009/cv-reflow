import { useEffect, useState } from "react";
import type { Draft } from "../cv/model";
import type { PdfRegion } from "./write";

type Output = Pick<Draft, "cv" | "template"> & { retry: number } & (
    | { file: Blob; pages: number; regions: PdfRegion[] }
    | { error: true; glyphMessage?: string }
  );
type Reader = "Text" | "PDF";

export function usePreview(
  draft: Draft,
  mode: Draft["step"],
  invalid: boolean,
  source?: { page: number },
  onDemand = false,
) {
  const [original, setOriginal] = useState(mode === "Review");
  const [reader, setReader] = useState<Reader | null>(null);
  const [page, setPage] = useState(source?.page ?? 1);
  useEffect(() => {
    if (mode === "Review") setPage(source?.page ?? 1);
  }, [source, mode]);
  const [retry, setRetry] = useState(0);
  const [built, setBuilt] = useState<Output>();
  const { cv, template } = draft;
  const matching = !invalid && built?.template === template && built.retry === retry ? built : undefined;
  const output = matching?.cv === cv ? matching : undefined;
  const generate = mode !== "Review" && (!onDemand || !!reader);
  const delay = mode === "Edit" && matching ? 300 : 0;
  useEffect(() => {
    if (invalid || !generate || output) return;
    let active = true;
    const timer = setTimeout(async () => {
      let writer: typeof import("./write") | undefined;
      try {
        writer = await import("./write");
        if (!active) return;
        const pdf = await writer.buildPdf(cv, false, template);
        if (active) setBuilt({ cv, template, retry, ...pdf });
      } catch (error) {
        if (!active) return;
        const glyphMessage =
          writer && error instanceof writer.UnsupportedGlyphError ? error.message : undefined;
        setBuilt({ cv, template, retry, error: true, glyphMessage });
      }
    }, delay);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cv, template, invalid, generate, output, delay, retry]);

  const ready = output && "file" in output ? output : undefined;
  const failure = output && "error" in output ? output : undefined;
  const displayed = mode === "Edit" && matching && "file" in matching ? matching : ready;
  const pages = original ? draft.pages : (displayed?.pages ?? 1);
  function open(readerMode: Reader, sourcePage?: number) {
    if (sourcePage) {
      setOriginal(true);
      setPage(sourcePage);
    }
    setReader(readerMode);
  }
  return {
    original,
    setOriginal,
    reader,
    setReader,
    open,
    invalid,
    ready,
    displayed,
    failed: !!failure,
    glyphMessage: failure?.glyphMessage,
    retry: () => {
      setBuilt(undefined);
      setRetry((n) => n + 1);
    },
    file: original ? draft.file : displayed?.file,
    pages,
    page: Math.min(page, pages),
    setPage,
  };
}
export type Preview = ReturnType<typeof usePreview>;
