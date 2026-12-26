import { useEffect, useEffectEvent, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Pencil,
} from "lucide-react";
import { changesSinceImport } from "../cv/changes";
import { applyLayout, fixLabel, issues, plural, shortName } from "../cv/model";
import { ManageSections } from "./ManageSections";
import { Viewer } from "../pdf/Viewer";
import { usePreview } from "../pdf/usePreview";
import { backButton, bottomBar, heading, notice, pageTitle, panel, scrollPage } from "../layout";
import { Button, focusOn } from "../ui";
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
      className="w-full max-[960px]:flex-1 max-[960px]:px-2.5"
      disabled={!blocked && !preview.failed && !preview.ready}
      onClick={download}
    >
      {downloadLabel()} {blocked ? <ArrowRight /> : <Download />}
    </Button>
  );
  const info = (
    <div className="flex min-w-0 items-center gap-3.5">
      <FileText className="size-6 text-[#095943] max-[960px]:hidden" />
      <div>
        <b className="block tracking-[-0.035em] min-[960px]:text-xl" title={filename}>
          {shortName(filename)}
        </b>
        {list && feedback && (
          <small
            aria-hidden="true"
            className="mt-0.5 block text-[0.8125rem] text-[#095943] min-[960px]:hidden"
          >
            {feedback}
          </small>
        )}
        <small
          className={`mt-0.5 block max-[960px]:text-[0.8125rem] ${list && feedback ? "max-[960px]:hidden" : ""}`}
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
      {!changes.length && <p className="pt-2 pb-4.5 text-[#52625d]">No edits since import.</p>}
      {changes.map((change) => (
        <section
          className="border-[#d6ddd7] pb-3 not-first:border-t max-[960px]:text-sm min-[960px]:pb-4 min-[960px]:not-first:pt-2.5"
          key={change.key}
        >
          <div className="flex items-center justify-between gap-2 min-[960px]:text-[0.9375rem]">
            <b>{change.label}</b>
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
          <dl className="mt-[5px] grid grid-cols-[64px_minmax(0,1fr)] gap-y-1.5 leading-[1.45] min-[960px]:grid-cols-[72px_minmax(0,1fr)] [&_dt]:text-sm [&_dt]:text-[#52625d] [&_dd]:whitespace-pre-wrap">
            <dt>Before</dt>
            <dd>
              <span className="bg-[#fff0e8] text-[#8e392b]">{change.before || "Missing on import"}</span>
            </dd>
            <dt>After</dt>
            <dd>
              <span className="bg-[#dcf2dc] text-[#165139]">{change.after || "Removed"}</span>
            </dd>
          </dl>
        </section>
      ))}
    </div>
  );
  return (
    <>
      <main className={`${scrollPage} max-[960px]:flex max-[960px]:flex-col ${splitPreview}`}>
        <div className={`${pageTitle} shrink-0 flex-wrap`}>
          <h1
            className={`${heading} mr-auto max-[760px]:text-[1.5625rem] @max-[21rem]/screen:text-[1.375rem] min-[560px]:max-[960px]:landscape:sr-only`}
            id="heading"
            tabIndex={-1}
          >
            Preview<span className="@max-[28rem]/screen:sr-only"> your PDF</span>
          </h1>
          <TemplatePicker
            value={draft.template}
            onSelect={(template) => {
              if (template !== draft.template) props.update({ template });
              setList(false);
              preview.setOriginal(false);
            }}
          />
          <Button className={`${backButton} max-[960px]:hidden`} onClick={back}>
            <ArrowLeft />
            Back to edit
          </Button>
          <Button
            className="text-sm text-[#162d27] min-[960px]:hidden"
            aria-haspopup="dialog"
            onClick={() => preview.open("Text")}
          >
            <BookOpen className="@max-[21rem]/screen:hidden min-[560px]:max-[960px]:landscape:hidden" />
            Read text
          </Button>
        </div>
        <div className={`flex flex-auto flex-col gap-2 pb-2 max-[960px]:[reading-flow:flex-visual] min-[960px]:grid min-[960px]:grid-cols-[minmax(0,1fr)_minmax(350px,36%)] min-[960px]:items-start min-[960px]:gap-6 min-[960px]:pb-7 min-[1200px]:grid-cols-[minmax(0,1fr)_34%] min-[1200px]:gap-8 ${list ? "" : "min-[560px]:max-[960px]:landscape:contents"}`}>
          <Viewer preview={preview} mode="Export" hideMobile={list} />
          <div
            className={`${panel} contents min-[960px]:sticky min-[960px]:top-4 min-[960px]:flex min-[960px]:max-h-[max(400px,var(--vh)-192px)] min-[960px]:flex-col min-[960px]:p-4 min-[960px]:[@media(max-height:820px)]:max-h-[max(400px,var(--vh)-164px)] min-[1200px]:px-6 min-[1200px]:py-[23px]`}
          >
            <div className="flex items-center justify-between gap-3 border-[#d6ddd7] max-[960px]:sticky @max-[21rem]/screen:static! @max-[21rem]/screen:flex-wrap @max-[21rem]/screen:gap-1 max-[960px]:top-0 max-[960px]:z-2 max-[960px]:-order-1 max-[960px]:rounded-xl max-[960px]:border max-[960px]:bg-white max-[960px]:px-3 max-[960px]:py-1 min-[560px]:max-[960px]:landscape:flex-wrap min-[560px]:max-[960px]:landscape:gap-1 min-[560px]:max-[960px]:landscape:static min-[960px]:border-b min-[960px]:pb-5.5">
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
            <div
              className={`min-w-0 max-[960px]:-order-1 max-[960px]:rounded-xl max-[960px]:border max-[960px]:border-[#d6ddd7] max-[960px]:bg-white max-[960px]:px-3 max-[960px]:py-2.5 min-[960px]:overflow-auto min-[960px]:pt-3 ${list || draft.pending.length || problem || preview.failed ? "" : "max-[960px]:hidden"}`}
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
                className={`flex items-center justify-between gap-2 text-[1.0625rem] tracking-[-0.03em] max-[960px]:border-b max-[960px]:border-[#d6ddd7] max-[960px]:pb-2 ${list ? "" : "max-[960px]:hidden"}`}
              >
                <b className="max-[960px]:hidden">Changes since import</b>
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
            <div className="shrink-0 border-t border-[#d6ddd7] pt-5.5 max-[960px]:hidden">{button}</div>
          </div>
        </div>
        <div
          role="status"
          className={
            feedback
              ? `fixed bottom-[90px] left-1/2 z-10 -translate-x-1/2 rounded-lg bg-[#162d27] px-4.5 py-3 text-white ${list ? "max-[960px]:sr-only" : ""}`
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
