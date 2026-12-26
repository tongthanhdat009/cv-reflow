import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, FileText, Maximize2, Minus, Plus } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { type Row, sourceLineIndex } from "../cv/model";
import { type Line, readingLines } from "../cv/parse";
import { panel, wait } from "../layout";
import { Button, Modal, Switch } from "../ui";
import type { Preview } from "./usePreview";

type ViewProps = {
  preview: Preview;
  mode: "Review" | "Edit" | "Export";
  source?: Row["source"];
  hideMobile?: boolean;
};
type Size = { width: number; height: number };

export function usePdf(file?: Blob) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; file: Blob; pdf?: PDFDocumentProxy }>();
  useEffect(() => {
    setResult(undefined);
    if (!file) return;
    let active = true;
    let destroy: (() => void) | undefined;
    async function load(blob: Blob) {
      try {
        const [{ openPdf }, data] = await Promise.all([import("./read"), blob.arrayBuffer()]);
        if (!active) return;
        const task = openPdf(data);
        destroy = () => void task.destroy();
        const pdf = await task.promise;
        if (active) setResult({ attempt, file: blob, pdf });
      } catch {
        if (active) setResult({ attempt, file: blob });
      }
    }
    void load(file);
    return () => {
      active = false;
      destroy?.();
    };
  }, [file, attempt]);
  const current = result?.file === file && result?.attempt === attempt ? result : undefined;
  return {
    pdf: current?.pdf,
    error: !!current && !current.pdf,
    attempt,
    reload: () => setAttempt((t) => t + 1),
  };
}

function Paper({
  pdf,
  updating,
  page,
  source,
  zoom,
  expanded,
  text,
  retry,
  scaleRef,
}: {
  pdf?: PDFDocumentProxy;
  updating: boolean;
  page: number;
  source?: Row["source"];
  zoom: string;
  expanded: boolean;
  text: boolean;
  retry: () => void;
  scaleRef: { current: { scale: number; fitPage: number } };
}) {
  const stage = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState<{ pdf: PDFDocumentProxy; lines: Line[] }>();
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [issue, setIssue] = useState(false);
  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const obs = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    obs.observe(node);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    let active = true;
    let cancel: (() => void) | undefined;
    async function render() {
      if (!pdf) return;
      try {
        const [{ pageLines }, pdfPage] = await Promise.all([import("./read"), pdf.getPage(page)]);
        if (!active) return;
        const content = await pageLines(pdfPage);
        if (!active) return;
        if (text) {
          setRendered({ pdf, lines: readingLines(content) });
          return;
        }
        if (!size.width || !sheet.current) return;
        const natural = pdfPage.getViewport({ scale: 1 });
        const fitWidth = expanded ? size.width : Math.min(size.width, 760);
        const fitPage = Math.min(fitWidth, (size.height * natural.width) / natural.height);
        const width =
          zoom === "Fit width"
            ? fitWidth
            : zoom === "Fit page"
              ? fitPage
              : (natural.width * Number.parseInt(zoom, 10)) / 100;
        if (width <= 0) return;
        const scale = width / natural.width;
        const factor = Math.min(
          2.5,
          Math.max(1, 4096 / Math.max(natural.width * scale, natural.height * scale)),
        );
        const viewport = pdfPage.getViewport({ scale: scale * factor });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.className = "h-auto w-(--paper-width)";
        canvas.style.setProperty("--paper-width", `${width}px`);
        const task = pdfPage.render({ canvas, viewport });
        cancel = () => task.cancel();
        await task.promise;
        if (!active || !sheet.current) return;
        let highlightY = 0;
        if (source?.page === page && source.match) {
          const found = content[sourceLineIndex(content, source)];
          const ctx = canvas.getContext("2d");
          if (found && ctx && source.text.includes(source.match)) {
            const start = found.text.indexOf(source.text) + source.text.indexOf(source.match);
            const end = start + source.match.length;
            const pixels = scale * factor;
            ctx.font = `${found.height}px 'Inter Variable', Arial`;
            ctx.globalCompositeOperation = "multiply";
            ctx.fillStyle = "#ffe493";
            // Use the PDF run bounds so that another column on the same baseline cannot shift a date.
            for (const run of found.runs ?? []) {
              if (run.start >= end || run.start + run.text.length <= start) continue;
              const fullWidth = ctx.measureText(run.text).width;
              if (!fullWidth || run.width <= 0) continue;
              const offset = (i: number) =>
                (ctx.measureText(run.text.slice(0, Math.max(0, i - run.start))).width / fullWidth) *
                run.width;
              const x = offset(start);
              const width = offset(end) - x;
              ctx.fillRect(
                (run.x + x - 1) * pixels,
                (found.y - found.height) * pixels,
                (width + 2) * pixels,
                found.height * 1.32 * pixels,
              );
              canvas.dataset.highlighted = "true";
              highlightY = found.y * scale;
            }
          }
        }
        scaleRef.current = { scale, fitPage: fitPage / natural.width };
        sheet.current.replaceChildren(canvas);
        setRendered({ pdf, lines: content });
        if (stage.current && highlightY) {
          const { scrollTop, clientHeight } = stage.current;
          if (highlightY < scrollTop + 24 || highlightY > scrollTop + clientHeight - 36)
            stage.current.scrollTop = highlightY - clientHeight / 2;
        }
      } catch {
        if (active) setIssue(true);
      }
    }
    void render();
    return () => {
      active = false;
      cancel?.();
    };
  }, [pdf, page, size, zoom, text, expanded, source, scaleRef]);
  if (issue)
    return (
      <div className={wait}>
        Preview unavailable.
        <Button onClick={retry}>Retry</Button>
      </div>
    );
  const lines = rendered?.lines;
  if (text)
    return (
      <article
        className={`flex-1 overflow-auto -outline-offset-3! border-t border-[#d6ddd7] p-5 whitespace-pre-wrap [&>div]:mb-1.5 ${page === 1 ? "[&>div:first-child]:mb-3 [&>div:first-child]:text-2xl [&>div:first-child]:font-[550]" : ""}`}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: allow keyboard scrolling across browsers.
        tabIndex={0}
        aria-label="PDF text"
      >
        {!lines
          ? "Reading page…"
          : lines.length
            ? lines.map((line) => (
                <div
                  className={
                    /^[A-Z ]{4,}$/.test(line.text) ? "mt-5 font-semibold text-[#095943]" : undefined
                  }
                  key={`${line.page}-${line.y}-${line.x}-${line.text}`}
                >
                  {line.text.replaceAll(" | ", "   ")}
                </div>
              ))
            : "No text on this page"}
      </article>
    );
  const busy = updating || !rendered || rendered.pdf !== pdf;
  return (
    <div className="relative flex min-h-[180px] flex-1 @max-[21rem]/screen:min-h-[255px]">
      <section
        ref={stage}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: allow keyboard scrolling across browsers.
        tabIndex={0}
        className={`flex-1 overflow-auto p-[22px] -outline-offset-3! [scrollbar-color:#798a82_transparent] [scrollbar-width:thin] ${expanded ? "max-[960px]:p-2" : "max-[960px]:p-2.5"}`}
        aria-label={`PDF preview, page ${page}`}
        aria-busy={busy}
      >
        <div
          className="mx-auto w-max bg-white shadow-[0_1px_3px_#0c30271a,0_8px_28px_-6px_#0c30272b] ring-1 ring-[#143f300a]"
          ref={sheet}
        />
      </section>
      {busy && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg bg-white px-3 py-1.5 text-sm text-[#095943] shadow-sm"
        >
          {rendered ? "Updating PDF…" : "Preparing PDF…"}
        </div>
      )}
    </div>
  );
}

const levels = [
  "Fit width",
  "Fit page",
  "25%",
  "35%",
  "50%",
  "75%",
  "100%",
  "125%",
  "150%",
  "175%",
  "200%",
  "250%",
  "300%",
];

const viewerSize = {
  Review: "max-[960px]:hidden",
  Edit: "max-[1200px]:hidden",
  Export:
    "h-[304px] max-[960px]:min-h-0 max-[960px]:grow min-[560px]:max-[960px]:landscape:col-start-2 min-[560px]:max-[960px]:landscape:row-span-full min-[560px]:max-[960px]:landscape:h-auto min-[960px]:h-[max(440px,var(--vh)-192px)] min-[960px]:[@media(max-height:820px)]:h-[max(440px,var(--vh)-164px)]",
};
const toolbar = {
  Review: "max-w-[560px] pl-5",
  Edit: "max-w-[520px] max-[1321px]:gap-0",
  Export: "max-[1200px]:gap-0 max-[1200px]:px-1.5 max-[960px]:min-h-[58px] max-[960px]:py-1",
};

function Panel({
  preview: p,
  hideMobile,
  mode,
  source,
  expanded,
  pdf,
  attempt,
  reload,
  error,
}: ViewProps & { expanded: boolean } & ReturnType<typeof usePdf>) {
  const scaleRef = useRef({ scale: 1, fitPage: 1 });
  const [choice, setZoom] = useState<string>();
  const [compact, setCompact] = useState(() => window.innerWidth < 960);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 959px)");
    function resize() {
      setCompact(media.matches);
    }
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const zoom = choice ?? (!expanded && mode === "Review" ? "Fit page" : "Fit width");
  const isText = expanded && p.reader === "Text";
  const version = p.original ? "Original" : "Edited";
  const label = `Page ${p.page} of ${p.pages}`;
  function changeZoom(direction: number) {
    const current = zoom.startsWith("Fit") ? scaleRef.current.scale * 100 : Number.parseFloat(zoom);
    const numeric = levels.slice(2);
    const next =
      direction > 0
        ? numeric.find((n) => Number.parseInt(n, 10) > current + 1)
        : numeric.reverse().find((n) => Number.parseInt(n, 10) < current - 1);
    if (
      compact &&
      !expanded &&
      direction < 0 &&
      (!next || Number.parseFloat(next) <= scaleRef.current.fitPage * 100 + 1)
    )
      setZoom("Fit page");
    else if (next) setZoom(next);
    else if (direction < 0 && zoom === "Fit width") setZoom("Fit page");
  }
  const studio = mode !== "Export" && !expanded;
  const frame = studio
    ? "min-h-0 min-w-0 border-l border-[#d7e3dc] bg-[#e9f0eb] bg-[radial-gradient(#c4d5cb_0.8px,transparent_0.8px)] bg-size-[16px_16px] pt-5"
    : `${panel} min-h-min [&_[aria-busy]]:bg-[#e2e9e4]`;
  const bar = studio
    ? "mx-auto w-[calc(100%-40px)] rounded-2xl bg-[#133e33] p-1.5 text-white shadow-[0_4px_12px_#1439321a] [&_button]:hover:bg-white/15 [&_button]:hover:text-white [&_:focus-visible]:outline-[#b3f7cf]! [&_small]:text-[#d1e5dc]"
    : "min-h-16 py-1.5 pr-3 pl-3.5";
  const size = expanded
    ? "min-h-40 h-[calc(var(--vh)-82px)] min-[960px]:h-[calc(var(--vh)-122px)]"
    : viewerSize[mode];
  const tools = expanded ? "max-[960px]:gap-1 max-[960px]:p-1.5" : toolbar[mode];
  const zoomAlign = expanded
    ? "ml-auto max-[960px]:basis-full max-[960px]:justify-center"
    : mode === "Review"
      ? "ml-auto"
      : "max-[1200px]:ml-auto";
  return (
    <section
      className={`${frame} ${size} flex flex-col overflow-hidden @max-[21rem]/screen:h-auto! @max-[21rem]/screen:[&>div:last-child]:max-h-[420px] ${hideMobile && !expanded ? "max-[960px]:hidden" : ""}`}
      aria-label={`${version} document`}
    >
      <div className={`flex shrink-0 flex-wrap items-center gap-1.5 text-sm ${bar} ${tools}`}>
        {expanded ? (
          <Switch
            buttonWidth="max-[960px]:w-[68px] max-[760px]:w-[57px]"
            options={["PDF", "Text"]}
            active={isText ? "Text" : "PDF"}
            onChange={(value) => p.setReader(value === "Text" ? "Text" : "PDF")}
          />
        ) : mode === "Review" ? (
          <b className="flex items-center gap-2">
            <FileText size={17} /> Original
          </b>
        ) : (
          <Switch
            studio={studio}
            buttonWidth={mode === "Edit" ? "w-20 max-[1321px]:w-[66px]" : "max-[1200px]:w-16"}
            options={["Original", "Edited"]}
            active={version}
            onChange={(v) => p.setOriginal(v === "Original")}
          />
        )}
        <small
          className={`whitespace-nowrap ${mode !== "Review" || expanded ? "ml-auto" : ""} ${p.pages > 1 && !expanded ? "invisible" : ""} ${mode === "Export" && !expanded ? "max-[1200px]:hidden" : "max-[1321px]:text-[0.8125rem]"}`}
        >
          {expanded && p.pages > 1 ? (
            version
          ) : (
            <>
              {expanded ? `${version} · ` : mode === "Review" ? "· " : ""}
              {mode === "Edit" && !expanded ? `${p.page} / ${p.pages}` : label}
            </>
          )}
        </small>
        {!isText && (
          <div
            className={`flex items-center [&_button]:text-inherit ${zoomAlign} ${expanded ? "" : "after:ml-1.5 after:h-6 after:w-px after:bg-[#d6ddd7] max-[960px]:after:hidden"}`}
          >
            <Button
              aria-label="Zoom out"
              aria-disabled={compact && !expanded && zoom === "Fit page"}
              onClick={() => changeZoom(-1)}
            >
              <Minus />
            </Button>
            <select
              className={`min-h-11 cursor-pointer rounded-lg px-1 font-[520] ${studio ? "bg-[#133e33] text-white" : "bg-white text-[#095943]"} ${expanded ? "" : "max-[960px]:hidden"}`}
              aria-label="Zoom"
              value={zoom}
              onChange={(e) => setZoom(e.target.value)}
            >
              {levels.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            <Button aria-label="Zoom in" onClick={() => changeZoom(1)}>
              <Plus />
            </Button>
          </div>
        )}
        {!expanded && (
          <>
            {mode === "Export" && (
              <Button className="max-[960px]:hidden min-[1200px]:px-2" onClick={() => p.open("Text")}>
                <BookOpen />
                Read text
              </Button>
            )}
            <Button
              className="text-inherit"
              aria-label="Full screen"
              title="Full screen"
              onClick={() => p.open("PDF")}
            >
              <Maximize2 />
            </Button>
          </>
        )}
      </div>
      {p.pages > 1 && (
        <div
          className={`flex shrink-0 items-center justify-center gap-4 @max-[21rem]/screen:gap-1 ${studio ? "mx-auto mt-2 rounded-xl bg-white shadow-sm" : "border-t border-[#d6ddd7]"}`}
        >
          <Button
            aria-label="Previous page"
            aria-disabled={p.page <= 1}
            onClick={() => {
              if (p.page > 1) p.setPage(p.page - 1);
            }}
          >
            <ChevronLeft />
          </Button>
          <small aria-live="polite">{label}</small>
          <Button
            aria-label="Next page"
            aria-disabled={p.page >= p.pages}
            onClick={() => {
              if (p.page < p.pages) p.setPage(p.page + 1);
            }}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
      {!p.original && p.glyphMessage ? (
        <div className={`${wait} p-5 text-center`} role="status">
          {mode === "Export" && !expanded ? "Preview unavailable." : p.glyphMessage}
        </div>
      ) : error || (!p.original && p.failed) ? (
        <div className={wait}>
          Preview unavailable.
          <Button onClick={error ? reload : p.retry}>Retry</Button>
        </div>
      ) : p.file ? (
        <Paper
          key={`${version}-${p.page}-${isText}-${attempt}`}
          page={p.page}
          pdf={pdf}
          updating={!p.original && !p.ready}
          source={p.original ? source : undefined}
          zoom={zoom}
          expanded={expanded}
          text={isText}
          scaleRef={scaleRef}
          retry={reload}
        />
      ) : (
        <div className={wait} role="status">
          {!p.original && p.invalid
            ? "Fix the highlighted details to preview your PDF."
            : "Preparing PDF…"}
        </div>
      )}
    </section>
  );
}

export function Viewer(props: ViewProps) {
  const { preview } = props;
  const pdf = usePdf(preview.file);
  return (
    <>
      {props.mode !== "Edit" && <Panel {...props} {...pdf} expanded={false} />}
      {preview.reader && (
        <Modal
          wide
          title={preview.original ? "Read original PDF" : "Read your CV"}
          close={() => preview.setReader(null)}
        >
          <Panel {...props} {...pdf} expanded />
        </Modal>
      )}
    </>
  );
}
