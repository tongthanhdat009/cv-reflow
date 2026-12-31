import { twMerge } from "tailwind-merge";
import { subheading } from "./layout";
import { type ComponentProps, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlignLeft,
  BriefcaseBusiness,
  Check,
  ChevronLeft,
  CircleHelp,
  FileText,
  Folder,
  GraduationCap,
  KeyboardOff,
  Plus,
  Shapes,
  UserRound,
  X,
} from "lucide-react";
import { type Draft, shortName, steps, type Step } from "./cv/model";

const variants = {
  default: "text-cobalt hover:bg-tint hover:text-ink",
  primary: "min-h-12 gap-3 bg-cobalt px-5 py-2.5 font-[650] text-white shadow-sm hover:bg-ink",
  secondary: "border border-cobalt bg-white px-3 py-2 text-cobalt hover:bg-tint",
  danger: "text-[#992f1c] hover:bg-[#fff4ee]",
};

export function Button({
  variant = "default",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof variants }) {
  return (
    <button
      type="button"
      className={twMerge(
        "inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg font-medium tracking-[-0.015em] leading-[1.35] motion-safe:transition-colors motion-safe:duration-140 disabled:cursor-default disabled:opacity-60 aria-disabled:cursor-default aria-disabled:opacity-60",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

export function HideKeyboard({ onHide }: { onHide?: () => void }) {
  return (
    <Button
      aria-label="Hide keyboard"
      title="Hide keyboard"
      className="size-[44px] shrink-0 bg-tint"
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        onHide?.();
      }}
    >
      <KeyboardOff size={19} />
    </Button>
  );
}

export const icons = {
  Contact: UserRound,
  Summary: AlignLeft,
  Experience: BriefcaseBusiness,
  Education: GraduationCap,
  Skills: Shapes,
  Projects: Folder,
  Custom: FileText,
};

export function Wordmark({ inverse = false, compact = false }: { inverse?: boolean; compact?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 text-[1.35rem] leading-none font-[660] tracking-[-.055em] whitespace-nowrap ${compact ? "min-[760px]:text-2xl" : "min-[740px]:text-[clamp(1.5rem,2vw,2rem)]"}`}
    >
      <span
        aria-hidden="true"
        className={`size-[1.1em] [clip-path:polygon(25%_19%,100%_3%,79%_80%,0_97%)] ${inverse ? "bg-marker" : "bg-cobalt"}`}
      />
      <span className={compact ? "max-[760px]:hidden" : undefined}>CV Reflow</span>
    </span>
  );
}

export function Header({
  step,
  go,
  help,
  status,
}: {
  step: Step;
  go: (step: Step) => void;
  help: () => void;
  status?: ReactNode;
}) {
  const index = steps.indexOf(step);
  return (
    <header className="z-10 shrink-0 border-b border-rule bg-paper text-body">
      <div className="grid min-h-13 grid-cols-[auto_1fr_auto] items-center px-2 min-[760px]:px-5 min-[960px]:h-[63px] min-[960px]:grid-cols-[1fr_auto_1fr] min-[1200px]:px-8">
        <a
          href="#upload"
          aria-label="CV Reflow home"
          className="inline-flex min-h-11 min-w-11 items-center justify-center justify-self-start rounded-md motion-safe:transition-opacity hover:opacity-80"
        >
          <Wordmark compact />
        </a>
        <nav className="flex min-w-0 items-center gap-1 text-sm min-[760px]:ml-3 min-[960px]:hidden" aria-label="CV progress">
          {step === "Edit" && (
            <Button className="gap-1 text-muted min-[375px]:mr-1 min-[375px]:px-1" onClick={() => go("Review")} aria-label="Review">
              <ChevronLeft size={17} />
              <span className="max-[375px]:hidden @max-[23rem]/screen:hidden">Review</span>
            </Button>
          )}
          <span
            aria-current="step"
            className="mx-1 flex items-baseline gap-1.5 font-semibold text-ink min-[375px]:not-first:border-l min-[375px]:not-first:border-rule min-[375px]:not-first:pl-3"
          >
            {step}
            <span className="text-xs font-medium text-muted">{index + 1}/{steps.length}</span>
          </span>
        </nav>
        <nav className="hidden items-center text-sm tracking-tight min-[960px]:flex min-[1200px]:text-[.9375rem]" aria-label="CV progress">
          {steps.map((name, i) => (
            <div key={name} className="flex items-center">
              {i > 0 && <span className={`mx-2 h-px w-6 min-[1200px]:mx-3 min-[1200px]:w-10 ${i <= index ? "bg-cobalt" : "bg-ink/25"}`} />}
              {i < index ? (
                <Button className="gap-2 px-1.5 text-ink" onClick={() => go(name)}>
                  <span className="grid size-5 place-items-center rounded-full bg-cobalt text-white">
                    <Check size={13} strokeWidth={2.5} />
                  </span>
                  {name}
                </Button>
              ) : (
                <span
                  aria-current={i === index ? "step" : undefined}
                  className="flex items-center gap-2.5 px-1.5 font-medium text-muted aria-[current=step]:font-semibold aria-[current=step]:text-cobalt"
                >
                  <span className={`grid size-6 place-items-center rounded-full text-[.8125rem] ${i === index ? "bg-cobalt text-white" : "border border-ink/40"}`}>
                    {i + 1}
                  </span>
                  {name}
                </span>
              )}
            </div>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-1 text-sm @max-[17rem]/screen:flex-wrap @max-[17rem]/screen:gap-0 @max-[17rem]/screen:[&_[role=status]]:whitespace-nowrap @max-[17rem]/screen:[&_[role=status]]:text-[0.7rem] min-[760px]:gap-4 min-[760px]:text-[.9375rem]">
          {status}
          {status && <span className="hidden h-5 w-px bg-rule min-[760px]:block" />}
          <Button className="font-medium text-body" aria-label="Help" aria-haspopup="dialog" onClick={help}>
            <CircleHelp />
            <span className={status ? "max-[760px]:hidden" : "@max-[17rem]/screen:hidden"}>Help</span>
          </Button>
        </div>
      </div>
    </header>
  );
}

export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={twMerge(
        "m-auto max-h-[calc(var(--vh)-24px)] max-w-[calc(100%-24px)] rounded-2xl border border-rule text-inherit shadow-[0_20px_80px_#0c1a7830] backdrop:bg-[#10153570]",
        wide
          ? "w-[1180px] bg-paper px-6 py-4.5 max-[960px]:h-(--vh) max-[960px]:max-h-(--vh) max-[960px]:w-full max-[960px]:max-w-full max-[960px]:rounded-none max-[960px]:p-4 max-[960px]:pt-2"
          : "w-[470px] bg-white p-4 min-[760px]:p-6",
      )}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className={subheading}>{title}</h2>
        <Button onClick={close} aria-label="Close">
          {wide && <span className="hidden min-[480px]:inline">Close</span>}
          <X />
        </Button>
      </div>
      {children}
    </dialog>
  );
}

export function Confirm({
  title,
  message,
  action,
  confirm,
  close,
}: {
  title: string;
  message: string;
  action: string;
  confirm: () => void;
  close: () => void;
}) {
  return (
    <Modal title={title} close={close}>
      <p className="text-muted">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-6">
        <Button onClick={close}>Cancel</Button>
        <Button variant="primary" onClick={confirm}>
          {action}
        </Button>
      </div>
    </Modal>
  );
}

const answers: [string, string, string][] = [
  [
    "pdf-requirements",
    "Which PDFs work best?",
    "Use an unlocked PDF with selectable text, up to 5 MB and 50 pages. Try highlighting your name. If it’s a scan, run text recognition first or export a PDF from the original document.",
  ],
  [
    "file-privacy",
    "What happens to my file?",
    "Our server extracts the text of your PDF, including contact details. Codex sends that text through Egg Proxy to GPT-6.3 Astra for analysis. We save the extracted CV sections on the server. Your browser keeps one draft with the original PDF and your edits. Clear draft removes only that browser copy.",
  ],
  [
    "pdf-layout",
    "Will the layout change?",
    "CV Reflow places your text in an A4 template. Spacing and page breaks may differ from the original. Check the preview in Export before downloading.",
  ],
  [
    "edit-sections",
    "How do I add a section?",
    "In Edit, choose Manage sections. On mobile, open Fields and tap the current section name to find it. Add a custom section or start with a suggestion, then fill in the entries. You can also rename, hide and reorder sections there.",
  ],
  [
    "change-template",
    "Can I change templates after editing?",
    "Yes. Open the template picker in Edit or Export. Your text and the original PDF stay available as you switch layouts.",
  ],
  [
    "try-template",
    "How do I try a template without a PDF?",
    "Open a template and choose Try sample CV. You can edit the example and download it. If you already have a draft, you’ll be asked before replacing it.",
  ],
];

export function Questions() {
  return (
    <div className="@container divide-y divide-rule">
      {answers.map(([id, question, answer]) => (
        <details
          key={id}
          id={id}
          className="group scroll-mt-6 [&::details-content]:grid [&::details-content]:grid-rows-[0fr] [&::details-content]:opacity-0 open:[&::details-content]:grid-rows-[1fr] open:[&::details-content]:opacity-100 motion-safe:[&::details-content]:transition-[grid-template-rows,opacity,content-visibility] motion-safe:[&::details-content]:transition-discrete motion-safe:[&::details-content]:duration-300 motion-safe:[&::details-content]:ease-out"
        >
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 rounded-sm py-3.5 font-[560] tracking-[-.025em] text-body motion-safe:transition-colors group-open:text-cobalt hover:text-cobalt @min-[28rem]:min-h-[76px] @min-[28rem]:text-[1.125rem] [&::-webkit-details-marker]:hidden">
            {question}
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-tint text-ink motion-safe:transition-colors group-open:bg-ink group-open:text-white group-hover:ring-1 group-hover:ring-ink/30">
              <Plus
                size={18}
                className="motion-safe:transition-transform motion-safe:duration-300 group-open:rotate-45"
              />
            </span>
          </summary>
          <div className="min-h-0 overflow-hidden">
            <p className="max-w-[64ch] pb-5 text-[.9375rem] leading-relaxed text-muted @min-[28rem]:pr-11 @min-[28rem]:pb-6 @min-[28rem]:text-base">
              {answer}
            </p>
          </div>
        </details>
      ))}
    </div>
  );
}

export function FileLabel({
  draft,
  className,
}: {
  className?: string;
  draft: Pick<Draft, "file" | "name">;
}) {
  const [details, setDetails] = useState(false);
  const size = draft.file.size;
  const name = shortName(draft.name);
  const extension = /\.pdf$/i.exec(name)?.[0] ?? "";
  return (
    <>
      <Button
        className={twMerge(
          "max-w-full justify-start text-left text-sm leading-[1.35] font-normal tracking-[-0.01em] text-inherit min-[760px]:text-[0.9375rem]",
          className,
        )}
        aria-label={`File details for ${draft.name}`}
        aria-haspopup="dialog"
        title={draft.name}
        onClick={() => setDetails(true)}
      >
        <FileText />
        <span className="flex min-w-0">
          <span className="truncate">{name.slice(0, name.length - extension.length)}</span>
          <span className="shrink-0">{extension}</span>
        </span>
        <small className="shrink-0 whitespace-nowrap">
          {size > 999999 ? `${(size / 1000000).toFixed(2)} MB` : `${Math.ceil(size / 1000)} KB`}
        </small>
      </Button>
      {details && (
        <Modal title="File details" close={() => setDetails(false)}>
          <b>{draft.name}</b>
          <p className="text-muted">{size.toLocaleString("en-US")} bytes</p>
        </Modal>
      )}
    </>
  );
}

export function Switch({
  options,
  buttonWidth,
  active,
  onChange,
}: {
  options: [string, string];
  buttonWidth?: string;
  active: string;
  onChange: (name: string) => void;
}) {
  return (
    <div
      className="flex shrink-0 items-center gap-0.5 rounded-lg bg-tint p-0.5 @max-[21rem]/screen:[&_button]:w-auto! @max-[21rem]/screen:[&_button]:px-[5px] @max-[21rem]/screen:[&_button]:text-[0.78rem]"
    >
      {options.map((name) => (
        <Button
          className={twMerge(
            "w-[86px] rounded-[7px] text-sm tracking-[-0.02em] max-[760px]:w-[68px]",
            buttonWidth,
            "text-ink aria-pressed:bg-ink aria-pressed:font-semibold aria-pressed:text-white",
          )}
          key={name}
          onClick={() => onChange(name)}
          aria-pressed={active === name}
        >
          {name}
        </Button>
      ))}
    </div>
  );
}

export function focusOn(id: string) {
  requestAnimationFrame(() => {
    const element = document.getElementById(id);
    if (!element) return;
    element.focus({ preventScroll: true });
    const dates = element.closest("[data-dates]");
    if (
      dates &&
      element instanceof HTMLInputElement &&
      window.innerWidth < 760 &&
      window.innerHeight < 730
    ) {
      dates.scrollIntoView({ block: "center", inline: "nearest" });
    } else
      element.scrollIntoView({ block: id === "source-notice" ? "start" : "nearest", inline: "nearest" });
  });
}

export function fieldId(id: string, field: string) {
  return `input-${id}-${field.replaceAll(" ", "-")}`;
}
