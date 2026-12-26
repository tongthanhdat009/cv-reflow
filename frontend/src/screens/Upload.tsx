import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  LoaderCircle,
  ScanText,
  Trash2,
  Upload as UploadIcon,
} from "lucide-react";
import { type Draft, newDraft, shortName } from "../cv/model";
import { AnalysisFailure, type AnalysisStage, analysisStages } from "../pdf/analysis";
import { templateIds, templates, type TemplateId } from "../cv/templates";
import type { DraftStatus } from "../useDraft";
import { sampleDraft } from "../cv/sample";
import { Button, Confirm, FileLabel, focusOn } from "../ui";
import { Companies } from "./Companies";
import {
  BrowseButton,
  FeaturedTemplates,
  LandingFooter,
  LandingFaq,
  LandingHeader,
  landingWidth,
  scrollToSection,
} from "./Landing";
import { type Category, TemplateGallery } from "./TemplateGallery";
import { Testimonials } from "./Testimonials";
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
      <p role="status" className="text-sm font-medium tracking-tight text-[#113c30]">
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
            className={`h-1.5 flex-1 rounded-full motion-safe:transition-colors ${index < current ? "bg-[#087654]" : index === current ? "bg-[#22ac7b] motion-safe:animate-pulse" : "bg-[#dcebe2]"}`}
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
  "We couldn’t identify a CV.": "Choose a PDF that describes your education, projects or work history.",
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
      focusOn("choose");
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
    focusOn("cancel-read");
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
      if (!file) return fail("Couldn’t prepare the sample.", "Check your connection and try again.");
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
    if (e.dataTransfer.files.length) void onFiles.current(Array.from(e.dataTransfer.files));
  }
  const working = state.kind === "reading" || state.kind === "error";
  const mobileSample = (
    <Button
      className="gap-1 text-sm font-semibold min-[540px]:hidden"
      disabled={state.kind === "reading"}
      id="sample"
      onClick={() => void start()}
    >
      Try a sample CV
      <ArrowUpRight size={16} />
    </Button>
  );
  return (
    <>
      <LandingHeader>
        <Button
          id="header-sample"
          disabled={state.kind === "reading"}
          className="gap-2 rounded-full border border-[#bbcfc3] bg-white px-5 text-[0.9375rem] font-[570] text-[#143d31]"
          onClick={() => (draft ? resume() : void start(undefined, undefined, "header-sample"))}
        >
          {draft ? "Resume draft" : "Try a sample CV"} <ArrowUpRight size={17} />
        </Button>
      </LandingHeader>
      <main className="bg-white">
        <section
          aria-label="Upload PDF"
          className="relative isolate overflow-hidden border-b border-[#d8e6dd] bg-[#f5faf5] bg-[radial-gradient(ellipse_52%_105%_at_76%_68%,#cff3df,transparent)] max-[900px]:bg-[radial-gradient(ellipse_88%_50%_at_50%_83%,#cff3df,transparent)]"
          onDragOver={(event) => {
            event.preventDefault();
            setDrag(event.dataTransfer.types.includes("Files"));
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
          {drag && (
            <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-[inherit] border-2 border-[#095943] bg-[#e6f2ea] font-semibold text-[#095943]">
              Drop your PDF here
            </div>
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(#3e866e40_1px,transparent_1px)] bg-size-[17px_17px] mask-[linear-gradient(to_right,transparent_36%,black_70%)] max-[900px]:mask-[linear-gradient(to_bottom,transparent_35%,black_88%)]"
          />
          <div
            className={`${landingWidth} grid items-center justify-center gap-0 max-[900px]:max-w-[650px] min-[900px]:grid-cols-[49%_51%]`}
          >
            <div className="relative z-1 min-w-0 pt-6 max-[900px]:text-center min-[540px]:pt-12 min-[900px]:pt-10 min-[900px]:pb-8">
              <h1
                className="text-[clamp(2.375rem,12vw,4.75rem)] leading-[1.05] font-[640] tracking-[-.061em] text-[#0c3027] min-[900px]:text-[clamp(3.25rem,5.75vw,5.125rem)]"
                id="heading"
                tabIndex={-1}
              >
                Tailor your CV
                <br />
                <em className="font-[Spectral,Georgia,serif] text-[1.115em] leading-[1] font-semibold tracking-[-.062em] text-[#086848]">
                  to the{" "}
                  <span className="relative inline-block after:absolute after:inset-x-0 after:bottom-[.05em] after:-z-1 after:h-[.105em] after:-rotate-2 after:rounded-[90%_30%_70%_45%] after:bg-[#a2e7bd]">
                    role.
                  </span>
                </em>
              </h1>
              <p className="mt-3 mb-5 max-w-[490px] tracking-[-.015em] text-[#405c51] max-[540px]:text-balance max-[900px]:mx-auto min-[540px]:mt-4 min-[540px]:mb-6 min-[540px]:text-lg min-[540px]:leading-[1.55] min-[900px]:mt-5 min-[900px]:mb-7 min-[1200px]:text-xl">
                Upload a PDF,{" "}
                <span className="min-[540px]:hidden">reorder your experience</span>
                <span className="max-[540px]:hidden">put your most relevant experience first</span>{" "}
                and choose from {templateIds.length} CV templates.
              </p>
              <div
                className={
                  working
                    ? "mx-auto flex max-w-[480px] flex-col items-center justify-center gap-3 rounded-2xl border border-[#c9dbd0] bg-white px-5 py-5 text-center shadow-sm min-[900px]:ml-0"
                    : ""
                }
              >
                {state.kind === "reading" ? (
                  <>
                    <div className="flex w-full items-center justify-between gap-2">
                      {state.file ? (
                        <FileLabel
                          className="min-w-0 gap-2.5 text-[.9375rem] font-[550] tracking-tight [&_svg]:size-9 [&_svg]:rounded-[10px] [&_svg]:bg-[#e6f4ec] [&_svg]:p-2 [&_svg]:text-[#087654]"
                          draft={{ file: state.file, name: state.file.name }}
                        />
                      ) : (
                        <div className="flex items-center gap-2 text-sm font-medium" role="status">
                          <LoaderCircle className="motion-safe:animate-spin" /> Preparing sample CV…
                        </div>
                      )}
                      <Button
                        id="cancel-read"
                        className="shrink-0 rounded-full border border-[#d2e0d8] px-3.5 text-sm text-[#39594d]"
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
                      <p className="mt-3 mb-2.5 text-[#52625d]">{state.advice}</p>
                      {state.template && (
                        <p className="text-sm font-medium text-[#095943]">
                          {templates[state.template].name} template selected
                        </p>
                      )}
                    </div>
                    {state.retryable && state.file && (
                      <Button
                        variant="primary"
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
                      className="max-[960px]:min-h-[50px] max-[960px]:w-full"
                      aria-describedby="file-error"
                      onClick={choose}
                    >
                      <UploadIcon />
                      Choose another PDF
                    </Button>
                    {draft && <Button onClick={resume}>Return to draft</Button>}
                  </>
                ) : hasDraft ? (
                  <div className="mx-auto w-full max-w-[493px] rounded-2xl border border-[#c7dcd0] bg-white px-4 pt-4 text-left shadow-[0_3px_4px_#14302204,0_9px_24px_#0d35270a] min-[540px]:px-5 min-[540px]:pt-5 min-[900px]:ml-0">
                    {draft ? (
                      <div className="flex items-center gap-x-3 gap-y-3 border-b border-[#e0ebe4] pb-4 max-[510px]:flex-wrap">
                        <div className="min-w-0 flex-1 max-[510px]:basis-full">
                          <FileLabel
                            className="w-full justify-start font-semibold tracking-tight [&_svg]:size-6 [&_svg]:text-[#087654]"
                            draft={draft}
                          />
                          <small
                            className="block text-[.8125rem] tracking-[-.01em] text-[#51665c]"
                            role="status"
                          >
                            {status === "saved"
                              ? `Saved ${new Date(draft.savedAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}`
                              : status === "saving"
                                ? "Saving…"
                                : "Unsaved changes in this tab"}
                          </small>
                        </div>
                        <Button
                          variant="primary"
                          className="gap-2 rounded-[10px] bg-[#087654] text-[.9375rem] hover:bg-[#055d42] max-[510px]:w-full"
                          onClick={resume}
                        >
                          Resume draft <ArrowRight size={17} />
                        </Button>
                      </div>
                    ) : (
                      <b className="text-[#992f1c]">This draft couldn’t be opened.</b>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-x-1 py-1 text-sm">
                      <Button className="gap-1.5" id="choose" onClick={choose}>
                        <UploadIcon size={16} className="max-[380px]:hidden" /> Choose another PDF
                      </Button>
                      <Button
                        className="gap-1.5 text-[#70534e] hover:text-[#992f1c]"
                        variant="danger"
                        onClick={() => setState({ kind: "clear" })}
                      >
                        <Trash2 size={15} className="max-[380px]:hidden" /> Clear draft
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 items-center gap-2 min-[540px]:flex min-[540px]:flex-wrap min-[540px]:gap-3 max-[900px]:justify-center">
                    <Button
                      id="choose"
                      variant="primary"
                      className="col-span-full min-h-13 gap-2.5 rounded-[11px] bg-[#087654] px-6 font-semibold hover:bg-[#055d42] min-[540px]:min-h-14 min-[1100px]:px-7 min-[1100px]:text-[1.0625rem]"
                      onClick={choose}
                    >
                      <UploadIcon size={20} strokeWidth={2.1} />
                      Choose PDF
                    </Button>
                    <BrowseButton />
                    {mobileSample}
                  </div>
                )}
              </div>
              {state.kind !== "reading" && (
                <p className="mt-1 max-w-[493px] text-[.8125rem] leading-relaxed tracking-[-.005em] text-[#486457] max-[900px]:mx-auto min-[540px]:mt-3">
                  <span className="max-[900px]:hidden">Or drop a file here · </span>Selectable text · PDF
                  up to 5 MB
                  <br />
                  Codex analyzes your CV via NVIDIA NIM.{" "}
                  <button
                    type="button"
                    className="inline-flex min-h-11 cursor-pointer items-center rounded-sm font-semibold text-[#095943] underline underline-offset-2"
                    onClick={() => scrollToSection("file-privacy")}
                  >
                    File privacy
                  </button>
                </p>
              )}
              {(working || hasDraft) && mobileSample}
            </div>
            <FeaturedTemplates
              disabled={state.kind === "reading"}
              preview={(id) => {
                previewTrigger.current = `featured-${id}`;
                setCategory("All");
                setPreview(id);
              }}
            />
          </div>
        </section>
        <Companies />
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
        <Testimonials />
        <LandingFaq disabled={state.kind === "reading"} />
        {state.kind === "confirm-upload" && (
          <Confirm
            title="Replace your draft?"
            message={`We’ll upload ${shortName(state.file.name)} for analysis with Codex via NVIDIA NIM. Your draft will be replaced when the results are ready.`}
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
      <LandingFooter
        browse={(group) => {
          setCategory(group);
          scrollToSection("templates");
        }}
        choose={choose}
        trySample={() => void start(undefined, undefined, "footer-sample")}
        resume={draft ? resume : undefined}
        disabled={state.kind === "reading"}
      />
    </>
  );
}
