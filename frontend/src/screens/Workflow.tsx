import { useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleCheck,
  Download,
  FileDown,
  FileSearch,
  FileUp,
  GripVertical,
  ListTree,
} from "lucide-react";
import { page } from "../layout";
import { Button } from "../ui";

const steps = [
  {
    id: "upload",
    icon: FileUp,
    title: "Upload your PDF",
    detail:
      "Choose a CV with selectable text. We send it to our server for Codex to identify your sections.",
  },
  {
    id: "review",
    icon: FileSearch,
    title: "Check the details",
    detail: "Compare dates with the original and place any text that needs a second look.",
  },
  {
    id: "edit",
    icon: ListTree,
    title: "Arrange your sections",
    detail: "Move experience above your summary, add a section or try a different template.",
  },
  {
    id: "export",
    icon: FileDown,
    title: "Download your CV",
    detail: "Review your changes and page breaks, then download a fresh A4 PDF.",
  },
] as const;

type Step = (typeof steps)[number]["id"];

const sections = ["Summary", "Experience", "Education"] as const;

function StepCard({ step }: { step: Step }) {
  if (step === "review") {
    return (
      <>
        <strong>Product Designer</strong>
        <span className="mt-[.6cqw] text-[.85em] text-[#52685e]">Đường Mây</span>
        <div className="my-[3cqw] border-y border-[#dbe6df] py-[2.5cqw] text-[.9em]">
          Apr 2021 to <mark className="rounded-sm bg-[#ffe595] px-[.5cqw] text-[#583e14]">May 2024</mark>
        </div>
        <span className="text-[.8em] font-medium">End date</span>
        <span className="mt-[1cqw] flex items-center justify-between rounded-[1.25cqw] border border-[#16845c] bg-[#f7fffb] px-[2cqw] py-[1.5cqw] ring-[.5cqw] ring-[#dbf3e5]">
          May 2024 <Check className="size-[3.6cqw] text-[#087654]" />
        </span>
      </>
    );
  }

  if (step === "export") {
    return (
      <div className="flex flex-col items-center py-[1cqw]">
        <CircleCheck className="mb-[2cqw] size-[10cqw] rounded-full bg-[#087654] text-white ring-[1.4cqw] ring-[#e0f4e9]" />
        <strong className="mt-[1cqw]">Lan-Tran-CV.pdf</strong>
        <span className="mt-[.8cqw] text-[.85em] text-[#52685e]">A4 · 1 page</span>
        <span className="mt-[3cqw] flex w-full items-center justify-center gap-[1.5cqw] rounded-[1.6cqw] bg-[#095943] py-[2cqw] text-[.92em] font-semibold text-white">
          <Download className="size-[3.2cqw]" /> Download PDF
        </span>
      </div>
    );
  }

  const editing = step === "edit";
  return (
    <>
      <div className="mb-[2.5cqw] flex items-center gap-[2cqw] border-b border-[#dbe6df] pb-[2.5cqw]">
        {editing ? (
          <ListTree className="size-[5cqw] text-[#087654]" />
        ) : (
          <span className="grid aspect-[.85] w-[7cqw] place-items-center rounded-[1cqw] bg-[#c74332] text-[.64em] font-bold text-white">
            PDF
          </span>
        )}
        <div>
          <strong>{editing ? "Section order" : "Lan-Tran.pdf"}</strong>
          {!editing && <div className="mt-[.6cqw] text-[.82em] text-[#52685e]">6 sections found</div>}
        </div>
      </div>
      <div className="flex flex-col gap-[1.5cqw] text-[.92em] font-medium">
        {sections.map((name) => {
          const moved = editing && name === "Experience";
          return (
            <div
              key={name}
              className={`flex items-center gap-[1.5cqw] rounded-[1.2cqw] px-[1.5cqw] py-[1.6cqw] ${moved ? "order-first bg-[#d7f6e4] text-[#095943] ring-1 ring-[#4baf86]" : "bg-[#f2f6f4]"}`}
            >
              {editing ? (
                <GripVertical className="size-[3.2cqw] text-[#618076]" />
              ) : (
                <CircleCheck className="size-[3.6cqw] fill-[#087654] text-white" />
              )}
              {name}
              {moved && <ArrowUp className="ml-auto size-[3.5cqw]" />}
            </div>
          );
        })}
      </div>
    </>
  );
}

function DocumentExample({ step }: { step: Step | null }) {
  return (
    <div
      aria-hidden="true"
      className="@container pointer-events-none relative isolate aspect-[1.38] w-full overflow-hidden rounded-3xl bg-[#103e32] bg-[radial-gradient(ellipse_at_top_left,#408768,transparent_82%)] select-none"
    >
      <div className="absolute inset-0 bg-[radial-gradient(#ffffff32_1px,transparent_1px)] bg-size-[3.5cqw_3.5cqw] mask-r-from-30%" />
      <div
        className={`absolute top-1/2 left-1/2 w-[44%] -translate-y-1/2 motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out ${step ? "-translate-x-[93%] -rotate-5" : "-translate-x-1/2"}`}
      >
        <div className="absolute inset-0 -z-10 translate-x-[2cqw] rotate-6 rounded-[1cqw] bg-[#cdf0de]/75 shadow-xl" />
        <img
          src="/templates/classic.webp"
          alt=""
          width={1060}
          height={1500}
          loading="lazy"
          className="w-full rounded-[1cqw] bg-white shadow-[0_3cqw_6cqw_#001c1680]"
        />
        <div
          className={`absolute -inset-x-[1.4cqw] top-[36%] h-[8cqw] border-b-[.5cqw] border-[#58ffb9] bg-linear-to-t from-[#48ffad]/45 shadow-[0_.75cqw_1.5cqw_-.75cqw_#00df8d] motion-safe:transition-[translate,opacity] motion-safe:duration-500 ${step === "upload" ? "opacity-100" : "-translate-y-full opacity-0"}`}
        />
      </div>
      {steps.map(({ id }) => (
        <div
          key={id}
          className={`absolute top-1/2 right-[6%] flex w-[48%] -translate-y-1/2 flex-col rounded-[3cqw] border border-[#d7e6de] bg-white p-[3.6cqw] text-[length:3.3cqw] leading-tight tracking-[-.02em] text-[#16382e] shadow-[0_3cqw_7cqw_-1cqw_#001f1c75] motion-safe:transition-[opacity,translate] ${step === id ? "opacity-100 motion-safe:delay-75 motion-safe:duration-300 motion-safe:ease-out" : "translate-x-[4cqw] opacity-0 motion-safe:duration-150 motion-safe:ease-in"}`}
        >
          <StepCard step={id} />
        </div>
      ))}
    </div>
  );
}

export function Workflow({ trySample, disabled }: { trySample: () => void; disabled: boolean }) {
  const [active, setActive] = useState<Step | null>("upload");
  return (
    <section id="how-it-works" tabIndex={-1} aria-labelledby="workflow-title" className="bg-[#eef7f1]">
      <div
        className={`${page} grid max-w-[1304px] items-center gap-6 py-10 min-[860px]:grid-cols-[40%_1fr] min-[860px]:gap-x-[7%] min-[860px]:gap-y-7 min-[900px]:py-18`}
      >
        <h2
          id="workflow-title"
          className="self-end text-[clamp(2rem,3.1vw,2.75rem)] leading-[1.12] font-[630] tracking-[-.055em] text-[#102f27]"
        >
          How it works
        </h2>
        <ol className="divide-y divide-[#c9dcd0]">
          {steps.map(({ id, icon: Icon, title, detail }) => (
            <li key={id}>
              <button
                type="button"
                aria-expanded={active === id}
                aria-controls={`workflow-${id}-detail`}
                aria-labelledby={`workflow-${id}-title`}
                aria-describedby={active === id ? `workflow-${id}-detail` : undefined}
                className="group grid w-full cursor-pointer grid-cols-[auto_1fr_auto] grid-rows-[auto_0fr] aria-expanded:grid-rows-[auto_1fr] motion-safe:transition-[grid-template-rows,color] motion-safe:duration-320 motion-safe:ease-[cubic-bezier(.22,1,.36,1)] items-center gap-x-3 rounded-sm py-3 text-left text-[#415d51] hover:text-[#087654] aria-expanded:text-[#095943] min-[960px]:gap-x-4 min-[960px]:py-4"
                onClick={() => setActive(active === id ? null : id)}
              >
                <Icon className="size-5" />
                <span
                  id={`workflow-${id}-title`}
                  className="text-lg font-semibold tracking-[-.03em] min-[960px]:text-xl"
                >
                  {title}
                </span>
                <ChevronDown className="size-5 motion-safe:transition-transform motion-safe:duration-300 group-aria-expanded:rotate-180" />
                <span
                  id={`workflow-${id}-detail`}
                  aria-hidden={active !== id}
                  className="col-start-2 col-end-4 min-h-0 self-stretch overflow-hidden opacity-0 aria-hidden:select-none group-aria-expanded:opacity-100 motion-safe:transition-opacity motion-safe:duration-150 motion-safe:group-aria-expanded:delay-75 motion-safe:group-aria-expanded:duration-250"
                >
                  <span className="block max-w-[39ch] pt-1.5 text-[.95rem] leading-relaxed text-[#496157] min-[960px]:text-base">
                    {detail}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div className="mx-auto w-full max-w-[650px] min-[860px]:col-start-2 min-[860px]:row-span-3 min-[860px]:row-start-1">
          <DocumentExample step={active} />
        </div>
        <Button
          id="guide-sample"
          variant="primary"
          className="self-start justify-self-start rounded-xl max-[540px]:w-full"
          disabled={disabled}
          onClick={trySample}
        >
          Try a sample CV <ArrowUpRight />
        </Button>
      </div>
    </section>
  );
}
