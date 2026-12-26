import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileUp,
  ScanSearch,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { categories, templates, templateIds, type TemplateId } from "../cv/templates";
import { Button, Modal } from "../ui";
import { CarouselArrows, CarouselPages, useCarousel } from "./Carousel";
import { landingWidth, sectionTitle } from "./Landing";

const filters = ["All", ...categories] as const;
export type Category = (typeof filters)[number];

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
    <div className={`@container relative min-w-0 rounded-xl p-3 min-[760px]:p-6 ${template.background}`}>
      <div className="h-[min(141.51cqw,max(220px,calc(var(--vh)-360px)))] overflow-auto rounded-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#087654] min-[760px]:h-[min(141.51cqw,max(290px,calc(var(--vh)-192px)))]">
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
          <CarouselArrows item="template" carousel={carousel} />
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
      <CarouselPages item="template" carousel={carousel} />
      {current && preview && (
        <Modal wide title="Template preview" close={() => onPreview(undefined)}>
          <div className="grid grid-cols-1 items-center gap-3 pb-5 min-[760px]:grid-cols-[56%_1fr] min-[760px]:gap-5 min-[960px]:gap-10">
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
              <p className="mt-1.5 leading-relaxed text-[#52625d] max-[760px]:text-sm min-[760px]:mt-4">
                {current.description}
              </p>
              <div className="mt-3 flex flex-col gap-2.5 min-[760px]:mt-6">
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
