import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileUp,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { categories, templates, templateIds, type TemplateId } from "../cv/templates";
import { Button, Modal } from "../ui";
import { CarouselArrows, CarouselPages, navigationButton, useCarousel } from "./Carousel";
import { landingWidth, sectionTitle, uploadButton } from "./Landing";

const filters = ["All", ...categories] as const;
export type Category = (typeof filters)[number];

const paperBackdrop =
  "rounded-lg bg-linear-to-br from-white/20 to-amber-900/5 ring-1 ring-amber-950/5 ring-inset";
const paper =
  "bg-white shadow-[1px_2px_2px_#33251124,5px_8px_12px_-4px_#33251138] ring-1 ring-amber-950/5";
const primaryAction = `${uploadButton} [&_svg]:size-5`;
const alternateAction =
  "min-h-12 rounded-xl border border-[#0c1a78]/30 bg-transparent font-semibold text-[#0c1a78] hover:border-[#0c1a78] hover:bg-[#fff1ba] hover:text-[#0c1a78] [&_svg]:size-5";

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

function TemplateSheet({ id }: { id: TemplateId }) {
  const [zoomed, setZoomed] = useState(false);
  const template = templates[id];
  const label = zoomed ? "Fit template to screen" : "Zoom in on template";
  return (
    <div className={`@container relative min-w-0 p-3 min-[760px]:p-6 ${paperBackdrop} ${template.background}`}>
      <div className="h-[min(141.51cqw,max(220px,calc(var(--vh)-360px)))] overflow-auto focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#102bea] min-[760px]:h-[min(141.51cqw,max(290px,calc(var(--vh)-192px)))]">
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
            className={`mx-auto ${paper} ${zoomed ? "w-full" : "h-full w-auto"}`}
            src={`/templates/${id}.webp`}
          />
          <span className="absolute right-2 bottom-2 grid size-11 place-items-center rounded-full border border-[#0c1a78]/30 bg-[#fffdf7] shadow-sm hover:bg-[#ffdf78] min-[760px]:right-4 min-[760px]:bottom-4">
            {zoomed ? <ZoomOut size={21} /> : <ZoomIn size={21} />}
          </span>
        </button>
      </div>
    </div>
  );
}

function TemplateCard({ id }: { id: TemplateId }) {
  const { name, role, background } = templates[id];
  return (
    <>
      <span className={`block w-full overflow-hidden p-[8%] ${paperBackdrop} ${background}`}>
        <img
          alt=""
          width={1060}
          height={1500}
          loading="lazy"
          src={`/templates/${id}.webp`}
          className={`w-full motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:-rotate-2 motion-safe:group-focus-visible:-translate-y-1 ${paper}`}
        />
      </span>
      <span className="mt-4 flex w-full items-start justify-between gap-2 px-1">
        <span>
          <span className="block text-xl leading-tight font-semibold tracking-[-.035em] group-hover:text-[#102bea]">
            {name}
          </span>
          <span className="mt-1 block text-sm text-[#484963]">{role}</span>
        </span>
        <ArrowUpRight
          size={21}
          strokeWidth={1.7}
          className="shrink-0 group-hover:text-[#102bea] motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
        />
      </span>
    </>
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
  const carousel = useCarousel(ids.length, disabled || !!preview || readingControls);
  const { setRail, first, last, requestedPage, navigate } = carousel;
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
      className={`${landingWidth} bg-[#fffdf7] pt-14 pb-9 text-[#0c1a78] min-[900px]:pt-20 min-[900px]:pb-14 [&_dialog]:border-[#0c1a78]/10 [&_dialog]:bg-[#fffdf7] [&_dialog]:backdrop:bg-[#080e44]/50 [&_dialog]:backdrop:backdrop-blur-xs [&_dialog_button[aria-label=Close]]:text-[#0c1a78] [&_dialog_button[aria-label=Close]:hover]:bg-[#fff1ba]`}
      onFocus={(event) => setReadingControls(event.target.matches(":focus-visible"))}
      onKeyDown={() => setReadingControls(true)}
      onBlur={() => setReadingControls(false)}
    >
      <fieldset
        className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3 min-[1200px]:grid-cols-[1fr_auto_auto] min-[1200px]:gap-x-6"
        aria-label="Template filters and navigation"
      >
        <h2
          id="templates-title"
          className={`${sectionTitle} col-start-1 row-start-1 max-[540px]:text-[clamp(1.625rem,9vw,2.75rem)]`}
        >
          CV templates
        </h2>
        <p className="col-span-full row-start-2 text-pretty text-[#484963] min-[1200px]:col-span-1">
          Open a template to try it with a sample or your own PDF.
        </p>
        <fieldset
          className="col-span-full row-start-3 flex min-w-0 flex-wrap gap-x-1 min-[1200px]:col-span-1 min-[1200px]:col-start-2 min-[1200px]:row-span-2 min-[1200px]:row-start-1"
          aria-label="Filter templates"
        >
          {filters.map((name) => (
            <Button
              key={name}
              className="rounded-lg px-3 text-sm font-medium text-[#0c1a78] hover:bg-[#fff1ba] hover:text-[#0c1a78] aria-pressed:bg-[#ffdf78] sm:px-4"
              aria-pressed={category === name}
              onClick={() => onCategoryChange(name)}
            >
              {name === "All" ? `All (${templateIds.length})` : name}
            </Button>
          ))}
        </fieldset>
        <div className="col-start-2 row-start-1 flex items-center gap-2 sm:gap-3 min-[1200px]:col-start-3 min-[1200px]:row-span-2">
          <span className="sr-only" role="status" aria-atomic="true">
            {requestedPage === first && `${category} templates ${range}`}
          </span>
          <CarouselArrows carousel={carousel} />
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
              className="group flex min-w-0 cursor-pointer snap-start flex-col items-start rounded-lg pb-2 text-left focus-visible:-outline-offset-2! focus-visible:outline-[#102bea]! disabled:cursor-default"
              onClick={() => onPreview(id)}
              onKeyDown={navigate}
            >
              <TemplateCard id={id} />
            </button>
          );
        })}
      </div>
      <CarouselPages carousel={carousel} />
      {current && preview && (
        <Modal wide title="Template preview" close={() => onPreview(undefined)}>
          <div className="grid grid-cols-1 items-center gap-3 pb-5 min-[760px]:grid-cols-[56%_1fr] min-[760px]:gap-5 min-[960px]:gap-10">
            <TemplateSheet key={preview} id={preview} />
            <div className="min-w-0 max-w-[410px] min-[760px]:pr-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className={`${sectionTitle} text-[clamp(2rem,4vw,3rem)]!`} aria-live="polite">
                  {current.name}
                </h3>
                {ids.length > 1 && (
                  <div className="flex gap-2">
                    <Button
                      className={navigationButton}
                      aria-label="Previous template"
                      onClick={() => move(-1)}
                    >
                      <ChevronLeft />
                    </Button>
                    <Button
                      className={navigationButton}
                      aria-label="Next template"
                      onClick={() => move(1)}
                    >
                      <ChevronRight />
                    </Button>
                  </div>
                )}
              </div>
              <p className="mt-2 text-sm font-semibold">
                {current.role} · A4 · Single column
              </p>
              <p className="mt-1.5 leading-relaxed text-[#484963] max-[760px]:text-sm min-[760px]:mt-4">
                {current.description}
              </p>
              <div className="mt-3 flex flex-col gap-2.5 min-[760px]:mt-6">
                {apply && (
                  <Button variant="primary" className={primaryAction} onClick={() => apply(preview)}>
                    {selected === preview ? "Preview my draft" : "Apply to my draft"} <ArrowRight />
                  </Button>
                )}
                <Button
                  variant="primary"
                  className={apply ? alternateAction : primaryAction}
                  onClick={() => onChoose(preview)}
                >
                  <FileUp />
                  Use with my PDF
                </Button>
                <Button variant="secondary" className={alternateAction} onClick={() => onSample(preview)}>
                  Try sample CV <ArrowRight />
                </Button>
                <p className="text-sm text-[#484963]">
                  Codex analyzes your CV text with GPT-6.3 Astra via Egg Proxy.
                </p>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
