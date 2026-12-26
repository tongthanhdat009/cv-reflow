import { Check, ChevronDown, LayoutGrid } from "lucide-react";
import { useState } from "react";
import { type TemplateId, templateIds, templates } from "../cv/templates";
import { Button, Modal } from "../ui";

export function TemplatePicker({
  value,
  onSelect,
  showLabel = false,
}: {
  value: TemplateId;
  onSelect: (id: TemplateId) => void;
  showLabel?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        className="shrink-0 gap-1.5 border-[#b6cbc0] px-2 text-sm min-[760px]:px-3"
        aria-haspopup="dialog"
        aria-label={`Change template · ${templates[value].name}`}
        title={`Change template · ${templates[value].name}`}
        onClick={() => setOpen(true)}
      >
        <LayoutGrid size={16} className="max-[440px]:hidden" />
        <span>
          <span className={`min-[960px]:max-[1120px]:hidden ${showLabel ? "@max-[18rem]/screen:hidden" : "@max-[35rem]/screen:hidden max-[960px]:landscape:hidden"}`}>
            Template ·{" "}
          </span>
          {templates[value].name}
        </span>
        <ChevronDown size={16} />
      </Button>
      {open && (
        <Modal wide title="Choose a template" close={() => setOpen(false)}>
          <div className="grid max-h-[calc(var(--vh)-104px)] auto-rows-max grid-cols-2 gap-3 overflow-y-auto overscroll-contain p-1.5 @max-[16rem]/screen:grid-cols-1 min-[760px]:grid-cols-4 min-[760px]:gap-4 min-[960px]:max-h-[calc(var(--vh)-120px)]">
            {templateIds.map((id) => {
              const { name, background, description } = templates[id];
              return (
                <Button
                  key={id}
                  className="flex-col gap-0 overflow-hidden rounded-xl border border-[#d6ddd7] bg-white font-semibold text-[#162d27] hover:border-[#699e89] aria-pressed:border-[#095943] aria-pressed:text-[#095943] aria-pressed:ring-1 aria-pressed:ring-[#095943]"
                  title={description}
                  aria-description={description}
                  aria-pressed={id === value}
                  onClick={() => {
                    setOpen(false);
                    onSelect(id);
                  }}
                >
                  <span
                    className={`flex w-full flex-1 items-center justify-center p-3 min-[760px]:p-4 ${background}`}
                  >
                    <img
                      src={`/templates/${id}.webp`}
                      alt=""
                      width={595}
                      height={842}
                      className="h-auto w-auto max-w-full bg-white shadow-[0_3px_12px_#162d2726] min-[760px]:max-h-[max(180px,var(--vh)/2-160px)]"
                    />
                  </span>
                  <span className="flex min-h-11 w-full items-center justify-between gap-1 px-3 py-1 text-sm min-[760px]:text-base">
                    {name}
                    {value === id && <Check className="rounded-full bg-[#095943] p-0.5 text-white" />}
                  </span>
                </Button>
              );
            })}
          </div>
        </Modal>
      )}
    </>
  );
}
