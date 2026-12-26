import { type KeyboardEvent, useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileUp,
  ScanSearch,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { categories, templates, templateIds, type TemplateId } from "../cv/templates";
import { Button, Modal } from "../ui";
import { landingWidth, sectionTitle } from "./Landing";

const filters = ["All", ...categories] as const;
export type Category = (typeof filters)[number];
const navigationButton =
  "rounded-full border border-[#b7ccc1] bg-white text-[#103e32] hover:border-[#103e32] hover:bg-[#103e32] hover:text-white aria-disabled:opacity-40 aria-disabled:hover:border-[#b7ccc1] aria-disabled:hover:bg-white aria-disabled:hover:text-[#103e32]";

interface Props {
  category: Category;
  onCategoryChange: (category: Category) => void;
  disabled: boolean;
  selected?: TemplateId;
  preview?: TemplateId;
  onPreview: (id?: TemplateId) => void;
  onChoose: (id: TemplateId) => void;
  onSample: (id: TemplateId) => void;
  apply?: (id: TemplateId) => void;
}

function useCarousel(count: number, suspended: boolean) {
  const [rail, setRail] = useState<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState<HTMLSpanElement | null>(null);
  const [first, setFirst] = useState(0);
  const [visible, setVisible] = useState(1);
  const [requestedPage, setRequestedPage] = useState<number>();
  const [motionAllowed, setMotionAllowed] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const pageCount = Math.ceil(count / visible);
  const lastStart = Math.max(0, count - visible);
  const activePage = first >= lastStart ? pageCount - 1 : Math.floor(first / visible);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotionAllowed(!motion.matches);
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  useLayoutEffect(() => {
    const card = rail?.firstElementChild;
    if (!rail || !card) return;
    setRequestedPage(0);
    let step = 0;
    const updateFirst = () => {
      if (!step) return;
      const offset = Math.min(rail.scrollLeft, rail.scrollWidth - rail.clientWidth);
      setFirst(Math.max(0, Math.round(offset / step)));
    };
    const measure = () => {
      const width = card.getBoundingClientRect().width;
      const gap = Number.parseFloat(getComputedStyle(rail).columnGap);
      step = width + gap;
      if (!step) return;
      setVisible(Math.max(1, Math.round((rail.clientWidth + gap) / step)));
      updateFirst();
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(rail);
    rail.addEventListener("scroll", updateFirst);
    return () => {
      resize.disconnect();
      rail.removeEventListener("scroll", updateFirst);
    };
  }, [rail]);

  function goTo(targetPage: number, automatic = false) {
    if (!rail) return;
    const index = Math.max(0, Math.min(targetPage * visible, lastStart));
    if (index === first) return;
    const card = rail.children[index];
    if (!(card instanceof HTMLElement)) return;
    setRequestedPage(automatic ? undefined : index);
    rail.scrollTo({ left: card.offsetLeft });
  }

  const nextPage = activePage + 1;
  const previousPage = Math.ceil(first / visible) - 1;
  const advance = useEffectEvent(() => goTo(first >= lastStart ? 0 : nextPage, true));
  useEffect(() => {
    if (!rail || !progress || !motionAllowed || suspended || rail.childElementCount <= visible) return;
    const timer = progress.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      duration: 5500,
      fill: "both",
    });
    timer.pause();
    timer.onfinish = advance;
    let onScreen = false;
    let inspecting = window.matchMedia("(hover: hover)").matches && rail.matches(":hover");
    const schedule = () => {
      if (!onScreen || inspecting || document.hidden || rail.matches(":focus-within")) timer.pause();
      else timer.play();
    };
    const intersection = new IntersectionObserver(([entry]) => {
      onScreen = !!entry?.isIntersecting;
      schedule();
    });
    intersection.observe(rail);
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    rail.addEventListener(
      "pointerenter",
      () => {
        inspecting = true;
        schedule();
      },
      options,
    );
    rail.addEventListener(
      "pointerleave",
      () => {
        inspecting = false;
        schedule();
      },
      options,
    );
    rail.addEventListener("focusin", schedule, options);
    rail.addEventListener("focusout", schedule, options);
    rail.addEventListener(
      "scroll",
      () => {
        timer.currentTime = 0;
        schedule();
      },
      options,
    );
    document.addEventListener("visibilitychange", schedule, options);
    return () => {
      timer.onfinish = null;
      timer.cancel();
      listeners.abort();
      intersection.disconnect();
    };
  }, [rail, progress, motionAllowed, suspended, visible]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const card = event.currentTarget;
    const targets: Record<string, Element | null | undefined> = {
      ArrowLeft: card.previousElementSibling,
      ArrowRight: card.nextElementSibling,
      Home: rail?.firstElementChild,
      End: rail?.lastElementChild,
    };
    const target = targets[event.key];
    if (!(target instanceof HTMLElement)) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  return {
    setRail,
    first,
    visible,
    requestedPage,
    nextPage,
    previousPage,
    navigate,
    pageCount,
    activePage,
    goTo,
    setProgress,
  };
}

function TemplateSheet({ id }: { id: TemplateId }) {
  const [zoomed, setZoomed] = useState(false);
  const template = templates[id];
  const label = zoomed ? "Fit template to screen" : "Zoom in on template";
  return (
    <div className={`@container relative min-w-0 rounded-xl p-3 min-[760px]:p-6 ${template.background}`}>
      <div className="h-[min(141.51cqw,max(290px,calc(var(--vh)-192px)))] overflow-auto rounded-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#087654]">
        <button
          type="button"
          className={`mx-auto block focus-visible:outline-none! ${zoomed ? "w-[920px] cursor-zoom-out" : "h-full w-full cursor-zoom-in"}`}
          aria-label={`${label}, ${template.name} · ${template.role}`}
          title={label}
          onClick={() => setZoomed(!zoomed)}
        >
          <img
            alt={`${template.name} example CV · ${template.role}`}
            width={1060}
            height={1500}
            className={`mx-auto bg-white shadow-[0_6px_25px_#163c3026] ${zoomed ? "w-full" : "h-full w-auto"}`}
            src={`/templates/${id}.webp`}
          />
          <span className="absolute right-1.5 bottom-1.5 grid size-11 place-items-center rounded-full border border-[#b7ccc1] bg-white text-[#103e32] shadow-sm hover:bg-[#103e32] hover:text-white min-[760px]:right-3 min-[760px]:bottom-3">
            {zoomed ? <ZoomOut size={21} /> : <ZoomIn size={21} />}
          </span>
        </button>
      </div>
    </div>
  );
}

export function TemplateGallery({
  category,
  onCategoryChange,
  disabled,
  selected,
  preview,
  onPreview,
  onChoose,
  onSample,
  apply,
}: Props) {
  const ids = templateIds.filter((id) => category === "All" || templates[id].category === category);
  const [readingControls, setReadingControls] = useState(false);
  const {
    setRail,
    first,
    visible,
    requestedPage,
    nextPage,
    previousPage,
    navigate,
    pageCount,
    activePage,
    goTo,
    setProgress,
  } = useCarousel(ids.length, disabled || !!preview || readingControls);
  const firstDot = Math.max(0, Math.min(activePage - 3, pageCount - 7));
  const dots = Array.from({ length: Math.min(7, pageCount) }, (_, offset) => firstDot + offset);
  const last = Math.min(first + visible, ids.length);
  const range = `${first + 1}${last > first + 1 ? `–${last}` : ""} of ${ids.length}`;
  const current = preview && templates[preview];
  function move(direction: number) {
    if (!preview) return;
    onPreview(ids[(ids.indexOf(preview) + direction + ids.length) % ids.length]);
  }

  return (
    <section
      id="templates"
      aria-labelledby="templates-title"
      aria-roledescription="carousel"
      tabIndex={-1}
      className={`${landingWidth} pt-10 pb-6 min-[900px]:pt-14 min-[900px]:pb-10`}
      onFocus={(event) => setReadingControls(event.target.matches(":focus-visible"))}
      onKeyDown={() => setReadingControls(true)}
      onBlur={() => setReadingControls(false)}
    >
      <fieldset
        className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-4 min-[1140px]:grid-cols-[minmax(0,1fr)_auto_auto] min-[1140px]:gap-x-4 min-[1280px]:gap-x-8"
        aria-label="Template filters and navigation"
      >
        <h2
          id="templates-title"
          className={`${sectionTitle} max-[380px]:text-xl min-[380px]:max-[490px]:text-2xl`}
        >
          CV templates
        </h2>
        <fieldset
          className="flex flex-wrap gap-1 max-[1140px]:col-span-full max-[1140px]:row-start-2 min-[760px]:gap-2"
          aria-label="Filter templates"
        >
          {filters.map((name) => (
            <Button
              key={name}
              className="rounded-full border border-[#dae3dd] px-3.5 text-sm font-[520] text-[#31493f] hover:border-[#98b5a6] aria-pressed:border-[#103e32] aria-pressed:bg-[#103e32] aria-pressed:text-white min-[760px]:px-5"
              aria-pressed={category === name}
              onClick={() => onCategoryChange(name)}
            >
              {name === "All" ? `All (${templateIds.length})` : name}
            </Button>
          ))}
        </fieldset>
        <div className="flex items-center gap-1 min-[490px]:gap-2 min-[1140px]:has-[button]:border-l min-[1140px]:border-[#d6e0da] min-[1140px]:has-[button]:pl-4 min-[1280px]:has-[button]:pl-6">
          <span className="sr-only" role="status" aria-atomic="true">
            {requestedPage === first && `${category} templates ${range}`}
          </span>
          {ids.length > visible && (
            <>
              <Button
                className={navigationButton}
                aria-controls="template-cards"
                aria-label="Previous templates"
                aria-disabled={first === 0}
                onClick={() => goTo(previousPage)}
              >
                <ArrowLeft size={21} />
              </Button>
              <Button
                className={navigationButton}
                aria-controls="template-cards"
                aria-label="Next templates"
                aria-disabled={last === ids.length}
                onClick={() => goTo(nextPage)}
              >
                <ArrowRight size={21} />
              </Button>
            </>
          )}
        </div>
      </fieldset>
      <div
        key={category}
        ref={setRail}
        id="template-cards"
        className="relative mt-6 grid snap-x snap-mandatory auto-cols-[100%] grid-flow-col gap-x-4 overflow-x-auto overscroll-x-contain [scrollbar-width:none] motion-safe:scroll-smooth min-[540px]:auto-cols-[calc((100%-1rem)/2)] min-[780px]:auto-cols-[calc((100%-2rem)/3)] min-[900px]:mt-8 min-[1050px]:auto-cols-[calc((100%-4.5rem)/4)] min-[1050px]:gap-x-6"
      >
        {ids.map((id, index) => {
          const template = templates[id];
          return (
            <button
              type="button"
              key={id}
              id={`preview-${id}`}
              tabIndex={index >= first && index < last ? 0 : -1}
              disabled={disabled}
              aria-label={`Preview ${template.name} template for ${template.role}`}
              aria-haspopup="dialog"
              className="group flex min-w-0 cursor-pointer snap-start flex-col rounded-[15px] text-left focus-visible:-outline-offset-3! disabled:cursor-default"
              onClick={() => onPreview(id)}
              onKeyDown={navigate}
            >
              <span
                className={`relative block aspect-[.96] w-full overflow-hidden rounded-[14px] px-[10.5%] pt-[9.5%] ${template.background}`}
              >
                <img
                  alt=""
                  width={1060}
                  height={1500}
                  loading="lazy"
                  src={`/templates/${id}.webp`}
                  className="w-full origin-top rounded-[3px] bg-white shadow-[0_5px_19px_-5px_#193d3536,0_0_1px_#193d352b] motion-safe:transition-transform motion-safe:duration-300 group-hover:-translate-y-1 group-hover:scale-[1.025] group-focus-visible:-translate-y-1"
                />
                <span className="absolute right-3 bottom-3 hidden size-11 place-items-center rounded-full bg-[#123d31] text-white opacity-0 shadow-md motion-safe:transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 min-[700px]:grid">
                  <ScanSearch size={21} />
                </span>
              </span>
              <span className="mt-3 flex w-full items-center justify-between gap-1 px-2 text-base font-semibold tracking-[-.03em] text-[#162d27] group-hover:text-[#087654] min-[760px]:text-lg">
                {template.name}
                <ArrowUpRight className="text-[#4c685d] motion-safe:transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
              <span className="mt-0.5 px-2 pb-2 text-sm text-[#52665e]">{template.role}</span>
            </button>
          );
        })}
      </div>
      {pageCount > 1 && (
        <fieldset
          aria-label="Template pages"
          className="mt-3 flex min-w-0 justify-center min-[900px]:mt-5"
        >
          {dots.map((dot) => {
            const active = dot === activePage;
            const edge = (dot === firstDot && dot > 0) || (dot === dots.at(-1) && dot < pageCount - 1);
            return (
              <button
                key={dot}
                type="button"
                className={`group grid h-11 cursor-pointer place-items-center rounded-full motion-safe:transition-[width] motion-safe:duration-200 ${active ? "w-16" : "w-8"}`}
                aria-controls="template-cards"
                aria-label={`Show template page ${dot + 1} of ${pageCount}`}
                aria-current={active ? "page" : undefined}
                onClick={() => goTo(dot)}
              >
                {active ? (
                  <span className="h-2 w-12 overflow-hidden rounded-full bg-[#a4c8ba]">
                    <span
                      ref={setProgress}
                      className="block size-full origin-left rounded-full bg-[#095943]"
                    />
                  </span>
                ) : (
                  <span
                    className={`rounded-full bg-[#7a9288] motion-safe:transition-colors group-hover:bg-[#095943] ${edge ? "size-1.5" : "size-2"}`}
                  />
                )}
              </button>
            );
          })}
        </fieldset>
      )}
      {current && preview && (
        <Modal wide title="Template preview" close={() => onPreview(undefined)}>
          <div className="grid grid-cols-1 items-center gap-5 pb-5 min-[760px]:grid-cols-[56%_1fr] min-[960px]:gap-10">
            <TemplateSheet key={preview} id={preview} />
            <div className="min-w-0 max-w-[410px] min-[760px]:pr-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-3xl font-semibold tracking-[-0.04em]" aria-live="polite">
                  {current.name}
                </h3>
                {ids.length > 1 && (
                  <div className="flex gap-2">
                    <Button
                      className="rounded-full border border-[#bad0c3]"
                      aria-label="Previous template"
                      onClick={() => move(-1)}
                    >
                      <ChevronLeft />
                    </Button>
                    <Button
                      className="rounded-full border border-[#bad0c3]"
                      aria-label="Next template"
                      onClick={() => move(1)}
                    >
                      <ChevronRight />
                    </Button>
                  </div>
                )}
              </div>
              <p className="mt-1 text-sm font-medium text-[#087654]">
                {current.role} · A4 · Single column
              </p>
              <p className="mt-4 leading-relaxed text-[#52625d]">{current.description}</p>
              <div className="mt-6 flex flex-col gap-2.5">
                {apply && (
                  <Button variant="primary" onClick={() => apply(preview)}>
                    {selected === preview ? "Preview my draft" : "Apply to my draft"} <ArrowRight />
                  </Button>
                )}
                <Button variant={apply ? "secondary" : "primary"} onClick={() => onChoose(preview)}>
                  <FileUp />
                  Use with my PDF
                </Button>
                <Button variant="secondary" onClick={() => onSample(preview)}>
                  Try sample CV <ArrowRight />
                </Button>
                <p className="text-sm text-[#486457]">
                  Uploaded PDFs are analyzed with Codex via NVIDIA NIM.
                </p>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
