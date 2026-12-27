import { ArrowLeft, RotateCcw } from "lucide-react";
import { defaultTypesetting, layoutOf, rowsOf, hasData, type CV } from "../cv/model";
import { Button } from "../ui";
import { studioScroll } from "../layout";
import { FontSelect } from "./FormattingToolbar";

const controls = [
  { key: "size", label: "Body text", min: -1.5, max: 2, step: 0.5 },
  { key: "spacing", label: "Spacing", min: 0.8, max: 1.4, step: 0.05 },
  { key: "margin", label: "Margins", min: 12, max: 24, step: 1 },
] as const;

function unit(key: keyof typeof defaultTypesetting, value: number) {
  if (key === "spacing") return `${Math.round(value * 100)}%`;
  if (key === "margin") return `${value} mm`;
  return value === 0 ? "Template size" : `${value > 0 ? "+" : ""}${value} pt`;
}

export function PageSettings({
  cv,
  change,
  back,
}: {
  cv: CV;
  change: (cv: CV) => void;
  back: () => void;
}) {
  const current = cv.typesetting ?? defaultTypesetting;
  const layout = layoutOf(cv).slice(1);
  const candidates = layout.filter((item) => !item.hidden && rowsOf(cv, item.id).some(hasData));
  if (!cv.Contact.some(hasData)) candidates.shift();
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col text-sm text-body">
      <div className="flex shrink-0 items-center gap-1 border-b border-rule px-4 py-2 min-[960px]:pl-2">
        <Button
          className="hidden min-[960px]:inline-flex"
          aria-label="Back to document"
          title="Back to document"
          onClick={back}
        >
          <ArrowLeft size={16} />
        </Button>
        <h2 className="mr-auto font-display text-2xl leading-tight font-semibold tracking-[-0.045em] text-ink min-[960px]:text-[1.75rem]">Page layout</h2>
        <Button
          className="gap-1 px-2 text-sm"
          onClick={() =>
            change({
              ...cv,
              font: undefined,
              typesetting: undefined,
              layout: cv.layout?.map((item) => ({ ...item, pageBreak: undefined })),
            })
          }
        >
          <RotateCcw size={15} />
          Reset
        </Button>
      </div>
      <div className={`${studioScroll} grid content-start gap-4 px-5 py-5`}>
        <FontSelect document value={cv.font} change={(font) => change({ ...cv, font })} />
        {controls.map(({ key, label, min, max, step }) => (
          <label key={key} className="grid">
            <span className="flex items-center justify-between font-semibold text-ink">
              {label}
              <span className="rounded-md bg-tint px-2 py-1 text-xs font-medium text-ink tabular-nums">
                {unit(key, current[key])}
              </span>
            </span>
            <input
              type="range"
              aria-label={label}
              min={min}
              max={max}
              step={step}
              value={current[key]}
              aria-valuetext={unit(key, current[key])}
              className="h-11 w-full cursor-pointer appearance-none bg-transparent accent-cobalt [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-cobalt [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-rule [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-rule [&::-webkit-slider-thumb]:-mt-[5px] [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cobalt [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:ring-2 [&::-webkit-slider-thumb]:ring-white"
              onChange={(e) =>
                change({ ...cv, typesetting: { ...current, [key]: e.currentTarget.valueAsNumber } })
              }
            />
          </label>
        ))}
        {candidates.length > 0 && (
          <fieldset className="min-w-0 border-t border-rule pt-4">
            <legend className="float-left mb-2 w-full font-display text-xl font-semibold tracking-tight text-ink">Start on a new page</legend>
            {candidates.map((section) => (
              <label
                key={section.id}
                className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-1.5 hover:bg-tint"
              >
                <input
                  className="size-4 shrink-0 accent-cobalt"
                  type="checkbox"
                  checked={!!section.pageBreak}
                  onChange={(e) =>
                    change({
                      ...cv,
                      layout: layout.map((item) =>
                        item.id === section.id ? { ...item, pageBreak: e.currentTarget.checked } : item,
                      ),
                    })
                  }
                />
                <span className="min-w-0 wrap-anywhere">{section.title}</span>
              </label>
            ))}
          </fieldset>
        )}
      </div>
    </div>
  );
}
