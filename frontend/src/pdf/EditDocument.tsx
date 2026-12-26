import { type ReactNode, useEffect, useRef, useState } from "react";
import { LoaderCircle, Maximize, Minus, MousePointer2, Plus, ZoomIn, ZoomOut } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { layoutOf, rowsOf, type Draft, type Target } from "../cv/model";
import { Button } from "../ui";
import type { Preview } from "./usePreview";
import { usePdf } from "./Viewer";
import type { PdfRegion } from "./write";

function PageImage({
  document,
  number,
  retry,
  children,
}: {
  children: ReactNode;
  document?: PDFDocumentProxy;
  number: number;
  retry: () => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const [painted, setPainted] = useState<PDFDocumentProxy>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const slot = mount.current;
    if (!slot || !document) return;
    let active = true;
    let cancel: (() => void) | undefined;
    async function paint(pdf: PDFDocumentProxy, host: HTMLElement) {
      try {
        const page = await pdf.getPage(number);
        if (!active) return;
        const surface = window.document.createElement("canvas");
        const viewport = page.getViewport({ scale: 2.5 });
        surface.width = Math.ceil(viewport.width);
        surface.height = Math.ceil(viewport.height);
        surface.className = "h-full w-full";
        const task = page.render({ canvas: surface, viewport });
        cancel = () => task.cancel();
        await task.promise;
        if (active) {
          host.replaceChildren(surface);
          setPainted(pdf);
        }
      } catch {
        if (active) setFailed(true);
      }
    }
    setFailed(false);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        void paint(document, slot);
      },
      { rootMargin: "500px" },
    );
    observer.observe(slot);
    return () => {
      active = false;
      observer.disconnect();
      cancel?.();
    };
  }, [document, number]);

  return (
    <>
      <div ref={mount} className="absolute inset-0" />
      {!painted && !failed && (
        <div
          role="status"
          className="absolute inset-x-0 top-16 flex items-center justify-center gap-2 text-sm text-[#426558]"
        >
          <LoaderCircle aria-hidden="true" size={18} className="motion-safe:animate-spin" />
          Preparing page {number}…
        </div>
      )}
      <fieldset
        disabled={!document || painted !== document || failed}
        className="absolute inset-0 min-w-0 disabled:invisible"
        aria-label={`Page ${number}`}
      >
        {children}
      </fieldset>
      {failed && (
        <div className="absolute inset-0 z-10 grid place-content-center bg-white">
          Page unavailable.<Button onClick={retry}>Retry</Button>
        </div>
      )}
    </>
  );
}

type Props = {
  preview: Preview;
  draft: Draft;
  select: (target: Target) => void;
};

function reveal(stage: HTMLElement | null, marker: HTMLElement | null) {
  if (!stage?.clientWidth || !marker) return;
  const box = marker.getBoundingClientRect();
  const area = stage.getBoundingClientRect();
  if (
    box.top >= area.top &&
    box.bottom <= area.bottom &&
    box.left >= area.left &&
    box.right <= area.right
  )
    return;
  marker.scrollIntoView({ block: box.height > area.height ? "start" : "center", inline: "nearest" });
}

function selectedBand(regions: PdfRegion[], position: Target, clicked?: PdfRegion) {
  const rows = regions.filter(({ target }) => target.id === position.id);
  const matches = rows.filter(({ target }) => target.field === position.field);
  return (
    matches.find((region) => region === clicked) ??
    matches.find((region) => region.page === clicked?.page && !region.heading) ??
    matches.find((region) => !region.heading) ??
    matches[0] ??
    rows[0] ??
    regions.find(({ target }) => target.section === position.section)
  );
}

export function EditDocument({ preview, draft, select }: Props) {
  const { displayed, ready, failed, glyphMessage } = preview;
  const { pdf, reload, error } = usePdf(displayed?.file);
  const [zoom, setZoom] = useState(100);
  const scroll = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLButtonElement>(null);
  const [clicked, setClicked] = useState<PdfRegion>();
  const active =
    displayed &&
    selectedBand(
      displayed.regions,
      draft.position,
      clicked?.target.id === draft.position.id && clicked.target.field === draft.position.field
        ? clicked
        : undefined,
    );
  const layout = layoutOf(draft.cv);
  const rowNumbers = new Map<string, string>();
  for (const section of layout) {
    const rows = rowsOf(draft.cv, section.id);
    if (rows.length > 1) {
      for (const [index, row] of rows.entries()) {
        rowNumbers.set(row.id, ` · ${index + 1} of ${rows.length}`);
      }
    }
  }
  const pages = displayed?.pages ?? 0;
  const [page, setPage] = useState(1);
  const selectedPage = active?.page;
  const selectedRow = active?.target.id;
  const selectedField = active?.target.field;
  useEffect(() => {
    if (!selectedPage || !selectedRow || !selectedField) return;
    reveal(scroll.current, marker.current);
  }, [selectedPage, selectedRow, selectedField]);
  useEffect(() => {
    const stage = scroll.current;
    if (!stage || !pages) return;
    let wasHidden = !stage.clientWidth;
    function measure() {
      if (!stage) return;
      if (!stage.clientWidth) {
        wasHidden = true;
        return;
      }
      if (wasHidden) {
        wasHidden = false;
        reveal(stage, marker.current);
      }
      const sheets = Array.from(stage.querySelectorAll<HTMLElement>("[data-sheet]"));
      const center = stage.getBoundingClientRect().top + stage.clientHeight / 2;
      const index = sheets.findIndex((sheet) => sheet.getBoundingClientRect().bottom >= center);
      setPage(index < 0 ? pages : index + 1);
    }
    const bounds = new ResizeObserver(measure);
    bounds.observe(stage);
    if (stage.firstElementChild) bounds.observe(stage.firstElementChild);
    stage.addEventListener("scroll", measure);
    measure();
    return () => {
      bounds.disconnect();
      stage.removeEventListener("scroll", measure);
    };
  }, [pages]);

  return (
    <section
      aria-label="Editable document"
      className="@container/document relative flex h-full min-h-0 flex-col bg-[#e7ecea]"
    >
      <div
        ref={scroll}
        className="min-h-0 flex-1 overflow-auto overscroll-contain scroll-py-10 px-3 pt-4 pb-6 [scrollbar-color:#b8c7c1_transparent] [scrollbar-width:thin] min-[960px]:px-6 min-[960px]:pt-6"
      >
        {failed || error ? (
          <div
            role="alert"
            className="mx-auto grid max-w-sm justify-items-center gap-2 rounded-xl bg-white p-6 text-center text-sm"
          >
            {glyphMessage ?? "Couldn’t draw your PDF."}
            {!glyphMessage && <Button onClick={error ? reload : preview.retry}>Retry</Button>}
          </div>
        ) : displayed ? (
          <div
            className="mx-auto flex flex-col gap-5"
            style={{ width: `${zoom}%`, maxWidth: `${zoom * 8.2}px` }}
          >
            {Array.from({ length: pages }, (_, i) => i + 1).map((number) => (
              <div
                key={number}
                data-sheet={number}
                className="relative aspect-[210/297] w-full bg-white shadow-[0_2px_5px_#17362b0d,0_10px_24px_#17362b10] ring-1 ring-black/5"
              >
                <PageImage document={pdf} number={number} retry={reload}>
                  {displayed.regions
                    .filter((region) => region.page === number)
                    .map((region) => {
                      const { target, top, bottom } = region;
                      const heading = layout.find((item) => item.id === target.section)?.title;
                      const label = region.heading
                        ? `Edit ${heading} section`
                        : `Edit ${heading} · ${target.field}${rowNumbers.get(target.id) ?? ""}`;
                      return (
                        <button
                          key={`${target.id}:${target.field}:${top}:${region.left}`}
                          type="button"
                          title={label}
                          aria-label={label}
                          aria-current={(!!ready && region === active) || undefined}
                          ref={region === active ? marker : undefined}
                          disabled={!ready}
                          className="absolute cursor-text rounded-[3px] transition-colors hover:bg-emerald-500/10 hover:ring-1 hover:ring-[#289874] focus-visible:ring-2 aria-current:bg-emerald-500/5 aria-current:ring-1 aria-current:ring-[#289874]/65 disabled:cursor-wait"
                          style={{
                            left: `${region.left * 100}%`,
                            width: `${(region.right - region.left) * 100}%`,
                            top: `${top * 100}%`,
                            height: `${(bottom - top) * 100}%`,
                          }}
                          onClick={() => {
                            setClicked(region);
                            select(target);
                          }}
                        />
                      );
                    })}
                </PageImage>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid min-h-64 place-content-center text-[#426558]" role="status">
            <LoaderCircle className="motion-safe:animate-spin" aria-label="Preparing PDF" />
          </div>
        )}
      </div>
      {pages > 0 && !failed && !error && (
        <div className="flex shrink-0 items-center justify-center gap-0.5 border-t border-[#d2ded7] bg-[#f8faf9] px-1.5 text-[13px] font-medium whitespace-nowrap text-[#224d40] tabular-nums [&_button]:text-[#224d40] [&_button]:hover:bg-[#e5eee8] [&_svg]:size-4">
          <span className="mr-auto hidden items-center gap-1.5 pl-3 text-xs font-normal text-[#486057] @min-[29rem]/document:flex">
            <MousePointer2 /> Click text to edit
          </span>
          <span className="mr-auto hidden pl-1.5 text-xs font-normal @min-[21rem]/document:inline @min-[29rem]/document:hidden">
            Tap to edit
          </span>
          <span className="inline-flex items-center gap-2 px-2" aria-live="polite">
            {(!ready || !pdf) && (
              <LoaderCircle className="motion-safe:animate-spin" aria-label="Updating" />
            )}
            {page} / {pages}
          </span>
          <span className="mx-1 h-4 w-px bg-[#cbdbd3]" />
          <Button aria-label="Zoom out" disabled={zoom <= 50} onClick={() => setZoom(zoom - 10)}>
            <Minus />
          </Button>
          <Button
            aria-label={zoom < 180 ? "Zoom to 180% at selected field" : "Reset zoom to 100%"}
            className="gap-1 px-2 text-[13px] underline decoration-[#94b4a8] underline-offset-4"
            onClick={() => {
              setZoom(zoom < 180 ? 180 : 100);
              requestAnimationFrame(() => reveal(scroll.current, marker.current));
            }}
          >
            {zoom < 180 ? <ZoomIn /> : <ZoomOut />}
            {zoom}%
          </Button>
          <Button aria-label="Zoom in" disabled={zoom >= 180} onClick={() => setZoom(zoom + 10)}>
            <Plus />
          </Button>
          <Button aria-label="Fit width" title="Fit width" onClick={() => setZoom(100)}>
            <Maximize />
          </Button>
        </div>
      )}
    </section>
  );
}
