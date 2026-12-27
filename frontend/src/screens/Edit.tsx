import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import type { EditorState } from "prosemirror-state";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  CircleAlert,
  Eye,
  FileText,
  ListFilter,
  PencilLine,
  SlidersHorizontal,
  Maximize2,
  ListTree,
  Plus,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import {
  type Field,
  type Row,
  type SectionId,
  type LayoutItem,
  type Target,
  entry,
  fields,
  firstTarget,
  fixLabel,
  issues,
  itemNames,
  kindOf,
  layoutOf,
  applyLayout,
  rowsOf,
  skillGroups,
  visibleValue,
  withRows,
  rowLabel,
} from "../cv/model";
import { ManageSections } from "./ManageSections";
import { loadFonts } from "../cv/fonts";
import { FontSelect } from "./FormattingToolbar";
import { WriteDocument, type PaperControls } from "./WriteDocument";
import { EditDocument } from "../pdf/EditDocument";
import { PageSettings } from "./PageSettings";
import { Viewer } from "../pdf/Viewer";
import { usePreview } from "../pdf/usePreview";
import { panel, studioScroll, subheading } from "../layout";
import { Button, FileLabel, fieldId, focusOn, HideKeyboard, icons, Modal } from "../ui";
import { Input } from "./Fields";
import { Excerpt } from "./Review";
import { Sources, type Workspace } from "./Sources";
import { TemplatePicker } from "./TemplatePicker";

const inputs = "flex flex-col gap-3.5 pt-3 pb-5";
const modeButton =
  "gap-2 rounded-md px-3 text-sm font-[550] text-ink aria-pressed:bg-marker/70 aria-pressed:font-semibold min-[1320px]:px-5";
const activeSectionStyle =
  "aria-pressed:bg-marker/60 aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-[inset_4px_0_var(--color-cobalt)]";
const moveButton = "text-muted [&_svg]:size-4";
const entryPanel = "min-w-0 shrink-0 border-b border-rule last:border-0";

interface Removed {
  row: Row;
  index: number;
}
type Props = Workspace & {
  compact: boolean;
  previous?: EditorState;
  remember: (state: EditorState) => void;
  next: () => void;
  target?: Target;
  sourceId?: string;
  finish: () => void;
};

export function Edit(props: Props) {
  const { draft, update, edit, next, target } = props;
  const { cv, position } = draft;
  const { section } = position;
  const kind = kindOf(section);
  const layout = layoutOf(cv).filter((item) => !item.hidden);
  const sectionTitle = layout.find((item) => item.id === section)?.title;
  const rows = rowsOf(cv, section);
  const item = itemNames[kind];
  const Icon = icons[kind];
  const [sectionDialog, setSectionDialog] = useState<"picker" | "manage">();
  const problems = issues(cv);
  const errors = problems.filter((e) => e.kind !== "check");
  const paper = useRef<PaperControls>(null);
  const [start, setStart] = useState<Target>();
  const [view, setView] = useState<"Write" | "Fields" | "Page" | "Layout">(target ? "Fields" : "Write");
  const writing = view === "Write";
  const preview = usePreview(draft, "Edit", false, undefined, writing);
  const [opened, setOpened] = useState(() => position.id || rows[0]?.id);
  const stackedSection = writing || view === "Fields" ? section : undefined;
  const activeSection = useRef<HTMLButtonElement>(null);
  const sectionTrigger = useRef<HTMLButtonElement>(null);
  const pickedSection = useRef<HTMLButtonElement>(null);
  const [removed, setRemoved] = useState<Partial<Record<SectionId, Removed>>>({});
  const [linkedField, setLinkedField] = useState<Target>();
  const [speech, setSpeech] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const selected = rows.find((row) => row.id === opened);
  const [readingSource, setReadingSource] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(Boolean(props.sourceId));
  const linkedSource = props.sourceId && props.sourceId === props.sources.source?.id;
  const showSource = (linkedSource || readingSource) && props.sources.source;
  const originalSource = showSource || selected?.source;
  const undo = removed[section];
  useLayoutEffect(loadFonts, []);
  useLayoutEffect(() => {
    if (stackedSection) activeSection.current?.scrollIntoView({ block: "nearest" });
  }, [stackedSection]);
  useEffect(() => {
    if (sectionDialog !== "picker") return;
    pickedSection.current?.scrollIntoView({ block: "nearest" });
    const desktop = window.matchMedia("(width >= 960px)");
    const close = () => setSectionDialog(undefined);
    desktop.addEventListener("change", close);
    return () => {
      desktop.removeEventListener("change", close);
      if (desktop.matches) activeSection.current?.focus();
    };
  }, [sectionDialog]);

  const focusTarget = useEffectEvent((requested?: Target) => {
    const target =
      requested ?? errors.find((issue) => issue.id === position.id && issue.field === position.field);
    if (!target) return;
    if (errors.some((issue) => issue.kind === "empty")) setShowErrors(true);
    const row = rows.find((r) => r.id === target.id);
    setOpened(row?.id ?? rows[0]?.id);
    setView("Fields");
    if (linkedSource) setSourcesOpen(true);
    if (!row) {
      focusOn(rows[0] ? fieldId(rows[0].id, fields[kind][0]) : "add");
      return;
    }
    const field = row.current && target.field === "End date" ? "current" : target.field;
    focusOn(fieldId(row.id, field));
  });
  useLayoutEffect(() => {
    focusTarget(target);
  }, [target]);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    let frame: number;
    function adjust() {
      const input = document.activeElement;
      cancelAnimationFrame(frame);
      if (input instanceof HTMLElement && input.isContentEditable) {
        frame = requestAnimationFrame(() => paper.current?.revealCaret());
      } else if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
        const group = props.compact ? input : (input.closest("[data-dates]") ?? input);
        frame = requestAnimationFrame(() =>
          group.scrollIntoView({ block: props.compact ? "center" : "nearest" }),
        );
      }
    }
    adjust();
    viewport?.addEventListener("resize", adjust);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", adjust);
    };
  }, [props.compact]);

  function setRows(list: Row[], active?: Target) {
    update({ cv: withRows(cv, section, list), position: active ?? position });
  }
  function add() {
    const row = entry();
    const field = fields[kind][0];
    const group =
      section === "Skills"
        ? skillGroups(rows).find((item) => item.rows.some((skill) => skill.id === position.id))
        : undefined;
    const last = group?.rows.at(-1);
    if (group && last) row.values.Group = group.name;
    const insertAt = last ? rows.indexOf(last) + 1 : rows.length;
    setRows(rows.toSpliced(insertAt, 0, row), { section, id: row.id, field });
    setOpened(row.id);
    focusOn(fieldId(row.id, field));
  }
  function select(target: Target) {
    setView("Fields");
    setLinkedField(undefined);
    setReadingSource(false);
    edit(target, props.sourceId);
  }
  function write(target?: Target) {
    setStart(target);
    setView("Write");
    if (writing && target) paper.current?.jump(target, true);
  }
  function choose(key: SectionId) {
    setSectionDialog(undefined);
    setSpeech(`${layout.find((item) => item.id === key)?.title} section`);
    const target = firstTarget(cv, key);
    if (writing && target.id && key !== "Skills") {
      paper.current?.jump(target, false);
    } else select(target);
  }
  function remove(index: number, row: Row) {
    setRemoved({ ...removed, [section]: { row, index } });
    const rest = rows.filter((r) => r !== row);
    const neighbor = rest[index] ?? rest.at(-1);
    setOpened(neighbor?.id);
    setRows(rest, { section, id: neighbor?.id ?? "", field: fields[kind][0] });
    focusOn("undo");
  }
  function closeRemoval(restore: boolean) {
    if (!undo) return;
    setRemoved({ ...removed, [section]: undefined });
    const next = restore ? undo.row : (rows[undo.index] ?? rows.at(-1));
    if (restore) {
      const list = rows.toSpliced(undo.index, 0, undo.row);
      setRows(list, { section, id: undo.row.id, field: fields[kind][0] });
      setOpened(undo.row.id);
    }
    focusOn(next ? (section === "Skills" ? fieldId(next.id, "Skill") : `card-${next.id}`) : "add");
  }
  function move(row: Row, index: number, delta: number, label: string) {
    const positions = new Map<HTMLElement, number>();
    if (window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      for (const role of [row, rows[index + delta]]) {
        const card = document.getElementById(`card-${role?.id}`)?.closest("section");
        if (card) positions.set(card, card.offsetTop);
      }
    }
    const adjacent = rows[index + delta];
    const moved =
      section === "Skills" && adjacent
        ? { ...row, values: { ...row.values, Group: adjacent.values.Group ?? "" } }
        : row;
    const list = rows.toSpliced(index, 1).toSpliced(index + delta, 0, moved);
    setRows(list, { section, id: row.id, field: fields[kind][0] });
    focusOn(section === "Skills" ? fieldId(row.id, "Skill") : `card-${row.id}`);
    setSpeech(`Moved ${label} to position ${index + delta + 1} of ${list.length}`);
    if (positions.size) {
      requestAnimationFrame(() => {
        for (const [card, top] of positions) {
          card.animate(
            [{ transform: `translateY(${top - card.offsetTop}px)` }, { transform: "translateY(0)" }],
            { duration: 220, easing: "ease-out" },
          );
        }
      });
    }
  }
  function advance() {
    if (errors[0]) {
      setShowErrors(true);
      select(errors[0]);
    } else next();
  }
  const actions = (
    <Button
      data-next-action
      variant="primary"
      aria-label={fixLabel(errors)}
      className="max-[560px]:flex-col max-[960px]:gap-1 max-[960px]:px-1 max-[960px]:py-1 max-[960px]:text-xs min-[960px]:min-h-11 min-[960px]:px-4 min-[960px]:text-[0.9375rem]"
      onClick={advance}
    >
      {errors.length ? (
        <CircleAlert size={18} className="min-[960px]:hidden" />
      ) : (
        <Eye size={18} className="min-[960px]:hidden" />
      )}
      <span className="max-[960px]:hidden">{fixLabel(errors)}</span>
      <span className="min-[960px]:hidden">{errors.length ? fixLabel(errors) : "Preview"}</span>
      <ArrowRight className="max-[960px]:hidden" />
    </Button>
  );
  function applySections(items: LayoutItem[], open?: SectionId) {
    const next = applyLayout(draft, items, open);
    setSectionDialog(undefined);
    setLinkedField(undefined);
    setView("Fields");
    update(next);
    setOpened(next.position.id);
    preview.setOriginal(false);
    if (next.position.section !== section) edit(next.position, props.sourceId);
    else setSpeech("Updated sections");
  }
  const manageButton = (
    <Button
      aria-haspopup="dialog"
      className="gap-2 text-sm font-[550] max-[1120px]:flex-col max-[1120px]:gap-1 max-[1120px]:text-xs min-[1120px]:mt-3 min-[1120px]:justify-start min-[1120px]:rounded-none min-[1120px]:border-t min-[1120px]:border-rule min-[1120px]:px-2.5 min-[1120px]:pt-3"
      title="Manage sections"
      onClick={() => setSectionDialog("manage")}
    >
      <ListTree size={17} />
      <span>Manage<span className="max-[1120px]:sr-only"> sections</span></span>
    </Button>
  );
  const choices = layout.map(({ id, title }) => ({
    id,
    title,
    Icon: icons[kindOf(id)],
    issue: problems.find((problem) => problem.section === id),
  }));
  const nav = choices.map(({ id: key, title, Icon, issue }) => (
    <Button
      className={`${activeSectionStyle} gap-1 rounded-md px-1 py-1 text-sm text-ink max-[1120px]:px-0.5 max-[1120px]:text-[0.8125rem] max-[1120px]:aria-pressed:shadow-none min-[1120px]:min-h-12 min-[1120px]:justify-start min-[1120px]:gap-3 min-[1120px]:px-3 min-[1120px]:py-2.5 min-[1240px]:text-[0.9375rem] [&_svg]:size-[19px]`}
      key={key}
      ref={key === section ? activeSection : undefined}
      aria-pressed={key === section && view !== "Layout"}
      onClick={() => choose(key)}
    >
      <Icon className="max-[1120px]:hidden" />
      <span className="min-w-0 wrap-anywhere min-[1120px]:text-left">{title}</span>
      {!issue && itemNames[kindOf(key)] && (
        <span className="ml-auto text-xs font-medium text-muted tabular-nums max-[1120px]:hidden">
          {rowsOf(cv, key).length}
        </span>
      )}
      {issue && (
        <span className="shrink-0 text-[#8e4209] min-[1120px]:ml-auto">
          <CircleAlert size={15} />
          <span className="sr-only">{issue.message}</span>
        </span>
      )}
    </Button>
  ));
  const undoBox = undo && (
    <div
      className="flex items-center gap-2 rounded-lg bg-tint py-2 pr-2.5 pl-3.5 text-sm"
      key={`undo-${section}`}
    >
      <span className="mr-auto first-letter:uppercase">{item} removed</span>
      <Button id="undo" aria-label={`Undo removal of ${item}`} onClick={() => closeRemoval(true)}>
        <Undo2 />
        Undo
      </Button>
      <Button aria-label="Dismiss" onClick={() => closeRemoval(false)}>
        <X />
      </Button>
    </div>
  );
  function card(row: Row, index: number) {
    const name = rowLabel(rows, section, index);
    const expanded = opened === row.id;
    const count = errors.filter((e) => e.id === row.id).length;
    function change(patch: Partial<Row>, field?: Field) {
      const target = field ? { section, id: row.id, field } : undefined;
      if (props.sourceId && target) setLinkedField(target);
      setRows(
        rows.map((r) => (r.id === row.id ? { ...row, ...patch } : r)),
        target,
      );
    }
    function input(field: Field) {
      return (
        <Input
          key={field}
          field={field}
          row={row}
          write={() => write({ section, id: row.id, field })}
          issues={problems}
          showErrors={showErrors}
          change={(patch) => change(patch, field)}
          select={() => {
            setReadingSource(false);
            if (position.id !== row.id || position.field !== field)
              update({ position: { section, id: row.id, field } });
          }}
          onEnter={section === "Skills" ? add : undefined}
        />
      );
    }
    if (!item)
      return (
        <div className="flex flex-col gap-4" key={row.id}>
          {fields[kind].map(input)}
        </div>
      );
    if (section === "Skills")
      return (
        <div
          className="flex items-center gap-1 @max-[22rem]/screen:flex-wrap @max-[22rem]/screen:justify-end @max-[22rem]/screen:[&>div]:basis-full"
          key={row.id}
        >
          {input("Skill")}
          {rows.length > 1 && (
            <>
              <Button
                aria-label={`Move up · ${name}`}
                disabled={index === 0}
                onClick={() => move(row, index, -1, name)}
              >
                <ArrowUp />
              </Button>
              <Button
                aria-label={`Move down · ${name}`}
                disabled={index === rows.length - 1}
                onClick={() => move(row, index, 1, name)}
              >
                <ArrowDown />
              </Button>
            </>
          )}
          <Button variant="danger" aria-label={`Remove ${name}`} onClick={() => remove(index, row)}>
            <Trash2 />
          </Button>
        </div>
      );
    const role = section === "Experience";
    const checkDate = problems.some((e) => e.kind === "check" && e.id === row.id);
    const detail =
      kind === "Custom"
        ? [visibleValue(row, "Subtitle"), visibleValue(row, "Year or period")]
            .filter(Boolean)
            .join(" · ") ||
          visibleValue(row, "Link") ||
          visibleValue(row, "Description")
        : row.values["Job title"]?.trim() || row.values.Degree || row.values.Link;
    const subtitle = detail && !name.split(" · ").includes(detail) ? detail : "";
    const removeLabel = role && row.values.Company?.trim() ? `Remove role at ${name}` : `Remove ${name}`;
    return (
      <section key={row.id} className={entryPanel}>
        <div className="flex min-h-13 items-center gap-0.5 py-1">
          <Button
            className="min-w-0 flex-1 justify-start gap-2 text-left text-[0.9375rem] font-semibold text-ink aria-expanded:text-cobalt [&_svg]:size-4"
            id={`card-${row.id}`}
            aria-expanded={expanded}
            onClick={() => {
              setReadingSource(false);
              setOpened(expanded ? undefined : row.id);
              if (!expanded) {
                update({ position: { section, id: row.id, field: fields[kind][0] } });
                requestAnimationFrame(() => {
                  const button = document.getElementById(`card-${row.id}`);
                  if (button && button.getBoundingClientRect().bottom > window.innerHeight - 240)
                    button.scrollIntoView({ block: "start" });
                });
              }
            }}
          >
            <ChevronDown
              className={`motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`}
            />
            <span className="min-w-0 wrap-anywhere">
              {name}
              {!expanded && (
                <small
                  className={`mt-0.5 text-[0.8125rem] font-normal empty:hidden ${kind === "Custom" ? "line-clamp-2" : "block"}`}
                >
                  {count ? (
                    `${count} to fix`
                  ) : checkDate ? (
                    <span className="font-medium text-[#884609]">Check end date</span>
                  ) : (
                    subtitle
                  )}
                </small>
              )}
            </span>
          </Button>
          {rows.length > 1 && (
            <div className="ml-auto flex items-center">
              {index > 0 && (
                <Button
                  className={moveButton}
                  title="Move up"
                  aria-label={`Move up · ${name}`}
                  onClick={() => move(row, index, -1, name)}
                >
                  <ArrowUp />
                </Button>
              )}
              {index < rows.length - 1 && (
                <Button
                  className={moveButton}
                  title="Move down"
                  aria-label={`Move down · ${name}`}
                  onClick={() => move(row, index, 1, name)}
                >
                  <ArrowDown />
                </Button>
              )}
            </div>
          )}
          {expanded && (
            <Button
              variant="danger"
              className="text-muted hover:text-[#af341d]"
              title={removeLabel}
              aria-label={removeLabel}
              onClick={() => remove(index, row)}
            >
              <Trash2 size={17} />
            </Button>
          )}
        </div>
        {expanded && (
          <div className={inputs}>
            {role ? (
              <>
                <div className="grid gap-3.5">
                  {input("Job title")}
                  {input("Company")}
                  {input("Location")}
                </div>
                <div className="@container -mb-1.5 min-[760px]:-mb-[7px]" data-dates>
                  {row.source && (
                    <div
                      id={`excerpt-${row.id}`}
                      className={`mb-3 flex items-center justify-between gap-1 rounded-md border pl-3 text-sm ${checkDate ? "border-marker bg-marker/30" : "border-rule bg-tint/60 [&_mark]:bg-transparent!"}`}
                    >
                      <div>
                        <small
                          className={`flex items-center gap-1.5 pt-2 text-[0.8125rem] font-medium ${checkDate ? "text-[#884609]" : "text-muted"}`}
                        >
                          {checkDate ? <CircleAlert size={15} /> : <FileText size={15} />}
                          Original · Page {row.source.page}
                        </small>
                        <span className="block pt-0.5 pb-2 font-medium">
                          <Excerpt source={row.source} />
                        </span>
                      </div>
                      <Button
                        className="shrink-0 px-3 text-sm [&_svg]:size-4"
                        onClick={() => preview.open("PDF", row.source?.page)}
                      >
                        <span className="max-[360px]:sr-only">View</span>
                        <Maximize2 />
                      </Button>
                    </div>
                  )}
                  <div className="grid gap-3 @[17.25rem]:grid-cols-2 @[24rem]:gap-4">
                    {input("Start date")}
                    {input("End date")}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2">
                    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm text-ink">
                      <input
                        id={fieldId(row.id, "current")}
                        type="checkbox"
                        className="size-4.5 accent-cobalt"
                        checked={Boolean(row.current)}
                        onChange={(e) => change({ current: e.target.checked }, "End date")}
                      />
                      I currently work here
                    </label>
                    {checkDate && (
                      <Button
                        className="text-sm underline underline-offset-4"
                        onClick={() => {
                          change({ acceptedBlank: true });
                          setSpeech(`End date left blank for ${name}.`);
                          focusOn(fieldId(row.id, "current"));
                        }}
                      >
                        Leave blank
                      </Button>
                    )}
                  </div>
                </div>
                {input("Link")}
                {input("Description")}
              </>
            ) : (
              fields[kind].map(input)
            )}
          </div>
        )}
      </section>
    );
  }
  const cards =
    section === "Skills"
      ? skillGroups(rows).map((group) => {
          const first = group.rows[0];
          if (!first) return null;
          const target = { section, id: first.id, field: "Group" } as const;
          return (
            <div key={first.id} className="flex min-w-0 flex-col gap-2.5">
              <Input
                row={first}
                field="Group"
                issues={problems}
                showErrors={showErrors}
                select={() => update({ position: target })}
                change={({ values }) => {
                  const next = rows.map((row) =>
                    group.rows.includes(row)
                      ? { ...row, values: { ...row.values, Group: values?.Group ?? "" } }
                      : row,
                  );
                  setRows(next, target);
                }}
              />
              {group.rows.map((row) => card(row, rows.indexOf(row)))}
            </div>
          );
        })
      : rows.map(card);
  if (undoBox) cards.splice(undo.index, 0, undoBox);
  const settings = view === "Layout";
  const original = (
    <Button
      className="shrink-0 gap-1.5 px-2 text-sm whitespace-nowrap text-ink min-[960px]:px-3"
      title="Original"
      onClick={() => preview.open("PDF", originalSource?.page ?? 1)}
    >
      <BookOpen size={16} />
      <span className={writing ? "max-[560px]:sr-only min-[960px]:max-[1280px]:sr-only" : view === "Fields" ? "max-[420px]:sr-only" : ""}>
        Original
      </span>
    </Button>
  );
  const template = (
    <TemplatePicker
      value={draft.template}
      showLabel
      onSelect={(template) => {
        if (template !== draft.template) update({ template });
        if (!writing) setView("Page");
      }}
    />
  );
  const layoutButton = (
    <Button
      className="gap-2 border border-ink/30 px-3 text-sm text-ink aria-pressed:border-cobalt aria-pressed:bg-marker/70"
      aria-pressed={settings}
      onClick={() => (settings ? write() : setView("Layout"))}
    >
      <SlidersHorizontal size={16} />
      Layout
    </Button>
  );
  return (
    <>
      <main className="grid h-full min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] bg-paper">
        <div className="flex min-w-0 items-center min-[960px]:border-b min-[960px]:border-rule">
          <h1
            className="shrink-0 border-r border-rule pl-6 font-display text-[1.75rem] leading-tight font-semibold tracking-[-0.05em] text-ink max-[1120px]:sr-only min-[1120px]:w-[198px] min-[1240px]:w-[216px] min-[1440px]:w-[236px]"
            id="heading"
            tabIndex={-1}
          >
            Edit your CV
          </h1>
          <div
            className={`flex min-w-0 flex-1 flex-wrap items-center gap-1 px-3 py-1.5 max-[960px]:justify-between max-[960px]:border-b max-[960px]:border-rule min-[960px]:flex-nowrap min-[960px]:gap-2 min-[960px]:px-4 min-[960px]:py-2.5 min-[1320px]:gap-4 min-[1320px]:px-6 ${writing || view === "Fields" ? "max-[960px]:hidden" : ""}`}
          >
            {template}
            <div className="hidden shrink-0 items-center gap-1 min-[960px]:flex min-[1320px]:mx-2 min-[1320px]:border-l min-[1320px]:border-rule min-[1320px]:pl-5">
              <Button aria-pressed={writing} className={modeButton} onClick={() => write()}>
                <PencilLine size={17} /> Write
              </Button>
              <Button
                aria-pressed={view === "Fields" || view === "Page"}
                className={modeButton}
                onClick={() => select(position)}
              >
                <ListFilter size={17} /> Fields
              </Button>
            </div>
            {writing && (
              <div className="min-w-0 max-w-[216px] flex-1">
                <FontSelect document value={cv.font} change={(font) => paper.current?.font(font)} />
              </div>
            )}
            <div className="ml-auto hidden shrink-0 whitespace-nowrap min-[960px]:flex">{layoutButton}</div>
            {original}
            <div className="hidden shrink-0 whitespace-nowrap min-[960px]:flex min-[1320px]:border-l min-[1320px]:border-rule min-[1320px]:pl-5">
              {actions}
            </div>
          </div>
        </div>
        <div
          className={`row-start-2 grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] ${stackedSection ? "min-[960px]:max-[1120px]:grid-rows-[auto_minmax(0,1fr)]" : ""} ${writing ? "min-[1120px]:grid-cols-[198px_minmax(0,1fr)] min-[1240px]:grid-cols-[216px_minmax(0,1fr)] min-[1440px]:grid-cols-[236px_minmax(0,1fr)]" : "min-[960px]:grid-cols-[minmax(0,1fr)_380px] min-[1120px]:grid-cols-[198px_minmax(0,1fr)_360px] min-[1240px]:grid-cols-[216px_minmax(0,1fr)_390px] min-[1440px]:grid-cols-[236px_minmax(0,1fr)_428px]"}`}
        >
          <nav
            className={`${studioScroll} grid auto-rows-max content-start gap-1 border-rule px-2.5 max-[960px]:hidden max-[1120px]:col-span-full max-[1120px]:grid-cols-[minmax(0,1fr)_3.75rem] max-[1120px]:items-center max-[1120px]:border-b max-[1120px]:bg-paper max-[1120px]:px-1 min-[1120px]:border-r min-[1120px]:py-5 ${stackedSection ? "" : "max-[1120px]:hidden"}`}
            aria-label="CV sections"
          >
            <h2 className="mx-3 mb-2 border-b border-rule pb-3 font-display text-[1.7rem] leading-tight font-semibold tracking-[-0.045em] text-ink max-[1120px]:hidden">
              Sections
            </h2>
            <div className="grid max-h-[min(30dvh,9rem)] grid-cols-6 gap-0.5 overflow-y-auto overscroll-contain p-1 [scrollbar-width:thin] min-[1120px]:contents">
              {nav}
            </div>
            {manageButton}
            <FileLabel
              className="mt-2 min-w-0 gap-1.5 px-2.5 text-muted max-[1120px]:hidden min-[1120px]:text-sm [&_small]:hidden [&_svg]:size-4"
              draft={draft}
            />
          </nav>
          {writing ? (
            <WriteDocument
              ref={paper}
              keyboardOpen={props.compact}
              previous={props.previous}
              remember={props.remember}
              key={draft.id}
              draft={draft}
              select={select}
              start={start}
              update={(patch) => {
                if (props.sourceId && patch.cv && patch.position) setLinkedField(patch.position);
                update(patch);
              }}
            />
          ) : (
            <>
              <div className={`min-h-0 min-w-0 ${view === "Page" ? "" : "max-[960px]:hidden"}`}>
                <button
                  type="button"
                  className="sr-only z-20 min-h-11 min-w-11 rounded-lg bg-white text-sm font-semibold text-cobalt focus:not-sr-only focus:absolute focus:px-3 max-[960px]:hidden"
                  onClick={() => focusOn("section-editor")}
                >
                  Skip to fields
                </button>
                <EditDocument draft={draft} preview={preview} select={select} />
              </div>
              <section
                id="section-editor"
                tabIndex={-1}
                aria-label={settings ? "Page settings" : "Section editor"}
                className={`flex min-h-0 min-w-0 flex-col border-rule min-[960px]:border-l ${view === "Page" ? "max-[960px]:hidden" : ""}`}
              >
                {settings && (
                  <PageSettings cv={cv} change={(cv) => update({ cv })} back={() => write()} />
                )}
                <div className={settings ? "hidden" : "flex min-h-0 flex-1 flex-col"}>
                  <div className="mx-auto flex w-full max-w-2xl shrink-0 items-center gap-2 border-b border-rule px-4 py-1 min-[960px]:py-2 min-[1120px]:px-5 min-[1120px]:py-3">
                    <h2 className="min-w-0 flex-1 font-display text-[1.75rem] leading-tight font-semibold tracking-[-0.045em] wrap-anywhere text-ink">
                      <span className="max-[960px]:hidden">{sectionTitle}</span>
                      <Button
                        ref={sectionTrigger}
                        aria-label={`Choose section · ${sectionTitle}`}
                        aria-haspopup="dialog"
                        aria-expanded={sectionDialog === "picker"}
                        className="-ml-2 max-w-[calc(100%+0.5rem)] gap-1.5 rounded-lg px-2 py-1 text-left text-[1.375rem] leading-tight font-semibold tracking-[-0.04em] text-ink hover:bg-tint min-[960px]:hidden"
                        onClick={(event) => {
                          event.currentTarget.focus({ preventScroll: true });
                          setSectionDialog("picker");
                        }}
                      >
                        <span className="line-clamp-2 min-w-0 wrap-anywhere">{sectionTitle}</span>
                        <ChevronDown className="size-5 shrink-0 rounded-full bg-marker p-0.5 text-ink" />
                      </Button>
                    </h2>
                    {!props.compact && item && rows.length > 0 && (
                      <Button
                        className="shrink-0 gap-1.5 rounded-lg border border-rule bg-white px-2.5 text-sm font-semibold hover:bg-tint max-[360px]:px-2"
                        id="add"
                        onClick={add}
                      >
                        <Plus size={16} />
                        <span>
                          Add <span className="max-[380px]:sr-only">{item}</span>
                        </span>
                      </Button>
                    )}
                    <div className="min-[960px]:hidden">
                      {props.compact ? (
                        <HideKeyboard onHide={() => sectionTrigger.current?.focus({ preventScroll: true })} />
                      ) : original}
                    </div>
                  </div>
                  <div
                    key={section}
                    className={`${studioScroll} mx-auto flex w-full max-w-2xl flex-col gap-3 scroll-py-4 px-4 pt-4 pb-8 min-[1240px]:px-5`}
                  >
                    {draft.pending.length > 0 && (
                      <details
                        className="group shrink-0"
                        open={sourcesOpen}
                        onToggle={(event) => setSourcesOpen(event.currentTarget.open)}
                      >
                        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg bg-tint px-3 py-2 text-sm font-medium text-ink group-open:mb-2 hover:bg-marker/40 [&::-webkit-details-marker]:hidden">
                          {props.sources.count ? (
                            <CircleAlert size={16} className="text-[#9c5816]" />
                          ) : (
                            <FileText size={16} />
                          )}
                          {props.sources.count ? `${props.sources.count} to review` : "Reviewed items"}
                          <ChevronDown size={16} className="ml-auto group-open:rotate-180" />
                        </summary>
                        <Sources
                          {...props}
                          linking={{
                            sourceId: props.sourceId,
                            target: linkedField,
                            select: setLinkedField,
                            finish: () => {
                              setReadingSource(true);
                              setLinkedField(undefined);
                              props.finish();
                            },
                          }}
                          preview={preview}
                        />
                      </details>
                    )}
                    {cards}
                    {!rows.length && item && (
                      <div className={`${panel} grid justify-items-center gap-3 p-6 text-center`}>
                        <Icon size={24} />
                        <h2 className={subheading}>No {sectionTitle?.toLowerCase()}</h2>
                        <p className="text-muted">
                          Add {kind === "Custom" ? "an" : "a"} {item} or leave this section out of your
                          PDF.
                        </p>
                        <Button variant="primary" id="add" onClick={add}>
                          <Plus />
                          Add your first {item}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
        <div className="sr-only" aria-live="polite">
          {speech}
        </div>
        {preview.reader && (
          <Viewer preview={preview} mode="Edit" source={showSource ? undefined : selected?.source} />
        )}
      </main>
      {!props.compact && (
        <footer className="grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(4.5rem,1.25fr)] gap-1 border-t border-rule bg-paper px-2 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] min-[560px]:pt-0.5 min-[560px]:pb-[calc(2px+env(safe-area-inset-bottom))] min-[960px]:hidden">
          {(["Write", "Fields", "Page", "Layout"] as const).map((name) => {
            const TabIcon = {
              Write: PencilLine,
              Fields: ListFilter,
              Page: FileText,
              Layout: SlidersHorizontal,
            }[name];
            return (
              <Button
                key={name}
                className="gap-1 text-xs text-muted aria-pressed:bg-marker/70 aria-pressed:font-semibold aria-pressed:text-ink max-[560px]:flex-col min-[560px]:text-sm"
                aria-pressed={view === name}
                onClick={() => {
                  if (name === "Write") write();
                  else if (name === "Fields") select(position);
                  else setView(name);
                }}
              >
                <TabIcon size={18} />
                {name}
              </Button>
            );
          })}
          {actions}
        </footer>
      )}
      {sectionDialog === "picker" && (
        <Modal title="CV sections" close={() => setSectionDialog(undefined)}>
          <div className="grid max-h-[calc(var(--vh)-184px)] min-h-11 gap-1 overflow-y-auto overscroll-contain min-[560px]:landscape:grid-cols-2">
            {choices.map(({ id, title, Icon, issue }) => (
              <Button
                key={id}
                ref={id === section ? pickedSection : undefined}
                aria-pressed={id === section}
                className={`${activeSectionStyle} min-h-12 justify-start gap-3 px-3 py-2 text-left text-ink focus-visible:-outline-offset-3! min-[560px]:landscape:min-h-11 min-[560px]:landscape:gap-2`}
                onClick={() => choose(id)}
              >
                <Icon className="size-[18px] shrink-0" />
                <span className="mr-auto min-w-0 wrap-anywhere">{title}</span>
                {issue && (
                  <span className="shrink-0 text-[#8e4209]">
                    <CircleAlert size={16} />
                    <span className="sr-only">{issue.message}</span>
                  </span>
                )}
                {id === section && <Check className="size-5 shrink-0" />}
              </Button>
            ))}
          </div>
          <div className="mt-3 border-t border-rule pt-3">
            <Button
              className="w-full gap-2 border border-ink/30 px-3 font-semibold"
              aria-haspopup="dialog"
              onClick={() => setSectionDialog("manage")}
            >
              <ListTree size={18} />
              Manage sections
            </Button>
          </div>
        </Modal>
      )}
      {sectionDialog === "manage" && (
        <ManageSections cv={cv} close={() => setSectionDialog(undefined)} apply={applySections} />
      )}
    </>
  );
}
