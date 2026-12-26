import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import type { EditorState } from "prosemirror-state";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { type Draft, issues, steps, type Step, type Target } from "./cv/model";
import { Edit } from "./screens/Edit";
import { Export } from "./screens/Export";
import { Review } from "./screens/Review";
import { reviewSources } from "./screens/Sources";
import { type PdfSelection, Upload } from "./screens/Upload";
import { wait, workspace as workspaceWidth } from "./layout";
import { Button, Confirm, Header, Modal, Questions } from "./ui";
import { useDraft } from "./useDraft";

function path() {
  return steps.find((s) => s.toLowerCase() === location.hash.slice(1));
}
function navigate(step: Step, replace = false) {
  const hash = `#${step.toLowerCase()}`;
  if (location.hash === hash) return;
  if (replace) history.replaceState(null, "", hash);
  else history.pushState(null, "", hash);
}

export function App() {
  const { draft, status, save, update, retry, retrying, loadLatest } = useDraft();
  const [step, setStep] = useState<Step>("Upload");
  const [help, setHelp] = useState(false);
  const [load, setLoad] = useState(false);
  const resumeLatest = useRef(false);
  const [target, setTarget] = useState<Target>();
  const [sourceId, setSourceId] = useState<string>();
  const [selectedItem, setSelectedItem] = useState<string>();
  const [selection, setSelection] = useState<PdfSelection | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const [keyboard, setKeyboard] = useState(false);
  const [compactEdit, setCompactEdit] = useState(false);
  const [paper, setPaper] = useState<{ id: string; state: EditorState }>();
  const draftId = draft?.id;
  const remember = useCallback(
    (state: EditorState) => {
      if (draftId) setPaper({ id: draftId, state });
    },
    [draftId],
  );
  const shell = useRef<HTMLDivElement>(null);
  const loading = status === "loading";
  const invalid = draft ? issues(draft.cv).find((issue) => issue.kind !== "check") : undefined;

  function go(requested: Step, position?: Target, replace = false, source?: string) {
    let next = draft ? requested : "Upload";
    let focus = position;
    if (next === "Export" && invalid) {
      next = "Edit";
      focus = invalid;
    }
    if (focus) focus = { section: focus.section, id: focus.id, field: focus.field };
    if (next !== "Upload" && draft && (next !== draft.step || focus))
      update({ step: next, position: focus ?? draft.position });
    setSelection(null);
    setSourceId(source);
    if (source) setSelectedItem(source);
    setTarget(focus);
    setStep(next);
    navigate(next, replace);
  }
  function openUpload(pdf: PdfSelection) {
    if (step !== "Upload") go("Upload");
    setSelection(pdf);
  }
  function replaceDraft(next: Draft | null) {
    setPaper(undefined);
    save(next);
    setSelection(null);
    setTarget(undefined);
    setSourceId(undefined);
    setSelectedItem(undefined);
    setStep(next ? "Review" : "Upload");
    navigate(next ? "Review" : "Upload");
  }
  const syncHistory = useEffectEvent(() => {
    const next = resumeLatest.current && status === "saved" ? draft?.step : path();
    resumeLatest.current = false;
    go(next ?? "Upload", undefined, true);
  });
  useEffect(() => {
    if (loading) {
      setPaper(undefined);
      return;
    }
    syncHistory();
    function pop() {
      syncHistory();
    }
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [loading]);
  const focusHeading = useEffectEvent(() => {
    if (!target) document.getElementById("heading")?.focus({ preventScroll: true });
  });
  useEffect(() => {
    document.title = step === "Upload" ? "CV Reflow · Edit your CV from a PDF" : `${step} · CV Reflow`;
    if (shell.current) shell.current.scrollTop = 0;
    window.scrollTo(0, 0);
    focusHeading();
  }, [step]);
  useEffect(() => {
    const viewport = window.visualViewport;
    function resize() {
      const height = viewport?.height ?? window.innerHeight;
      document.documentElement.style.setProperty("--vh", `${height}px`);
      setKeyboard(height < 480);
      setCompactEdit(height < 600 && window.innerHeight - height > 100);
    }
    resize();
    viewport?.addEventListener("resize", resize);
    return () => viewport?.removeEventListener("resize", resize);
  }, []);
  const choose = () => file.current?.click();
  const workspace = draft
    ? {
        draft,
        update,
        sources: reviewSources(draft, selectedItem, setSelectedItem),
        edit: (pos: Target, source?: string) => go("Edit", pos, false, source),
      }
    : null;
  const conflict = status === "conflict";
  const failed = status === "error" || status === "read-error" || conflict;
  const saving = status === "saving";
  const badge = !loading && draft && (step === "Edit" || step === "Export") && (
    <span
      role="status"
      className={`flex items-center gap-1.5 text-[0.8125rem] min-[760px]:text-sm [&_svg]:size-4 ${failed ? "text-[#992f1c]" : "text-[#095943]"}`}
    >
      {failed ? (
        <>
          <CircleAlert />
          Not saved
        </>
      ) : saving ? (
        <>
          <LoaderCircle className="motion-safe:animate-spin" />
          Saving…
        </>
      ) : (
        <>
          <CircleCheck />
          {invalid ? "Draft saved" : "Saved"}
        </>
      )}
    </span>
  );
  const fixedActions = step === "Edit" || (!keyboard && step === "Export");
  const studio = step === "Review" || step === "Edit";
  return (
    <div
      className={`${studio ? "min-[960px]:flex min-[960px]:h-(--vh) min-[960px]:min-h-[520px] min-[960px]:flex-col" : ""} ${fixedActions ? "max-[960px]:flex max-[960px]:h-(--vh) max-[960px]:flex-col" : ""} ${step === "Edit" && compactEdit ? "max-[960px]:[&>header]:hidden" : ""}`}
    >
      {step !== "Upload" && <Header step={step} go={go} help={() => setHelp(true)} status={badge} />}
      <input
        hidden
        type="file"
        ref={file}
        accept=".pdf,application/pdf"
        onChange={(event) => {
          const selected = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (selected.length) openUpload({ files: selected });
        }}
      />
      {failed && (
        <div
          className={`${workspaceWidth} my-2 flex items-center gap-2 border-l-3 border-[#992f1c] bg-[#fff4ee] py-2 text-[0.9375rem] text-[#992f1c]`}
        >
          <CircleAlert />
          <span role="alert">
            {conflict
              ? "Newer draft in another tab."
              : status === "read-error"
                ? "Couldn’t read the saved draft."
                : draft
                  ? "Not saved. Keep this tab open. Free up space and retry, or download your CV from Export."
                  : "Couldn’t clear the saved draft. Retry to remove it."}
          </span>
          <Button
            className="ml-auto shrink-0"
            aria-disabled={retrying}
            onClick={() => {
              if (conflict) setLoad(true);
              else if (!retrying) retry();
            }}
          >
            {conflict ? "Load latest" : retrying ? "Retrying…" : "Retry"}
          </Button>
        </div>
      )}
      <div
        className={`${studio ? "min-[960px]:min-h-0 min-[960px]:flex-1" : ""} ${fixedActions ? "max-[960px]:grid max-[960px]:min-h-0 max-[960px]:flex-1 max-[960px]:grid-rows-[minmax(0,1fr)_auto]" : ""}`}
        ref={shell}
      >
        {loading ? (
          <div role="status" className={wait}>
            Checking for a draft…
          </div>
        ) : !workspace || step === "Upload" ? (
          <Upload
            choose={choose}
            applyTemplate={(template) => {
              update({ template });
              go("Export");
            }}
            incoming={selection}
            draft={draft}
            status={status}
            replace={replaceDraft}
            resume={() => {
              if (draft) go(draft.step);
            }}
          />
        ) : step === "Review" ? (
          <Review
            {...workspace}
            continueEdit={() => go("Edit")}
            choose={choose}
            reanalyze={() => {
              const { file, name, template } = workspace.draft;
              openUpload({ files: [new File([file], name, { type: "application/pdf" })], template });
            }}
          />
        ) : step === "Edit" ? (
          <Edit
            {...workspace}
            compact={compactEdit}
            previous={paper?.id === workspace.draft.id ? paper.state : undefined}
            remember={remember}
            target={target}
            sourceId={sourceId}
            finish={() => setSourceId(undefined)}
            back={() => go("Review")}
            next={() => go("Export")}
          />
        ) : (
          <Export {...workspace} back={() => go("Edit")} />
        )}
      </div>
      {help && (
        <Modal title="About your PDF" close={() => setHelp(false)}>
          <Questions />
        </Modal>
      )}
      {load && (
        <Confirm
          title="Load the latest draft?"
          message="This discards unsaved edits in this tab."
          action="Load latest"
          close={() => setLoad(false)}
          confirm={() => {
            setLoad(false);
            resumeLatest.current = true;
            loadLatest();
          }}
        />
      )}
    </div>
  );
}
