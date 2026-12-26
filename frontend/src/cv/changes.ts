import { describeFormatting } from "./format.ts";
import { fontNames } from "./fonts.ts";
import {
  type CV,
  defaultTypesetting,
  fields,
  firstTarget,
  formattingOf,
  hasData,
  kindOf,
  type LayoutItem,
  layoutOf,
  type Row,
  rowLabel,
  rowsOf,
  skillGroups,
  type SectionId,
  type Target,
  visibleValue,
} from "./model.ts";

export type Change = Target & {
  key: string;
  label: string;
  before: string;
  after: string;
  removed?: boolean;
  manage?: true;
  pageSettings?: true;
};

function compareById<T extends { id: string }>(before: T[], after: T[]) {
  const previous = new Map(before.map((item) => [item.id, item]));
  const current = new Map(after.map((item) => [item.id, item]));
  const oldOrder = before.filter((item) => current.has(item.id));
  const newOrder = after.filter((item) => previous.has(item.id));
  const firstMove = newOrder.find((item, i) => item.id !== oldOrder[i]?.id);
  const items = [...after, ...before.filter((item) => !current.has(item.id))];
  return { previous, current, oldOrder, newOrder, firstMove, items };
}

function content(row: Row, section: SectionId) {
  return fields[kindOf(section)]
    .map((field) => visibleValue(row, field))
    .filter(Boolean)
    .join(" · ");
}

export function changesSinceImport(original: CV, cv: CV) {
  const changes: Change[] = [];
  const layout = compareById(layoutOf(original), layoutOf(cv));
  const manage = { ...firstTarget(cv, "Contact"), manage: true } as const;
  const beforeStyle = original.typesetting ?? defaultTypesetting;
  if (original.font !== cv.font) {
    changes.push({
      ...firstTarget(cv, "Contact"),
      key: "document-font",
      pageSettings: true,
      label: "Document font",
      before: original.font ? fontNames[original.font] : "Template default",
      after: cv.font ? fontNames[cv.font] : "Template default",
    });
  }
  const afterStyle = cv.typesetting ?? defaultTypesetting;
  const pageStyle = (settings: typeof defaultTypesetting) =>
    [
      settings.size ? `${settings.size > 0 ? "+" : ""}${settings.size} pt` : "Template size",
      `${Math.round(settings.spacing * 100)}% spacing`,
      `${settings.margin} mm margins`,
    ].join(" · ");
  if (pageStyle(beforeStyle) !== pageStyle(afterStyle)) {
    changes.push({
      ...firstTarget(cv, "Contact"),
      key: "page-style",
      pageSettings: true,
      label: "Page layout",
      before: pageStyle(beforeStyle),
      after: pageStyle(afterStyle),
    });
  }
  if (layout.firstMove) {
    const headings = (items: LayoutItem[]) =>
      items
        .slice(1)
        .map((item) => item.title)
        .join(" → ");
    changes.push({
      ...manage,
      key: "section-order",
      label: "Section order",
      before: headings(layout.oldOrder),
      after: headings(layout.newOrder),
    });
  }
  for (const item of layout.items) {
    const { id, title, hidden } = item;
    const old = layout.previous.get(id);
    if (old && !!old.pageBreak !== !!item.pageBreak)
      changes.push({
        ...firstTarget(cv, id),
        key: `page-break:${id}`,
        label: `${title} · Page break`,
        before: old.pageBreak ? "New page" : "Automatic",
        after: item.pageBreak ? "New page" : "Automatic",
        pageSettings: true,
      });
    const before = rowsOf(original, id);
    const after = rowsOf(cv, id);
    if (!layout.current.has(id) || (!old && !after.some(hasData))) {
      const heading = hidden ? `${title} (hidden)` : title;
      changes.push({
        ...manage,
        key: `section:${id}`,
        label: "Section",
        before: old
          ? [heading, ...before.filter(hasData).map((row) => content(row, id))].join("\n")
          : "",
        after: old ? "" : heading,
      });
      continue;
    }
    if (old && old.title !== title) {
      changes.push({
        ...manage,
        key: `heading:${id}`,
        label: "Section heading",
        before: old.title,
        after: title,
      });
    }
    if (old && old.hidden !== hidden) {
      changes.push({
        ...manage,
        key: `visibility:${id}`,
        label: `${title} visibility`,
        before: old.hidden ? "Hidden" : "Visible",
        after: hidden ? "Hidden" : "Visible",
      });
    }
    changes.push(...rowChanges(item, before, after));
  }
  return changes;
}

function rowChanges({ id: section, title, hidden }: LayoutItem, before: Row[], after: Row[]) {
  const changes: Change[] = [];
  const isList = section !== "Contact" && section !== "Summary";
  const rowsByCurrentId =
    !isList && before[0] && after[0] ? [{ ...before[0], id: after[0].id }] : before;
  const { previous, current, oldOrder, newOrder, firstMove, items } = compareById(
    rowsByCurrentId.filter(hasData),
    after.filter(hasData),
  );
  const kind = kindOf(section);
  const firstField = fields[kind][0];
  const target = hidden ? { section, manage: true as const } : { section };
  const heading = hidden ? `${title} (hidden)` : title;
  if (section === "Skills") {
    for (const group of skillGroups(after)) {
      const head = group.rows[0];
      if (!head) continue;
      const members = group.rows.flatMap((row) => {
        const original = previous.get(row.id);
        return original && current.has(row.id) ? [{ row, from: visibleValue(original, "Group") }] : [];
      });
      const nextName = group.name.trim();
      const first = members[0];
      if (!first) continue;
      if (members.some(({ from }) => from !== first.from)) {
        for (const { row, from } of members) {
          if (from === nextName) continue;
          changes.push({
            ...target,
            key: `skill-move:${row.id}`,
            id: row.id,
            field: "Skill",
            label: `Moved skill · ${rowLabel(after, section, after.indexOf(row))}`,
            before: from,
            after: nextName,
          });
        }
        continue;
      }
      if (first.from === nextName) continue;
      changes.push({
        ...target,
        key: `group:${head.id}`,
        id: head.id,
        field: "Group",
        label: `Skill group · ${visibleValue(head, "Skill") || nextName}`,
        before: first.from,
        after: nextName,
      });
    }
  }
  if (firstMove) {
    const names = (rows: Row[], order: Row[]) =>
      order
        .filter((_, i) => section !== "Skills" || oldOrder[i]?.id !== newOrder[i]?.id)
        .map((row) => {
          const index = rows.indexOf(row);
          const label = rowLabel(rows, section, index);
          return section === "Skills" ? `${index + 1}. ${label}` : label;
        })
        .join(" → ");
    changes.push({
      ...target,
      key: `order:${section}`,
      id: firstMove.id,
      field: firstField,
      label: `${heading} order`,
      before: names(before, oldOrder),
      after: names(after, newOrder),
    });
  }
  for (const row of items) {
    const old = previous.get(row.id);
    const next = current.get(row.id);
    const rows = next ? after : before;
    const name = () => rowLabel(rows, section, rows.indexOf(row));
    if (isList && (!old || !next)) {
      const removed = !next && !after.some((item) => item.id === row.id);
      changes.push({
        ...target,
        key: `row:${section}:${row.id}`,
        id: row.id,
        ...(removed && { removed: true }),
        field: firstField,
        label: kind === "Custom" && items.length === 1 ? heading : `${heading} · ${name()}`,
        before: old ? content(row, section) : "",
        after: next ? content(row, section) : "",
      });
      continue;
    }
    for (const field of fields[kind]) {
      if (field === "Group") continue;
      let left = old ? visibleValue(old, field) : "";
      let right = next ? visibleValue(next, field) : "";
      const formattingOnly = left === right;
      if (formattingOnly) {
        const beforeFormat = formattingOf(old, field);
        const afterFormat = formattingOf(next, field);
        if (!left || JSON.stringify(beforeFormat) === JSON.stringify(afterFormat)) continue;
        left = describeFormatting(beforeFormat);
        right = describeFormatting(afterFormat);
        if (left === right) right += " (selection changed)";
      }
      if (field === "Description") {
        // Omit identical leading sentences, preserving line breaks and spacing in the diff.
        for (const sentence of left.split(/(?<=[.!?]\s)/)) {
          if (left === sentence || right === sentence || !right.startsWith(sentence)) break;
          left = left.slice(sentence.length);
          right = right.slice(sentence.length);
        }
      }
      let label: string = section === "Summary" ? heading : field;
      if (isList) {
        label = `${field} · ${name()}`;
        if (heading !== section) label += ` · ${heading}`;
      }
      if (formattingOnly) label += " · Formatting";
      changes.push({
        ...target,
        key: `field:${section}:${field}:${row.id}`,
        id: row.id,
        field,
        label,
        before: left,
        after: right,
      });
    }
  }
  return changes;
}
