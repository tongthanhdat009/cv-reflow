import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Copy,
  ListTree,
  RotateCcw,
} from "lucide-react";
import {
  applyLayout,
  type Draft,
  fields,
  firstTarget,
  isPending,
  type Pending,
  plural,
  rowLabel,
  layoutOf,
  kindOf,
  rowsOf,
  type Target,
  visibleValue,
} from "../cv/model";
import type { Preview } from "../pdf/usePreview";
import { ManageSections } from "./ManageSections";
import { Button, Confirm, fieldId, focusOn, Modal } from "../ui";

export interface Workspace {
  draft: Draft;
  sources: ReturnType<typeof reviewSources>;
  update: (patch: Partial<Draft>) => void;
  edit: (target: Target, sourceId?: string) => void;
}

export function reviewSources(
  draft: Draft,
  selection: string | undefined,
  setSelection: (id?: string) => void,
) {
  const pending: Pending[] = [];
  const resolved: Pending[] = [];
  for (const item of draft.pending) {
    if (!isPending(item, draft.cv)) resolved.push(item);
    else pending.push(item);
  }
  pending.sort((a, b) => a.page - b.page);
  const pages = pending.filter((item) => !item.text).length;
  const lines = pending.length - pages;
  const selected = pending.find((item) => item.id === selection);
  const source = selected ?? pending[0];
  const count = [pages ? plural(pages, "page") : "", lines ? plural(lines, "line") : ""]
    .filter(Boolean)
    .join(" and ");
  return { pending, resolved, source, setSelection, count };
}

interface Linking {
  sourceId?: string;
  target?: Target;
  select: (target?: Target) => void;
  finish: () => void;
}

function linkOptions(draft: Draft) {
  const section = draft.position.section;
  const rows = rowsOf(draft.cv, section);
  const labelText = layoutOf(draft.cv).find((item) => item.id === section)?.title;
  return rows.flatMap((row, index) => {
    const label = rows.length > 1 ? rowLabel(rows, section, index) : labelText;
    return fields[kindOf(section)]
      .filter((field) => visibleValue(row, field))
      .map((field) => ({
        id: fieldId(row.id, field),
        label: `${label} · ${field}`,
        target: { section, id: row.id, field },
      }));
  });
}

function enableTextScroll(element: HTMLQuoteElement | null) {
  if (!element) return;
  const observer = new ResizeObserver(() => {
    element.tabIndex = element.scrollHeight > element.clientHeight ? 0 : -1;
  });
  observer.observe(element);
  return () => observer.disconnect();
}

function CopyText({ text }: { text: string }) {
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (feedback !== "Copied") return;
    const reset = setTimeout(() => setFeedback(""), 2000);
    return () => clearTimeout(reset);
  }, [feedback]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback("Copied");
    } catch {
      setFeedback("Select the text above to copy it.");
    }
  }
  return (
    <Button className="gap-1.5 px-1 text-sm" aria-label="Copy text" onClick={copy}>
      {feedback === "Copied" ? <Check size={16} /> : <Copy size={16} />}
      <span role="status">{feedback || "Copy text"}</span>
    </Button>
  );
}

export function Sources({
  draft,
  update,
  edit,
  preview,
  linking,
  sources,
}: Workspace & {
  preview: Pick<Preview, "open" | "original" | "setPage">;
  linking?: Linking;
}) {
  const { pending, resolved, source, setSelection, count } = sources;
  const [dialog, setDialog] = useState<"queue" | "skip" | "add" | "manage">();
  const currentItem = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (dialog === "queue") currentItem.current?.focus();
  }, [dialog]);
  const index = source ? pending.indexOf(source) : -1;
  const editing = source && linking?.sourceId === source.id;
  const options = editing ? linkOptions(draft) : [];
  const selected = options.find(
    ({ target }) => target.id === linking?.target?.id && target.field === linking.target.field,
  );
  function selectItem(item?: Pending) {
    if (!item) return;
    if (item !== source) linking?.finish();
    if (preview.original) preview.setPage(item.page);
    setSelection(item.id);
    if (dialog === "queue") {
      setDialog(undefined);
      focusOn("source-notice");
    }
  }
  function decide(item: Pending, decision?: Pending["decision"]) {
    update({
      pending: draft.pending.map((s) => (s.id === item.id ? { ...item, decision } : s)),
    });
    setDialog(undefined);
    const nextItem = pending[index + 1] ?? pending[index - 1];
    setSelection(decision ? nextItem?.id : item.id);
    linking?.finish();
    if (!decision || pending.length > 1) {
      focusOn("source-notice");
      return;
    }
    requestAnimationFrame(() => {
      const actions = document.querySelectorAll<HTMLButtonElement>("#review-next, [data-next-action]");
      const next = Array.from(actions).find(
        (button) => !button.disabled && button.getClientRects().length,
      );
      (next ?? document.getElementById("heading"))?.focus();
    });
  }
  if (!draft.pending.length) return null;
  return (
    <div className="@container min-w-0 max-w-full">
      {draft.step !== "Review" && (
        <span className="sr-only" role="status">
          {count ? `${count} to review` : "All sources reviewed"}
        </span>
      )}
      {source && (
        <section
          id="source-notice"
          className={`scroll-mt-4 rounded-2xl border border-[#d6e3db] bg-white px-3 pt-1.5 pb-3 shadow-[0_2px_5px_#14352806] @min-[24rem]:px-4 @min-[24rem]:pb-4 ${draft.step === "Export" ? "max-[960px]:scroll-mt-24" : ""}`}
          aria-labelledby="source-heading"
          tabIndex={-1}
        >
          <div className="mb-1.5 flex min-h-11 flex-wrap items-center justify-between gap-x-1">
            <h2
              id="source-heading"
              className="flex items-center gap-2 text-[0.9375rem] font-semibold tracking-tight text-[#80440b] @max-[20rem]:text-sm"
            >
              <CircleAlert size={17} className="@max-[20rem]:hidden" />
              {source.text ? "Unplaced text" : "Check page"}
            </h2>
            {pending.length > 1 && (
              <div className="-mr-2 ml-auto flex items-center">
                <Button
                  aria-label="Previous item"
                  aria-disabled={index === 0}
                  onClick={() => selectItem(pending[index - 1])}
                >
                  <ChevronLeft />
                </Button>
                <Button
                  className="gap-1 px-1 text-sm font-semibold tabular-nums"
                  aria-haspopup="dialog"
                  aria-label={`Item ${index + 1} of ${pending.length}. Choose an item to review`}
                  onClick={() => setDialog("queue")}
                >
                  {index + 1} / {pending.length}
                  <ChevronDown size={15} />
                </Button>
                <Button
                  aria-label="Next item"
                  aria-disabled={index === pending.length - 1}
                  onClick={() => selectItem(pending[index + 1])}
                >
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>
          <div className="rounded-xl bg-[#f3f7f4] px-3 pt-3">
            <div aria-live="polite" aria-atomic="true">
              <span className="sr-only">
                Item {index + 1} of {pending.length}, page {source.page}.
              </span>
              {source.text ? (
                <blockquote
                  ref={enableTextScroll}
                  key={source.id}
                  className="max-h-36 overflow-y-auto text-[0.9375rem] leading-relaxed wrap-anywhere whitespace-pre-wrap text-[#162d27] select-text [scrollbar-width:thin]"
                >
                  {source.text}
                </blockquote>
              ) : (
                <p className="text-sm">Page {source.page} has no selectable text.</p>
              )}
            </div>
            <div className="-mx-1 mt-1 flex flex-wrap items-center justify-between gap-x-2">
              <Button onClick={() => preview.open("PDF", source.page)} className="gap-1.5 px-1 text-sm">
                <BookOpen size={16} />
                View page {source.page}
              </Button>
              {source.text && <CopyText key={source.id} text={source.text} />}
            </div>
          </div>
          {editing && (
            <label className="mt-3 block text-sm font-medium">
              Linked field
              <select
                className="mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-[#70837a] bg-white px-2 text-base font-normal text-[#162d27]"
                value={selected?.id ?? ""}
                onChange={(event) =>
                  linking.select(options.find((option) => option.id === event.target.value)?.target)
                }
              >
                <option value="">Fill or choose a field</option>
                {options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Button
              onClick={() => setDialog("skip")}
              className="px-2 text-sm text-[#53695f] @max-[16rem]:w-full"
            >
              Skip {source.text ? "text" : "page"}
            </Button>
            {editing ? (
              <Button
                variant="primary"
                className="min-h-11 px-3.5 text-sm @max-[16rem]:w-full"
                disabled={!selected}
                onClick={() => selected && decide(source, selected.target)}
              >
                Mark as added
              </Button>
            ) : (
              <Button
                variant="primary"
                className="min-h-11 px-3.5 text-sm @max-[16rem]:w-full"
                onClick={() => setDialog("add")}
              >
                Add manually
              </Button>
            )}
          </div>
          {dialog === "queue" && (
            <Modal title="Items to review" close={() => setDialog(undefined)}>
              <ol className="max-h-[55dvh] divide-y divide-[#e4ebe6] overflow-y-auto [scrollbar-width:thin]">
                {pending.map((item, position) => (
                  <li key={item.id}>
                    <Button
                      className="w-full justify-start gap-3 px-2 py-2.5 text-left text-sm text-inherit aria-current:bg-[#e9f7ee] focus-visible:-outline-offset-3!"
                      aria-current={item === source ? "true" : undefined}
                      ref={item === source ? currentItem : undefined}
                      onClick={() => selectItem(item)}
                    >
                      <span className="min-w-6 text-center text-[#53695f] tabular-nums">
                        {position + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="mb-1 block text-xs text-[#53695f]">Page {item.page}</span>
                        <span className="line-clamp-2 wrap-anywhere">
                          {item.text || "No selectable text"}
                        </span>
                      </span>
                      {item === source && <Check />}
                    </Button>
                  </li>
                ))}
              </ol>
            </Modal>
          )}
          {dialog === "skip" && (
            <Confirm
              title="Skip this part?"
              message="This part of the original will be left out of the edited PDF."
              action={source.text ? "Skip text" : "Skip page"}
              close={() => setDialog(undefined)}
              confirm={() => decide(source, "skip")}
            />
          )}
          {dialog === "add" && (
            <Modal title="Choose a section" close={() => setDialog(undefined)}>
              {layoutOf(draft.cv)
                .filter((item) => !item.hidden)
                .map(({ id: section, title }) => (
                  <Button
                    className="w-full justify-start px-2"
                    key={section}
                    onClick={() => {
                      setDialog(undefined);
                      edit(firstTarget(draft.cv, section), source.id);
                    }}
                  >
                    {title}
                  </Button>
                ))}
              <Button className="mt-2 w-full" variant="secondary" onClick={() => setDialog("manage")}>
                <ListTree />
                Add or manage sections
              </Button>
            </Modal>
          )}
          {dialog === "manage" && (
            <ManageSections
              cv={draft.cv}
              close={() => setDialog("add")}
              apply={(layout, open) => {
                const next = applyLayout(draft, layout, open);
                update(next);
                if (open || next.step !== draft.step) {
                  setDialog(undefined);
                  edit(next.position, open ? source.id : undefined);
                } else setDialog("add");
              }}
            />
          )}
        </section>
      )}
      {resolved.length > 0 && (
        <details className="group mt-1.5">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg px-2 text-sm font-medium text-[#53695f] hover:bg-[#f3f7f4] [&::-webkit-details-marker]:hidden">
            Reviewed ({resolved.length})
            <ChevronDown size={16} className="motion-safe:transition-transform group-open:rotate-180" />
          </summary>
          <ul className="max-h-56 divide-y divide-[#d6ddd7] overflow-y-auto [scrollbar-width:thin]">
            {resolved.map((item) => (
              <li className="flex items-center justify-between gap-3 px-2 py-2" key={item.id}>
                <div id={`decision-${item.id}`} className="min-w-0 text-sm wrap-anywhere">
                  <span className="mb-1 block text-xs font-medium text-[#53695f]">
                    {item.decision === "skip" ? "Skipped" : "Added"} · Page {item.page}
                  </span>
                  {item.text || "Image"}
                </div>
                <Button
                  className="shrink-0 gap-1.5 text-sm"
                  aria-describedby={`decision-${item.id}`}
                  onClick={() => decide(item)}
                >
                  <RotateCcw size={15} />
                  Reopen
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
