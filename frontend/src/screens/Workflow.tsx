import { useState } from "react";
import { ArrowRight, CalendarCheck, Download, PencilLine } from "lucide-react";
import { Button } from "../ui";
import { landingWidth, sectionTitle } from "./Landing";
import { useAutoAdvance } from "./useAutoAdvance";

const steps = [
  {
    id: "review",
    title: "Upload and review",
    detail: "Choose a PDF and check the imported dates and job titles against your original.",
    icon: CalendarCheck,
    label: "Employment dates",
    value: "Apr 2021 – May 2024",
  },
  {
    id: "edit",
    title: "Edit your CV",
    detail: "Update a role, move a section or switch templates as you write.",
    icon: PencilLine,
    label: "Job title",
    value: "Product Designer",
  },
  {
    id: "export",
    title: "Download your PDF",
    detail: "Preview the page breaks and save a new A4 PDF.",
    icon: Download,
    label: "A4 PDF",
    value: "Lan-Tran-CV.pdf",
  },
] as const;

type Step = (typeof steps)[number];

function SamplePreview({ step }: { step: Step }) {
  const { id, icon: Icon, label, value } = step;
  return (
    <figure
      id="workflow-example"
      data-step={id}
      className="group relative isolate mx-auto aspect-[1.1] w-full max-w-[640px]"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-[10%] top-[11%] bottom-[6%] rotate-[5deg] rounded-xl bg-linear-to-br from-[#ffdc77] to-[#efad36] shadow-[8px_15px_24px_#01073970] before:absolute before:bottom-[99%] before:left-[6%] before:h-[8%] before:w-[38%] before:rounded-t-xl before:bg-[#ffdc77]"
      />
      <div className="absolute inset-x-[12%] inset-y-[8%] -rotate-3 overflow-hidden rounded-xs bg-white shadow-[3px_5px_6px_#6c42162b,9px_16px_20px_#43290830] group-data-[step=export]:inset-x-[23%] group-data-[step=export]:rotate-0 motion-safe:transition-[inset,rotate] motion-safe:duration-500">
        <div className="relative">
          <img
            src="/templates/classic.webp"
            alt="Trần Hà Lan’s CV in the Classic template"
            loading="lazy"
            width={1060}
            height={1500}
            className="block w-full"
          />
          <span
            aria-hidden="true"
            className="absolute top-[26.2%] left-[71%] h-[2.2%] w-[21.3%] -rotate-1 bg-[#ffde59] mix-blend-multiply group-data-[step=edit]:left-[7.9%] group-data-[step=edit]:w-[17.7%] group-data-[step=export]:opacity-0 motion-safe:transition-[left,width,opacity] motion-safe:duration-300"
          />
        </div>
      </div>
      <figcaption
        aria-live="polite"
        aria-atomic="true"
        className="absolute top-[46%] right-0 flex w-max items-center gap-3 rounded-md bg-[#ffe18a] px-4 py-3 text-[#0c1a78] shadow-[1px_3px_4px_#51310124,4px_12px_24px_#42290033] group-data-[step=edit]:right-full group-data-[step=edit]:translate-x-full group-data-[step=export]:top-[72%] motion-safe:transition-[right,top,translate] motion-safe:duration-500 sm:gap-4 sm:px-6 sm:py-4"
      >
        <Icon aria-hidden="true" className="size-5 sm:size-7" strokeWidth={1.8} />
        <span>
          <span className="block text-xs sm:text-sm">{label}</span>
          <strong className="block text-sm tracking-tight whitespace-nowrap sm:text-xl">{value}</strong>
        </span>
      </figcaption>
    </figure>
  );
}

export function Workflow({ trySample, disabled }: { trySample: () => void; disabled: boolean }) {
  const [selected, setSelected] = useState<Step>(steps[0]);
  const guide = useAutoAdvance(
    disabled ? null : selected.id,
    () => setSelected(steps[steps.indexOf(selected) + 1] ?? steps[0]),
    (container, duration) => {
      const line = container.querySelector("[data-progress]");
      return line ? [line.animate([{ scale: "0 1" }, { scale: "1 1" }], duration)] : [];
    },
  );

  return (
    <section
      ref={guide}
      id="how-it-works"
      tabIndex={-1}
      aria-labelledby="workflow-title"
      className="bg-[#0c1a78] text-white [&_button:focus-visible]:outline-[#ffe18a]!"
    >
      <div
        className={`${landingWidth} grid items-center justify-center gap-y-6 py-12 max-[860px]:grid-cols-[minmax(0,600px)] min-[860px]:grid-cols-[1.1fr_1fr] min-[860px]:gap-x-[7%] min-[860px]:py-20 lg:py-24`}
      >
        <h2
          id="workflow-title"
          className={`${sectionTitle} text-white! max-[860px]:text-center min-[860px]:col-start-2`}
        >
          How it works
        </h2>
        <div className="min-w-0 min-[860px]:col-start-1 min-[860px]:row-span-3 min-[860px]:row-start-1">
          <SamplePreview step={selected} />
        </div>
        <ol data-auto-controls className="w-full divide-y divide-white/25 border-y border-white/25">
          {steps.map((step) => (
            <li key={step.id}>
              <button
                type="button"
                className="relative flex w-full cursor-pointer items-start gap-3 py-4 text-left hover:text-[#ffe18a] aria-pressed:text-[#ffe18a] motion-safe:transition-colors sm:gap-5 sm:py-5"
                aria-controls="workflow-example"
                aria-pressed={selected === step}
                onClick={() => setSelected(step)}
              >
                {selected === step && (
                  <span
                    data-progress
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-[#ffe18a]"
                  />
                )}
                <step.icon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 sm:size-6"
                  strokeWidth={1.7}
                />
                <span>
                  <span className="block text-lg leading-tight font-semibold tracking-tight sm:text-xl lg:text-2xl">
                    {step.title}
                  </span>
                  <span className="mt-1 block max-w-md text-sm leading-relaxed text-pretty text-[#e1e7ff] lg:text-base">
                    {step.detail}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <Button
          id="guide-sample"
          className="justify-self-start gap-3 rounded-xl bg-[#ffe18a] px-6 py-3.5 font-semibold text-[#0c1a78] hover:bg-[#ffebae] hover:text-[#07104d] max-[480px]:w-full"
          disabled={disabled}
          onClick={trySample}
        >
          Try a sample CV <ArrowRight size={19} />
        </Button>
      </div>
    </section>
  );
}
