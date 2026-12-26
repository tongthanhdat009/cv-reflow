import { twMerge } from "tailwind-merge";
import { subheading, workspace } from "./layout";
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
  default: "text-[#095943] hover:bg-[#e8f0e9] hover:text-[#033629]",
  primary: "min-h-12 gap-3 bg-[#095943] px-5 py-2.5 font-[650] text-white hover:bg-[#064332]",
  secondary: "border border-[#095943] bg-white px-3 py-2 text-[#095943] hover:bg-[#e8f0e9]",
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
      className="size-[44px] shrink-0 bg-[#e5f4eb]"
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

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <img
      src="/cv-reflow-logo.svg"
      alt="CV Reflow"
      width={149}
      height={44}
      className={`h-auto w-32 shrink-0 min-[760px]:w-[149px] @max-[19rem]/screen:w-27 ${inverse ? "brightness-65 hue-rotate-180 invert" : ""}`}
    />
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
  const dimensions = step === "Export" ? workspace : "w-full px-4 min-[760px]:px-6 min-[1200px]:px-8";
  return (
    <header className="shrink-0 border-b border-[#dce5df] bg-white">
      <div
        className={`${dimensions} grid min-h-13 grid-cols-[auto_1fr_auto] items-center max-[760px]:px-2 min-[960px]:min-h-[68px] min-[960px]:grid-cols-[1fr_auto_1fr] min-[960px]:[@media(max-height:820px)]:min-h-14`}
      >
        <a
          href="#upload"
          aria-label="CV Reflow home"
          className="inline-flex min-h-11 min-w-11 items-center justify-center justify-self-start rounded-md motion-safe:transition-opacity hover:opacity-80"
        >
          <img src="/cv-reflow-icon.svg" alt="" className="size-8 min-[760px]:hidden" />
          <span className="max-[760px]:hidden"><Brand /></span>
        </a>
        <nav className="flex min-w-0 items-center gap-1 text-sm min-[760px]:ml-3 min-[960px]:hidden" aria-label="CV progress">
          {step === "Edit" && (
            <Button className="gap-1 text-[#476054] min-[375px]:mr-1 min-[375px]:px-1" onClick={() => go("Review")} aria-label="Review">
              <ChevronLeft size={17} />
              <span className="max-[375px]:hidden @max-[23rem]/screen:hidden">Review</span>
            </Button>
          )}
          <span
            aria-current="step"
            className="mx-1 flex items-baseline gap-1.5 font-semibold text-[#103e32] min-[375px]:not-first:border-l min-[375px]:not-first:border-[#d6e3db] min-[375px]:not-first:pl-3"
          >
            {step}
            <span className="text-xs font-medium text-[#52625d]">{index + 1}/{steps.length}</span>
          </span>
        </nav>
        <nav className="hidden min-[960px]:flex" aria-label="CV progress">
          {steps.map((name, i) => {
            const active = i === index;
            return (
              <div
                key={name}
                className="flex items-center text-sm tracking-[-0.015em] whitespace-nowrap text-[#52625d]"
                aria-current={active ? "step" : undefined}
              >
                {i < index ? (
                  <Button
                    className="w-full gap-1 font-medium @max-[22rem]/screen:gap-0.5 @min-[59rem]/screen:gap-2"
                    onClick={() => go(name)}
                  >
                    <span className="grid place-items-center rounded-full text-[#095943] @min-[59rem]/screen:size-6 @min-[59rem]/screen:bg-[#dcf5e7]">
                      <Check size={15} />
                    </span>
                    {name}
                  </Button>
                ) : (
                  <span
                    className={`flex min-h-[44px] items-center justify-center gap-[9px] ${active ? "font-[650] text-[#095943]" : ""}`}
                  >
                    <span
                      className={`hidden size-6 place-items-center rounded-full text-[0.8125rem] @min-[59rem]/screen:grid ${active ? "bg-[#095943] text-white ring-4 ring-[#e5f5ed]" : "bg-[#eef2ef]"}`}
                    >
                      {i + 1}
                    </span>
                    {name}
                  </span>
                )}
                {i < steps.length - 1 && (
                  <span
                    className={`mx-3 hidden h-px w-5 shrink-0 @min-[59rem]/screen:block min-[1200px]:mx-4 min-[1200px]:w-9 ${i < index ? "bg-[#68ac94]" : "bg-[#d4dfd8]"}`}
                  />
                )}
              </div>
            );
          })}
        </nav>
        <div className="flex items-center justify-end gap-1 text-sm @max-[17rem]/screen:flex-wrap @max-[17rem]/screen:gap-0 @max-[17rem]/screen:[&_[role=status]]:whitespace-nowrap @max-[17rem]/screen:[&_[role=status]]:text-[0.7rem] min-[760px]:gap-3 min-[760px]:text-[0.9375rem] min-[1200px]:gap-6">
          {status}
          <Button className="font-normal text-inherit" aria-label="Help" aria-haspopup="dialog" onClick={help}>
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
        "m-auto max-h-[calc(var(--vh)-24px)] max-w-[calc(100%-24px)] rounded-2xl border border-[#d6ddd7] text-inherit shadow-[0_20px_80px_#162d2730] backdrop:bg-[#102b2560]",
        wide
          ? "w-[1180px] bg-[#f7f8f4] px-6 py-4.5 max-[960px]:h-(--vh) max-[960px]:max-h-(--vh) max-[960px]:w-full max-[960px]:max-w-full max-[960px]:rounded-none max-[960px]:p-4 max-[960px]:pt-2"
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
      <p className="text-[#52625d]">{message}</p>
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
    "Use a PDF up to 5 MB with selectable text. Try highlighting your name. If it’s a scan, run text recognition first or export a PDF from the original document.",
  ],
  [
    "file-privacy",
    "What happens to my file?",
    "Our server reads your PDF and sends its text to NVIDIA NIM through Codex. We save the extracted CV sections on the server. Your browser keeps one draft with the original PDF and your edits. Clear draft removes only that browser copy.",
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
    <div className="@container divide-y divide-[#d3e2d9]">
      {answers.map(([id, question, answer]) => (
        <details
          key={id}
          id={id}
          className="group scroll-mt-6 [&::details-content]:grid [&::details-content]:grid-rows-[0fr] [&::details-content]:opacity-0 open:[&::details-content]:grid-rows-[1fr] open:[&::details-content]:opacity-100 motion-safe:[&::details-content]:transition-[grid-template-rows,opacity,content-visibility] motion-safe:[&::details-content]:transition-discrete motion-safe:[&::details-content]:duration-300 motion-safe:[&::details-content]:ease-out"
        >
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 rounded-sm py-3.5 font-[560] tracking-[-.025em] text-[#153a30] motion-safe:transition-colors group-open:text-[#087654] hover:text-[#087654] @min-[28rem]:min-h-[76px] @min-[28rem]:text-[1.125rem] [&::-webkit-details-marker]:hidden">
            {question}
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#e3efe7] text-[#095943] motion-safe:transition-colors group-open:bg-[#095943] group-open:text-white group-hover:ring-1 group-hover:ring-[#095943]/30">
              <Plus
                size={18}
                className="motion-safe:transition-transform motion-safe:duration-300 group-open:rotate-45"
              />
            </span>
          </summary>
          <div className="min-h-0 overflow-hidden">
            <p className="max-w-[64ch] pb-5 text-[.9375rem] leading-relaxed text-[#486057] @min-[28rem]:pr-11 @min-[28rem]:pb-6 @min-[28rem]:text-base">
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
          <p className="text-[#52625d]">{size.toLocaleString("en-US")} bytes</p>
        </Modal>
      )}
    </>
  );
}

export function Switch({
  options,
  studio = false,
  buttonWidth,
  active,
  onChange,
}: {
  options: [string, string];
  studio?: boolean;
  buttonWidth?: string;
  active: string;
  onChange: (name: string) => void;
}) {
  return (
    <div
      className={`flex shrink-0 items-center gap-0.5 rounded-[9px] @max-[21rem]/screen:[&_button]:w-auto! @max-[21rem]/screen:[&_button]:px-[5px] @max-[21rem]/screen:[&_button]:text-[0.78rem] p-[3px] ${studio ? "rounded-[10px] bg-[#0a3028] p-0" : "bg-[#edf1ed]"}`}
    >
      {options.map((name) => (
        <Button
          className={twMerge(
            "w-[86px] rounded-[7px] text-sm tracking-[-0.02em] max-[760px]:w-[68px]",
            buttonWidth,
            studio
              ? "rounded-[10px] text-white aria-pressed:bg-[#c0f2d5]! aria-pressed:font-semibold aria-pressed:text-[#103e32]!"
              : "text-[#162d27] aria-pressed:bg-[#095943] aria-pressed:font-semibold aria-pressed:text-white",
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
