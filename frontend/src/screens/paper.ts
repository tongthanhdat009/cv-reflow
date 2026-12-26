import { closeHistory, redo, undo } from "prosemirror-history";
import { Fragment, type Node, Slice } from "prosemirror-model";
import { TextSelection } from "prosemirror-state";
import type { EditorState } from "prosemirror-state";
import {
  type CV,
  type Field,
  type Row,
  type Target,
  type SectionId,
  editText,
  firstTarget,
  formattingOf,
  kindOf,
  layoutOf,
  rowsOf,
  skillGroups,
  visibleValue,
  withRows,
} from "../cv/model.ts";
import { descriptionLinks } from "../pdf/links.ts";
import type { TemplateId } from "../cv/templates.ts";
import { createEditor, paragraphs, readText, schema } from "./richText.ts";

const detailStyle =
  "block min-h-11 min-w-11 max-w-full cursor-pointer whitespace-pre-wrap wrap-anywhere text-left hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2";
const suffix =
  "max-[560px]:text-[0.88em] min-[560px]:float-right min-[560px]:ml-4 min-[560px]:max-w-2/5 text-[0.93em] tabular-nums";
const titleStyle = "font-bold [font-family:var(--title-face)] [font-size:var(--title-size)]";
const headerStyle =
  "bg-(--header-bg) text-(--header-ink) caret-current [text-align:var(--name-align)]! [box-shadow:var(--gutter)_0_var(--header-bg),calc(-1*var(--gutter))_0_var(--header-bg)]";

export function paperState(cv: CV, start?: Target, template: TemplateId = "classic") {
  const nodes: Node[] = [];
  function detail(target: Target, label: string, text: string, variant = "") {
    if (text)
      nodes.push(schema.node("detail", { target, label, text, variant: `${detailStyle} ${variant}` }));
  }
  for (const { id: section, title, hidden } of layoutOf(cv)) {
    if (hidden) continue;
    const rows = rowsOf(cv, section);
    const first = firstTarget(cv, section);
    if (section !== "Contact") {
      detail(
        first,
        `Edit ${title} details`,
        title,
        "mt-2 clear-both font-bold [font-family:var(--section-face)] [font-size:var(--section-size)] tracking-[var(--tracking)] text-(--accent) [text-transform:var(--case)]",
      );
    }
    if (!rows.length) detail(first, `Add to ${title}`, "+ Add entry", "text-sm text-[#437260]");
    if (section === "Skills") {
      for (const group of skillGroups(rows)) {
        const head = group.rows[0];
        if (!head) continue;
        const skills = group.rows
          .map((row) => visibleValue(row, "Skill"))
          .filter(Boolean)
          .join(", ");
        detail(
          { section, id: head.id, field: "Skill" },
          "Edit skills",
          (group.name ? `${group.name}: ` : "") + (skills || "Add a skill"),
        );
      }
      continue;
    }
    for (const [index, row] of rows.entries()) {
      const target = (field: Field): Target => ({ section, id: row.id, field });
      function field(name: Field, variant = "") {
        nodes.push(
          schema.node(
            "field",
            { target: target(name), variant },
            paragraphs(row.values[name] ?? "", formattingOf(row, name)),
          ),
        );
      }
      if (section === "Contact") {
        field(
          "Full name",
          `${headerStyle} pt-6 min-[560px]:pt-(--header-inset) font-bold leading-tight [font-family:var(--name-face)] [font-size:var(--name-size)] [text-transform:var(--name-case)]`,
        );
        field(
          "Role title",
          `${headerStyle} font-bold [font-family:var(--title-face)] [font-size:var(--role-size)]`,
        );
        const contacts = ["Location", "Email", "Phone", "Additional details", "Website"];
        const text = contacts
          .map((key) => visibleValue(row, key))
          .filter(Boolean)
          .join(" · ");
        detail(
          target("Email"),
          "Edit contact details",
          text || "Add contact details",
          `${headerStyle} w-full pt-1 pb-3 [border-bottom:var(--header-rule)] [font-size:var(--contact-size)]`,
        );
      } else if (section === "Summary") {
        field("Summary");
      } else {
        const gap = index ? " mt-[1.05em]" : "";
        if (section === "Experience") {
          const dates = [visibleValue(row, "Start date"), visibleValue(row, "End date")].filter(Boolean);
          detail(target("Start date"), "Edit dates", dates.join(" to "), suffix + gap);
          field("Job title", titleStyle + gap);
          detail(target("Location"), "Edit location", visibleValue(row, "Location"), suffix);
          field("Company", "[font-weight:var(--company-weight)]");
        } else {
          detail(
            target("Year or period"),
            "Edit year or period",
            visibleValue(row, "Year or period"),
            suffix + gap,
          );
          if (section === "Education") {
            field("School", titleStyle + gap);
            field("Degree");
          } else {
            field(kindOf(section) === "Projects" ? "Project name" : "Title", titleStyle + gap);
            if (row.values.Subtitle || (start?.id === row.id && start.field === "Subtitle"))
              field("Subtitle");
          }
        }
        detail(
          target("Link"),
          "Edit link",
          descriptionLinks(row).remaining,
          "text-(--accent) underline",
        );
        if (
          section !== "Education" ||
          row.values.Description ||
          (start?.id === row.id && start.field === "Description")
        )
          field("Description", "mt-0.5");
      }
    }
  }
  return createEditor(schema.node("doc", { font: cv.font ?? null, template }, nodes));
}

// Mapping a replaced field through history can leave an event with no surviving steps.
function skipExpiredEdits(state: EditorState) {
  for (const command of [undo, redo]) {
    let next = state;
    do {
      state = next;
      command(state, (tr) => {
        if (!tr.docChanged) next = state.apply(tr.setSelection(state.selection));
      });
    } while (next !== state);
  }
  return state;
}

function fieldKey({ section, id, field }: Target) {
  return JSON.stringify([section, id, field]);
}

export function resumePaper(previous: EditorState | undefined, fresh: EditorState) {
  if (!previous) return fresh;
  const before = previous.doc;
  const after = fresh.doc;
  if (before.eq(after)) return previous;
  const tr = previous.tr;
  if (before.attrs.template !== after.attrs.template)
    tr.setDocAttribute("template", after.attrs.template);
  const positions = new Map<string, { node: Node; pos: number }>();
  before.forEach((node, pos) => {
    if (node.type === schema.nodes.field) positions.set(fieldKey(node.attrs.target), { node, pos });
  });
  // Keep each unchanged field in place so ProseMirror maps its history across inserted or removed rows.
  let oldStart = 0;
  let newStart = 0;
  function syncGap(oldEnd: number, newEnd: number) {
    const removed = before.content.cut(oldStart, oldEnd);
    const added = after.content.cut(newStart, newEnd);
    if (!removed.eq(added)) tr.replaceWith(newStart, newStart + removed.size, added);
  }
  after.forEach((node, pos) => {
    if (node.type !== schema.nodes.field) return;
    const old = positions.get(fieldKey(node.attrs.target));
    if (!old || old.pos < oldStart || !node.content.eq(old.node.content)) return;
    syncGap(old.pos, pos);
    if (!node.sameMarkup(old.node)) tr.setNodeMarkup(pos, node.type, node.attrs);
    oldStart = old.pos + old.node.nodeSize;
    newStart = pos + node.nodeSize;
  });
  syncGap(before.content.size, after.content.size);
  if (!tr.doc.content.eq(after.content)) return fresh;
  const resumed = tr.docChanged
    ? skipExpiredEdits(previous.apply(tr.setMeta("addToHistory", false)))
    : previous;
  if (resumed.doc.attrs.font === after.attrs.font) return resumed;
  return resumed.apply(closeHistory(resumed.tr).setDocAttribute("font", after.attrs.font));
}

export function paperSelection(doc: Node, target: Target) {
  let fieldPosition: number | undefined;
  let detailPosition: number | undefined;
  let sectionPosition: number | undefined;
  const detailField = target.field === "End date" ? "Start date" : target.field;
  doc.forEach((node, pos) => {
    const block: Target = node.attrs.target;
    if (block.section !== target.section) return;
    sectionPosition ??= pos;
    if (block.id !== target.id) return;
    if (node.type === schema.nodes.field && block.field === target.field) fieldPosition = pos + 2;
    if (node.type === schema.nodes.detail && block.field === detailField) detailPosition = pos;
  });
  return {
    selection: fieldPosition === undefined ? undefined : TextSelection.create(doc, fieldPosition),
    detailPosition,
    sectionPosition,
  };
}

export function paperTarget(doc: Node, pos: number): Target | undefined {
  const resolved = doc.resolve(pos);
  if (resolved.depth) return resolved.node(1).attrs.target;
  return (resolved.nodeAfter ?? resolved.nodeBefore)?.attrs.target;
}

export function sameStructure(before: Node, after: Node) {
  if (before.childCount !== after.childCount) return false;
  for (let i = 0; i < after.childCount; i++) {
    if (!before.child(i).sameMarkup(after.child(i))) return false;
  }
  return true;
}

export function writePaper(cv: CV, before: Node, after: Node) {
  const changes = new Map<SectionId, Row[]>();
  after.forEach((node, _, i) => {
    if (node === before.child(i) || node.type !== schema.nodes.field) return;
    const { section, id, field }: Target & { field: Field } = node.attrs.target;
    const rows = changes.get(section) ?? [...rowsOf(cv, section)];
    const index = rows.findIndex((row) => row.id === id);
    const row = rows[index];
    if (!row) return;
    const { value, formatting } = readText(node);
    rows[index] = editText(row, field, value, formatting);
    changes.set(section, rows);
  });
  for (const [section, rows] of changes) cv = withRows(cv, section, rows);
  return { ...cv, font: after.attrs.font ?? undefined };
}

export function copyPaper(slice: Slice) {
  if (slice.content.firstChild?.isInline) return slice;
  const blocks: Node[] = [];
  slice.content.descendants((node) => {
    if (node.isTextblock) blocks.push(node);
    if (node.type === schema.nodes.detail) blocks.push(...paragraphs(node.attrs.text));
    return !node.isTextblock;
  });
  return new Slice(Fragment.fromArray(blocks), 1, 1);
}
