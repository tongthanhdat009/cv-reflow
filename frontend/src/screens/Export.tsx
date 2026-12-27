import { useEffect, useEffectEvent, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  ListTree,
  Pencil,
  SlidersHorizontal,
} from "lucide-react";
import { changesSinceImport } from "../cv/changes";
import { applyLayout, fixLabel, issues, kindOf, plural, shortName } from "../cv/model";
import { ManageSections } from "./ManageSections";
import { Viewer } from "../pdf/Viewer";
import { usePreview } from "../pdf/usePreview";
import { backButton, bottomBar, heading, notice, pageTitle, scrollPage } from "../layout";
import { Button, focusOn, icons } from "../ui";
import { Sources, type Workspace } from "./Sources";
import { TemplatePicker } from "./TemplatePicker";

export function Export(props: Workspace & { back: () => void }) {
  const { draft, edit, back, sources } = props;
  const problems = issues(draft.cv);
  const problem = problems[0];
  const preview = usePreview(draft, "Export", !!problem && problem.kind !== "check");
  const [show, setShow] = useState(true);
  const [managing, setManaging] = useState(false);
  const [list, setList] = useState(false);
  const [feedback, setFeedback] = useState("");
  const changes = changesSinceImport(draft.imported, draft.cv);
  const filename = `${draft.name.replace(/\.pdf$/i, "")}-CV.pdf`;
  const missing = sources.source;
  const count = plural(changes.length, "change");
  const splitPreview = list
    ? ""
    : "min-[560px]:max-[960px]:landscape:grid! min-[560px]:max-[960px]:landscape:grid-cols-[minmax(13rem,32%)_minmax(0,1fr)] min-[560px]:max-[960px]:landscape:grid-rows-[auto_auto_minmax(0,1fr)] min-[560px]:max-[960px]:landscape:gap-x-3 min-[560px]:max-[960px]:landscape:py-2";
  const blocked = missing || problem || preview.glyphMessage;
  const focusBlocker = useEffectEvent(() => {
    if (missing) focusOn("source-notice");
    else if (problem) focusOn("export-issue");
  });
  useEffect(() => {
    focusBlocker();
  }, []);
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(""), 3000);
    return () => clearTimeout(timer);
  }, [feedback]);
  function download() {
    if (missing) {
      if (missing.text) focusOn("source-notice");
      else preview.open("PDF", missing.page);
    } else if (problem) edit(problem);
    else if (preview.glyphMessage) back();
    else if (preview.failed) preview.retry();
    else if (preview.ready) {
      const fileURL = URL.createObjectURL(preview.ready.file);
      const a = document.createElement("a");
      a.href = fileURL;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(fileURL), 60000);
      setFeedback("Download started");
    }
  }
  function downloadLabel() {
    if (missing) return missing.text ? "Review missing line" : "Review page";
    if (problem) return problem.kind === "check" ? "Check date" : fixLabel(problems);
    if (preview.glyphMessage) return "Edit CV";
    if (preview.failed) return "Retry";
    if (!preview.ready) return "Preparing PDF…";
    return preview.original ? "Download edited PDF" : "Download PDF";
  }
  const button = (
    <Button
      variant="primary"
      data-next-action
      className="w-full max-[960px]:flex-1 max-[960px]:px-2.5 min-[960px]:min-h-14 min-[960px]:text-lg"
      disabled={!blocked && !preview.failed && !preview.ready}
      onClick={download}
    >
      {!blocked && !preview.failed && <Download size={20} />}
      {downloadLabel()}
      {(blocked || preview.failed) && <ArrowRight />}
    </Button>
  );
  const info = (
    <div className="flex min-w-0 items-center gap-3.5">
      <FileText className="size-9 text-ink max-[960px]:hidden" />
      <div className="min-w-0">
        <b
          className="block leading-tight tracking-[-0.035em] text-ink min-[960px]:font-display min-[960px]:text-[clamp(1.5rem,2.1vw,2rem)]"
          title={filename}
        >
          {shortName(filename)}
        </b>
        {list && feedback && (
          <small
            aria-hidden="true"
            className="mt-0.5 block text-[0.8125rem] text-cobalt min-[960px]:hidden"
          >
            {feedback}
          </small>
        )}
        <small
          className={`mt-0.5 block text-muted max-[960px]:text-[0.8125rem] min-[960px]:text-base ${list && feedback ? "max-[960px]:hidden" : ""}`}
        >
          {preview.original ? `Original · ${plural(preview.pages, "page")}` : "A4 · Single column"}
          {preview.ready &&
            (preview.original
              ? ` / Edited · ${plural(preview.ready.pages, "page")}`
              : ` · ${plural(preview.ready.pages, "page")}`)}
        </small>
      </div>
    </div>
  );
  const changeList = (
    <div id="export-changes" className={list ? "" : "max-[960px]:hidden"}>
      {!changes.length && <p className="pt-2 pb-4 text-muted">No edits since import.</p>}
      {changes.map((change) => {
        const Icon = change.pageSettings
          ? SlidersHorizontal
          : change.manage
            ? ListTree
            : icons[kindOf(change.section)];
        return (
          <section
            className="border-rule pb-5 not-first:border-t not-first:pt-3 max-[960px]:text-sm"
            key={change.key}
          >
            <div className="flex min-h-11 items-center gap-2.5 text-ink">
              <Icon size={20} aria-hidden="true" />
              <b className="mr-auto min-w-0 leading-snug tracking-tight">{change.label}</b>
              {!change.removed && !change.pageSettings && (
                <Button
                  className="shrink-0 focus-visible:-outline-offset-3! max-[960px]:scroll-mt-24"
                  aria-label={`Edit ${change.label.replace(change.field, change.field.toLowerCase()).replace(" · ", " at ")}`}
                  onClick={() => (change.manage ? setManaging(true) : edit(change))}
                >
                  <Pencil />
                </Button>
              )}
            </div>
            <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-3 leading-relaxed min-[1200px]:ml-7.5 [&_dt]:rounded [&_dt]:px-2 [&_dt]:py-0.5 [&_dt]:text-center [&_dt]:text-sm [&_dt]:font-medium [&_dd]:whitespace-pre-wrap">
              <dt className="bg-[#eeedf0]">Before</dt>
              <dd className="text-muted">{change.before || "Missing on import"}</dd>
              <dt className="bg-marker text-ink">After</dt>
              <dd>
                <span className="rounded-sm bg-marker/60 box-decoration-clone px-1 py-0.5">
                  {change.after || "Removed"}
                </span>
              </dd>
            </dl>
          </section>
        );
      })}
    </div>
  );
  return (
    <>
      <main className={`${scrollPage} bg-paper max-[960px]:flex max-[960px]:flex-col ${splitPreview}`}>
        <div className={`${pageTitle} shrink-0 flex-wrap min-[960px]:gap-7`}>
          <h1
            className={`${heading} max-[960px]:mr-auto max-[760px]:text-[1.5625rem] @max-[21rem]/screen:text-[1.375rem] min-[560px]:max-[960px]:landscape:sr-only`}
            id="heading"
            tabIndex={-1}
          >
            <span className="relative isolate after:absolute after:inset-x-0 after:bottom-[16%] after:-z-10 after:h-[35%] after:-rotate-1 after:rounded-sm after:bg-marker">
              Preview<span className="@max-[28rem]/screen:sr-only"> your PDF</span>
            </span>
          </h1>
          <TemplatePicker
            value={draft.template}
            onSelect={(template) => {
              if (template !== draft.template) props.update({ template });
              setList(false);
              preview.setOriginal(false);
            }}
          />
          <Button
            className={`${backButton} max-[960px]:hidden before:mr-4 before:h-6 before:w-px before:bg-rule`}
            onClick={back}
          >
            <ArrowLeft />
            Back to edit
          </Button>
          <Button
            className="text-sm text-ink min-[960px]:hidden"
            aria-haspopup="dialog"
            onClick={() => preview.open("Text")}
          >
            <BookOpen className="@max-[21rem]/screen:hidden min-[560px]:max-[960px]:landscape:hidden" />
            Read text
          </Button>
        </div>
        <div className={`flex flex-auto flex-col max-[960px]:gap-2 max-[960px]:pb-2 max-[960px]:[reading-flow:flex-visual] min-[960px]:grid min-[960px]:h-[max(440px,var(--vh)-140px)] min-[960px]:grid-cols-[minmax(0,1fr)_minmax(340px,36%)] ${list ? "" : "min-[560px]:max-[960px]:landscape:contents"}`}>
          <Viewer preview={preview} mode="Export" hideMobile={list} />
          <div className="contents min-[960px]:flex min-[960px]:min-h-0 min-[960px]:flex-col min-[960px]:border-l min-[960px]:border-rule">
            <div
              aria-hidden="true"
              className="hidden h-[clamp(68px,15vh,188px)] -scale-x-100 bg-[url('/desk-envelope.webp')] bg-size-[250%_auto] bg-left min-[960px]:block"
            />
            <div className="flex shrink-0 items-center justify-between gap-3 border-rule max-[960px]:sticky @max-[21rem]/screen:static! @max-[21rem]/screen:flex-wrap @max-[21rem]/screen:gap-1 max-[960px]:top-0 max-[960px]:z-2 max-[960px]:-order-1 max-[960px]:rounded-lg max-[960px]:border max-[960px]:bg-white max-[960px]:px-3 max-[960px]:py-1 min-[560px]:max-[960px]:landscape:flex-wrap min-[560px]:max-[960px]:landscape:gap-1 min-[560px]:max-[960px]:landscape:static min-[960px]:p-5 min-[1200px]:p-7">
              {info}
              <Button
                className="shrink-0 gap-1 text-sm whitespace-nowrap min-[960px]:hidden"
                aria-controls="export-changes"
                aria-expanded={list}
                onClick={() => {
                  setFeedback("");
                  setList(!list);
                }}
              >
                {list ? (
                  <>
                    <FileText />
                    Show PDF
                  </>
                ) : (
                  <>
                    {count}
                    <ChevronDown />
                  </>
                )}
              </Button>
            </div>
            <div className="mx-5 shrink-0 border-b border-rule pb-5 max-[960px]:hidden min-[1200px]:mx-7 min-[1200px]:pb-7">
              {button}
            </div>
            <div
              className={`min-w-0 max-[960px]:-order-1 max-[960px]:rounded-lg max-[960px]:border max-[960px]:border-rule max-[960px]:bg-white max-[960px]:px-3 max-[960px]:py-2.5 min-[960px]:flex-1 min-[960px]:overflow-auto min-[960px]:px-5 min-[960px]:py-4 min-[960px]:[scrollbar-width:thin] min-[1200px]:px-7 min-[1200px]:py-5 ${list || draft.pending.length || problem || preview.failed ? "" : "max-[960px]:hidden"}`}
            >
              <Sources {...props} preview={preview} />
              {problem && (
                <div id="export-issue" tabIndex={-1} className={`${notice} max-[960px]:scroll-mt-24`}>
                  {problem.kind === "check"
                    ? "Check the missing end date before downloading."
                    : problem.message}
                </div>
              )}
              {preview.failed && (
                <p role="alert" className="text-[#992f1c]">
                  {preview.glyphMessage ?? "Couldn’t prepare your PDF. Try again."}
                </p>
              )}
              <div
                className={`mb-2 flex flex-wrap items-center justify-between gap-x-2 text-ink max-[960px]:border-b max-[960px]:border-rule max-[960px]:pb-2 ${list ? "" : "max-[960px]:hidden"}`}
              >
                <h2 className="font-display text-[clamp(1.3rem,1.75vw,1.875rem)] leading-tight font-semibold tracking-[-.045em] max-[960px]:hidden">
                  Changes since import
                </h2>
                <b className="min-[960px]:hidden">{count} since import</b>
                <Button
                  className="shrink-0 text-sm focus-visible:-outline-offset-3! max-[960px]:hidden"
                  aria-controls="export-changes"
                  aria-expanded={show}
                  onClick={() => setShow(!show)}
                >
                  {count}
                  {show ? <ChevronUp /> : <ChevronDown />}
                </Button>
              </div>
              <div className={show ? "" : "min-[960px]:hidden"}>{changeList}</div>
            </div>
          </div>
        </div>
        <div
          role="status"
          className={
            feedback
              ? `fixed bottom-[90px] left-1/2 z-10 -translate-x-1/2 rounded-lg bg-ink px-4.5 py-3 text-white ${list ? "max-[960px]:sr-only" : ""}`
              : "sr-only top-0 left-0"
          }
        >
          {feedback || (list ? `${count} since import` : show ? count : "Changes collapsed")}
        </div>
      </main>
      {managing && (
        <ManageSections
          cv={draft.cv}
          close={() => setManaging(false)}
          apply={(items, open) => {
            const next = applyLayout(draft, items, open);
            setManaging(false);
            props.update(next);
            if (next.step === "Edit") edit(next.position);
            else preview.setOriginal(false);
          }}
        />
      )}
      <footer className={`${bottomBar} min-[560px]:landscape:min-h-14 min-[560px]:landscape:pt-1 min-[560px]:landscape:pb-[calc(4px+env(safe-area-inset-bottom))]`}>
        <Button className={backButton} onClick={back}>
          <ArrowLeft />
          Edit
        </Button>
        {button}
      </footer>
    </>
  );
}
