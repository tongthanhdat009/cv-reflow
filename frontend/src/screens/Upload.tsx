import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  ArrowRight,
  FilePlus2,
  LoaderCircle,
  ScanText,
  Trash2,
  CloudUpload,
} from "lucide-react";
import { type Draft, newDraft, shortName } from "../cv/model";
import { AnalysisFailure, type AnalysisStage, analysisStages } from "../pdf/analysis";
import { templates, type TemplateId } from "../cv/templates";
import type { DraftStatus } from "../useDraft";
import { sampleDraft } from "../cv/sample";
import { Button, Confirm, FileLabel, focusOn } from "../ui";
import {
  deskSerif,
  uploadButton,
  LandingFooter,
  LandingFaq,
  LandingHeader,
} from "./Landing";
import { type Category, TemplateGallery } from "./TemplateGallery";
import { Companies } from "./Companies";
import { LayoutComparison } from "./LayoutComparison";
import { Workflow } from "./Workflow";

async function templateDraft(template: TemplateId) {
  const [{ exampleCV }, { buildPdf }] = await Promise.all([
    import("../cv/profiles"),
    import("../pdf/write"),
  ]);
  const cv = exampleCV(template);
  const { file, pages } = await buildPdf(cv, false, template);
  const name = cv.Contact[0]?.values["Full name"]?.replaceAll(" ", "-") || "Sample";
  return newDraft(`${name}.pdf`, file, pages, cv);
}

const reading = "flex items-center justify-center gap-2.5 text-lg font-[560]";

const stageLabels: Record<AnalysisStage, string> = {
  upload: "Preparing your PDF…",
  extract: "Extracting text…",
  connect: "Starting analysis…",
  analyze: "Analyzing your CV…",
  save: "Saving results…",
};

function AnalysisProgress({ stage }: { stage: AnalysisStage }) {
  const current = analysisStages.indexOf(stage);
  const label = stageLabels[stage];
  return (
    <div className="grid w-full gap-2 pt-0.5 text-left">
      <p role="status" className="text-sm font-medium tracking-tight text-[#10223d]">
        {label}
      </p>
      <div
        role="progressbar"
        aria-label="CV analysis"
        aria-valuemin={1}
        aria-valuemax={analysisStages.length}
        aria-valuenow={current + 1}
        aria-valuetext={`${label} Step ${current + 1} of ${analysisStages.length}`}
        className="flex gap-1.5"
      >
        {analysisStages.map((name, index) => (
          <span
            key={name}
            className={`h-1.5 flex-1 rounded-full motion-safe:transition-colors ${index < current ? "bg-[#184ad9]" : index === current ? "bg-[#4374eb] motion-safe:animate-pulse" : "bg-[#d8e4fa]"}`}
          />
        ))}
      </div>
    </div>
  );
}

type ImportState =
  | { kind: "idle" }
  | { kind: "reading"; file?: File; template?: TemplateId; progress: AnalysisStage }
  | {
      kind: "error";
      file?: File;
      template?: TemplateId;
      reason: string;
      advice: string;
      retryable: boolean;
    }
  | { kind: "confirm-upload"; file: File; template?: TemplateId }
  | { kind: "replace"; next: Draft }
  | { kind: "clear" };

const advice: Record<string, string> = {
  "Choose a PDF file.": "Export the document as a PDF and choose it again.",
  "No selectable text.": "Use text recognition or export a PDF from the original document.",
  "We couldn’t read your CV details.":
    "Upload a CV with selectable text that includes your education, skills or work experience.",
  "This looks like a job posting.":
    "Choose your CV so we can import your experience, education and skills.",
  "We couldn’t identify a CV.":
    "Choose a PDF that describes your education, projects or work history.",
  "Unlock your PDF first.": "Save an unlocked copy and choose it again.",
  "This PDF is too long.": "Choose a shorter PDF with only the pages relevant to your CV.",
};

export interface PdfSelection {
  files: File[];
  template?: TemplateId;
}

interface Props {
  draft: Draft | null;
  status: DraftStatus;
  choose: () => void;
  incoming: PdfSelection | null;
  resume: () => void;
  applyTemplate: (template: TemplateId) => void;
  replace: (draft: Draft | null) => void;
}

export function Upload({ draft, status, choose, incoming, resume, replace, applyTemplate }: Props) {
  const hasDraft = Boolean(draft || status === "corrupt");
  const [state, setState] = useState<ImportState>({ kind: "idle" });
  const [preview, setPreview] = useState<TemplateId>();
  const previewTrigger = useRef("");
  const [category, setCategory] = useState<Category>("All");
  const [drag, setDrag] = useState(false);
  const task = useRef<AbortController | null>(null);
  const previousTrigger = useRef("choose");
  const start = async (
    selection?: File[],
    template?: TemplateId,
    trigger?: string,
    confirmed = false,
  ) => {
    setPreview(undefined);
    task.current?.abort();
    const controller = new AbortController();
    task.current = controller;
    const { signal } = controller;
    const file = selection?.[0];
    previousTrigger.current = trigger ?? (file ? "choose" : "sample");
    function fail(reason: string, detail?: string, retryable = false) {
      setState({
        kind: "error",
        file,
        reason,
        retryable,
        template,
        advice: detail ?? advice[reason] ?? "Save a new copy of the PDF and try again.",
      });
    }
    if (selection && selection.length !== 1)
      return fail("Choose one PDF.", "Drop a single file at a time.");
    if (file && !/\.pdf$/i.test(file.name)) return fail("Choose a PDF file.");
    if (file && file.size > 5_000_000)
      return fail(
        "This file exceeds 5 MB.",
        `${file.size.toLocaleString("en-US")} bytes. Compress the file or export a smaller PDF.`,
      );
    if (file && hasDraft && !confirmed) {
      setState({ kind: "confirm-upload", file, template });
      return;
    }
    setState({
      kind: "reading",
      file,
      template,
      progress: "upload",
    });
    try {
      const next = file
        ? await (await import("../pdf/read")).readPdf(file, signal, (progress) => {
            if (!signal.aborted) setState({ kind: "reading", file, template, progress });
          })
        : template
          ? await templateDraft(template)
          : await sampleDraft();
      if (template) next.template = template;
      if (signal.aborted) return;
      if (!file && hasDraft) setState({ kind: "replace", next });
      else replace(next);
    } catch (error) {
      if (signal.aborted) return;
      if (!file)
        return fail("Couldn’t prepare the sample.", "Check your connection and try again.");
      if (error instanceof AnalysisFailure)
        return fail(
          error.message,
          advice[error.message] ??
            (error.retryable ? "Try again in a moment or choose another PDF." : undefined),
          error.retryable,
        );
      if (error instanceof Error && error.name === "PasswordException")
        return fail("Unlock your PDF first.");
      fail(
        error instanceof Error && Object.hasOwn(advice, error.message)
          ? error.message
          : "We couldn’t read this PDF.",
      );
    }
  };
  const onFiles = useRef(start);
  onFiles.current = (selection, template) =>
    start(
      selection,
      template ?? preview ?? ("template" in state ? state.template : undefined),
      preview ? previewTrigger.current : "choose",
    );
  useEffect(() => {
    if (incoming) void onFiles.current(incoming.files, incoming.template);
  }, [incoming]);
  useEffect(() => {
    function cancelDrag(e: KeyboardEvent) {
      if (e.key === "Escape") setDrag(false);
    }
    window.addEventListener("keydown", cancelDrag);
    return () => {
      task.current?.abort();
      window.removeEventListener("keydown", cancelDrag);
    };
  }, []);
  function cancel() {
    task.current?.abort();
    setState({ kind: "idle" });
    focusOn(previousTrigger.current);
  }
  function drop(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    if (state.kind !== "reading" && e.dataTransfer.files.length)
      void onFiles.current(Array.from(e.dataTransfer.files));
  }
  const busy = state.kind === "reading";
  const failure = state.kind === "error" ? state : undefined;
  const working = busy || !!failure;
  const uploadPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!busy && !failure) return;
    const action = document.getElementById(busy ? "cancel-read" : "choose");
    action?.focus({ preventScroll: true });
    uploadPanel.current?.scrollIntoView({ block: "nearest" });
  }, [busy, failure]);
  return (
    <div className="relative overflow-x-clip bg-[#fffdf7] text-[#0c1a78] [&_:focus-visible]:outline-[#102bea]">
      <LandingHeader>
        <Button
          id="header-sample"
          disabled={busy}
          className="text-[clamp(1rem,1.35vw,1.43rem)] font-[550] text-inherit hover:bg-transparent hover:text-[#102bea] max-[660px]:px-2 max-[660px]:text-sm max-[360px]:px-0"
          onClick={() => void start(undefined, undefined, "header-sample")}
          aria-label="Try a sample CV"
        >
          <span className="max-[660px]:hidden">Try a sample</span>
          <span className="min-[660px]:hidden">Try sample</span>
        </Button>
      </LandingHeader>
      <main>
        <section
          aria-label="Upload PDF"
          className="relative isolate overflow-hidden bg-[#ffda79]"
          onDragOver={(event) => {
            event.preventDefault();
            if (!busy) setDrag(event.dataTransfer.types.includes("Files"));
          }}
          onDragLeave={(event) => {
            if (
              !event.currentTarget.contains(
                event.relatedTarget instanceof Node ? event.relatedTarget : null,
              )
            )
              setDrag(false);
          }}
          onDrop={drop}
        >
          <div className="@container relative left-1/2 grid w-full -translate-x-1/2 grid-rows-[25fr_minmax(min-content,56fr)_19fr] max-[660px]:-mb-[16%] min-[660px]:min-w-[1130px] min-[660px]:grid-rows-[25fr_minmax(min-content,63fr)_12fr]">
            <picture className="pointer-events-none absolute inset-0 -z-10 select-none">
              <source media="(width < 660px)" srcSet="/desk-mobile.webp" />
              <img src="/desk.webp" alt="" fetchPriority="high" className="size-full" />
            </picture>
            <div className="row-start-2 mx-auto flex min-h-[max(322px,86cqw)] w-[72%] max-w-[700px] flex-col justify-center min-[660px]:min-h-[min(35.44cqw,661px)] min-[660px]:w-[39%] min-[660px]:text-center">
              <h1
                className={`${deskSerif} leading-[.95] min-[660px]:text-[min(6.45cqw,7.25rem)] min-[660px]:leading-[1.02] ${working ? "text-[10.5cqw]" : "text-[14.6cqw]"}`}
                id="heading"
                tabIndex={-1}
              >
                Pick up where <span className="min-[660px]:block">you left off.</span>
              </h1>
              {!working && (
                <p className={`mt-[4cqw] mb-[6cqw] text-[max(1rem,4.6cqw)] leading-snug tracking-[-.028em] text-pretty min-[660px]:mt-[min(1.5cqw,28px)] min-[660px]:mb-[min(2.6cqw,48px)] min-[660px]:text-[min(2.06cqw,2.25rem)] ${hasDraft ? "max-[660px]:hidden" : ""}`}>
                  {draft ? "Continue editing your saved CV." : (
                    <>
                      <span className="max-[660px]:hidden">Drop your CV here to start editing.</span>
                      <span className="min-[660px]:hidden">Upload your PDF to edit your CV and download a fresh copy.</span>
                    </>
                  )}
                </p>
              )}
              <div
                ref={uploadPanel}
                className={`relative rounded-xl border-2 border-dashed text-center motion-safe:transition-colors min-[660px]:rounded-[1.2vw] ${
                  drag ? "border-[#102bea] bg-[#e4eaff]" : "border-[#102bea]/85"
                } ${
                  working
                    ? "mt-6 flex flex-col items-center gap-3 p-3 sm:p-6"
                    : hasDraft ? "p-2 max-[660px]:mt-6 sm:p-4" : "grid min-h-[max(154px,45cqw)] place-content-center justify-items-center gap-3 p-3 min-[660px]:min-h-[min(15.6cqw,282px)] min-[660px]:gap-[1.1cqw]"
                }`}
              >
                {state.kind === "reading" ? (
                  <>
                    <div className="flex w-full items-center justify-between gap-2 max-[460px]:flex-col">
                      {state.file ? (
                        <FileLabel
                          className="min-w-0 gap-2.5 text-[.9375rem] font-[550] tracking-tight [&_svg]:size-9 [&_svg]:rounded-[10px] [&_svg]:bg-[#eff6ff] [&_svg]:p-2 [&_svg]:text-[#184ad9]"
                          draft={{ file: state.file, name: state.file.name }}
                        />
                      ) : (
                        <div className="flex items-center gap-2 text-sm font-medium" role="status">
                          <LoaderCircle className="motion-safe:animate-spin" /> Preparing sample CV…
                        </div>
                      )}
                      <Button
                        id="cancel-read"
                        className="shrink-0 rounded-full border border-[#d7e3f4] px-3.5 text-sm text-[#304762]"
                        onClick={cancel}
                      >
                        Cancel
                      </Button>
                    </div>
                    {state.file && <AnalysisProgress stage={state.progress} />}
                  </>
                ) : state.kind === "error" ? (
                  <>
                    {state.file && (
                      <FileLabel
                        className="w-full border-b border-[#d6ddd7] pb-4"
                        draft={{ file: state.file, name: state.file.name }}
                      />
                    )}
                    <div id="file-error" role="alert">
                      <b className={`${reading} text-[#992f1c]`}>
                        <ScanText className="shrink-0" />
                        {state.reason}
                      </b>
                      <p className="mt-3 mb-2.5 text-[#454761]">{state.advice}</p>
                      {state.template && (
                        <p className="text-sm font-medium text-[#184ad9]">
                          {templates[state.template].name} template selected
                        </p>
                      )}
                    </div>
                    {state.retryable && state.file && (
                      <Button
                        variant="primary"
                        className={uploadButton}
                        onClick={() =>
                          state.file && void start([state.file], state.template, "choose", true)
                        }
                      >
                        Retry analysis
                      </Button>
                    )}
                    <Button
                      id="choose"
                      variant={state.retryable ? "secondary" : "primary"}
                      className={`max-[960px]:min-h-[50px] max-[960px]:w-full max-[460px]:px-2 max-[460px]:text-sm ${state.retryable ? "rounded-full border-blue-200 text-[#184ad9]" : uploadButton}`}
                      aria-describedby="file-error"
                      onClick={choose}
                    >
                      <CloudUpload className="max-[460px]:hidden" />
                      Choose another PDF
                    </Button>
                    {draft && <Button onClick={resume}>Return to draft</Button>}
                  </>
                ) : hasDraft ? (
                  <div className="mx-auto w-full max-w-[520px] px-1 text-left sm:px-2">
                    {draft ? (
                      <div className="flex flex-wrap items-center gap-3 py-2.5 md:py-4">
                        <div className="min-w-0 flex-1 basis-[190px]">
                          <FileLabel
                            className="w-full justify-start font-bold [&_svg]:size-6"
                            draft={draft}
                          />
                          <small className="block text-[.8125rem] text-[#475a70]" role="status">
                            {status === "saved"
                              ? `Saved ${new Date(draft.savedAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}`
                              : status === "saving"
                                ? "Saving…"
                                : "Unsaved changes in this tab"}
                          </small>
                        </div>
                        <Button className={`${uploadButton} grow px-4 py-3`} onClick={resume}>
                          Resume draft <ArrowRight size={18} />
                        </Button>
                      </div>
                    ) : (
                      <b className="block py-4 text-[#992f1c]">This draft couldn’t be opened.</b>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-[#0c1a78]/15 pt-1 text-sm max-[420px]:text-[.8125rem] max-[360px]:justify-center">
                      <Button
                        className="gap-1.5 font-semibold text-[#10223d] hover:bg-blue-50 hover:text-[#184ad9]"
                        id="choose"
                        onClick={choose}
                      >
                        <FilePlus2 size={17} className="max-[460px]:hidden" /> Choose another PDF
                      </Button>
                      <Button
                        className="gap-1.5 text-[#813d35]"
                        variant="danger"
                        onClick={() => setState({ kind: "clear" })}
                      >
                        <Trash2 size={16} className="max-[460px]:hidden" /> Clear draft
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <CloudUpload className="size-8 text-[#102bea] min-[660px]:hidden" aria-hidden="true" />
                    <Button
                      id="choose"
                      className={`${uploadButton} min-h-[50px] min-w-[54cqw] rounded-lg px-5 text-[max(1.125rem,4.8cqw)] min-[660px]:min-h-[min(5.5cqw,100px)] min-[660px]:min-w-[min(22.5cqw,400px)] min-[660px]:rounded-[min(1.6cqw,28px)] min-[660px]:text-[min(2.35cqw,2.5rem)]`}
                      aria-describedby="pdf-limit"
                      onClick={choose}
                    >
                      Choose PDF
                    </Button>
                    <p id="pdf-limit" className="text-[max(.8rem,3.45cqw)] tracking-tight min-[660px]:text-[min(1.35cqw,1.5rem)]">
                      Selectable text · Up to 5 MB
                    </p>
                  </>
                )}
                {drag && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-3 rounded-[inherit] bg-[#e4eaff] text-xl font-semibold text-[#102bea] sm:text-2xl">
                    <CloudUpload size={30} /> Drop your PDF here
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
        <Companies />
        <LayoutComparison />
        <TemplateGallery
          category={category}
          onCategoryChange={setCategory}
          disabled={state.kind === "reading"}
          selected={draft?.template}
          preview={preview}
          onPreview={(id) => {
            if (id && !preview) previewTrigger.current = `preview-${id}`;
            setPreview(id);
          }}
          onChoose={choose}
          onSample={(id) => void start(undefined, id, previewTrigger.current)}
          apply={draft ? applyTemplate : undefined}
        />
        <Workflow
          trySample={() => void start(undefined, undefined, "guide-sample")}
          disabled={state.kind === "reading"}
        />
        <LandingFaq />
        {state.kind === "confirm-upload" && (
          <Confirm
            title="Replace your draft?"
            message={`We’ll upload ${shortName(state.file.name)} for analysis with GPT-6.3 Astra via Egg Proxy. Your draft will be replaced when the results are ready.`}
            action="Analyze PDF"
            close={cancel}
            confirm={() => void start([state.file], state.template, previousTrigger.current, true)}
          />
        )}
        {state.kind === "replace" && (
          <Confirm
            title="Replace your draft?"
            message={`Opening ${shortName(state.next.name)} will replace your saved PDF and edits.`}
            action="Replace draft"
            close={cancel}
            confirm={() => replace(state.next)}
          />
        )}
        {state.kind === "clear" && (
          <Confirm
            title="Clear this draft?"
            message="This removes your original PDF and edits from this browser."
            action="Clear draft"
            close={() => setState({ kind: "idle" })}
            confirm={() => {
              setState({ kind: "idle" });
              replace(null);
              focusOn("choose");
            }}
          />
        )}
      </main>
      <LandingFooter choose={choose} disabled={busy} />
    </div>
  );
}
