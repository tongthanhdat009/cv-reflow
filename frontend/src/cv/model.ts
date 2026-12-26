import { z } from "zod";
import { fontIds } from "./fonts.ts";
import { type Formatting, formattingSchema } from "./format.ts";
import { templateIds } from "./templates.ts";

export const sections = ["Contact", "Summary", "Experience", "Education", "Skills", "Projects"] as const;
export const steps = ["Upload", "Review", "Edit", "Export"] as const;
export type Section = (typeof sections)[number];
export type Step = (typeof steps)[number];

export const fields = {
  Contact: ["Full name", "Role title", "Email", "Phone", "Location", "Website", "Additional details"],
  Summary: ["Summary"],
  Experience: ["Job title", "Company", "Location", "Start date", "End date", "Link", "Description"],
  Education: ["School", "Degree", "Year or period", "Description"],
  Skills: ["Skill", "Group"],
  Projects: ["Project name", "Subtitle", "Year or period", "Link", "Description"],
  Custom: ["Title", "Subtitle", "Year or period", "Link", "Description"],
} as const;

export type Field = (typeof fields)[keyof typeof fields][number];
export const itemNames: Partial<Record<keyof typeof fields, string>> = {
  Experience: "role",
  Education: "school",
  Skills: "skill",
  Projects: "project",
  Custom: "entry",
};

const rowSchema = z.object({
  id: z.string().regex(/\S/),
  values: z.record(z.string(), z.string()),
  formatting: formattingSchema.optional(),
  fieldFormatting: z.record(z.string(), formattingSchema.optional()).optional(),
  linkLabels: z.array(z.object({ text: z.string().min(1), uri: z.string() })).optional(),
  current: z.boolean().optional(),
  acceptedBlank: z.boolean().optional(),
  importedDate: z.boolean().optional(),
  source: z
    .object({
      page: z.number().int().positive(),
      lineIndex: z.number().int().nonnegative().nullish(),
      text: z.string(),
      match: z.string(),
    })
    .optional(),
  lastValid: z.record(z.string(), z.string()).optional(),
});

const customId = z
  .templateLiteral(["custom:", z.string()])
  .refine((id) => /^custom:[A-Za-z0-9_-]+$/.test(id));
const sectionId = z.union([z.enum(sections), customId]);
export type SectionId = z.infer<typeof sectionId>;
const headingSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[^\p{Cc}\p{Zl}\p{Zp}]+$/u),
  hidden: z.boolean(),
  pageBreak: z.boolean().optional(),
});
const layoutItemSchema = z.union([
  headingSchema.extend({ id: z.enum(sections) }).strict(),
  headingSchema.extend({ id: customId, rows: z.array(rowSchema) }).strict(),
]);
export type LayoutItem = z.infer<typeof layoutItemSchema>;
export type Row = z.infer<typeof rowSchema>;

export function isParagraph(field: string) {
  return field === "Summary" || field === "Description";
}

export function isTitle(field: string) {
  return ["Full name", "Role title", "Job title", "School", "Project name", "Title"].includes(field);
}

export function canWrite(field: Field) {
  return (
    isTitle(field) ||
    isParagraph(field) ||
    field === "Company" ||
    field === "Degree" ||
    field === "Subtitle"
  );
}

export function formattingOf(row: Row | undefined, field: string) {
  return isParagraph(field) ? row?.formatting : row?.fieldFormatting?.[field];
}

export function editText(row: Row, field: Field, value: string, formatting?: Formatting): Row {
  const values = { ...row.values, [field]: value };
  if (isParagraph(field)) return { ...row, values, formatting };
  return { ...row, values, fieldFormatting: { ...row.fieldFormatting, [field]: formatting } };
}

const cvData = z.strictObject({
  Contact: z.array(rowSchema).length(1),
  Summary: z.array(rowSchema).length(1),
  Experience: z.array(rowSchema),
  Education: z.array(rowSchema),
  Skills: z.array(rowSchema),
  Projects: z.array(rowSchema),
  layout: z.array(layoutItemSchema).optional(),
  font: z.enum(fontIds).optional(),
  typesetting: z
    .strictObject({
      size: z.number().min(-1.5).max(2),
      spacing: z.number().min(0.8).max(1.4),
      margin: z.number().min(12).max(24),
    })
    .optional(),
});
export type CV = z.infer<typeof cvData>;
export const defaultTypesetting = { size: 0, spacing: 1, margin: 18 };

function isStandard(id: SectionId): id is Section {
  return !id.startsWith("custom:");
}

export function kindOf(id: SectionId) {
  return isStandard(id) ? id : "Custom";
}

function standardItem(id: Section): LayoutItem {
  return { id, title: id, hidden: false };
}

export function layoutOf(cv: CV): LayoutItem[] {
  return [standardItem("Contact"), ...(cv.layout ?? sections.slice(1).map(standardItem))];
}

export function rowsOf(cv: CV, id: SectionId): Row[] {
  if (isStandard(id)) return cv[id];
  const item = cv.layout?.find((block) => block.id === id);
  return item && "rows" in item ? item.rows : [];
}

export function withRows(cv: CV, id: SectionId, rows: Row[]): CV {
  if (isStandard(id)) return { ...cv, [id]: rows };
  return {
    ...cv,
    layout: cv.layout?.map((item) => (item.id === id && "rows" in item ? { ...item, rows } : item)),
  };
}

function isSectionField(section: SectionId, field: string) {
  return fields[kindOf(section)].some((name) => name === field);
}

export const cvSchema = cvData.refine((cv) => {
  const layout = layoutOf(cv);
  const sectionIds = new Set(layout.map((item) => item.id));
  if (sectionIds.size !== layout.length || !sections.every((id) => sectionIds.has(id))) return false;
  const titles = new Set(layout.map((item) => item.title.normalize("NFC").toLowerCase()));
  if (titles.size !== layout.length) return false;
  const ids = new Set<string>();
  for (const { id } of layout) {
    for (const row of rowsOf(cv, id)) {
      if (ids.has(row.id)) return false;
      ids.add(row.id);
      if (row.current && id !== "Experience") return false;
      if (!Object.keys(row.values).every((field) => isSectionField(id, field))) return false;
    }
  }
  return true;
});
const targetSchema = z
  .object({ section: sectionId, id: z.string(), field: z.string() })
  .refine(({ section, field }) => isSectionField(section, field));
const pendingSchema = z.object({
  id: z.string(),
  page: z.number().int().positive(),
  text: z.string(),
  decision: z.union([z.literal("skip"), targetSchema.refine(({ id }) => id.trim() !== "")]).optional(),
});
export const draftSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    file: z.instanceof(Blob),
    pages: z.number().int().positive(),
    imported: cvSchema,
    cv: cvSchema,
    template: z.enum(templateIds).default("classic"),
    pending: z.array(pendingSchema),
    step: z.enum(["Review", "Edit", "Export"]),
    position: targetSchema,
    savedAt: z.number(),
  })
  .refine(({ cv, imported, position, pending, pages }) => {
    if (pending.some((item) => item.page > pages)) return false;
    if (new Set(pending.map((item) => item.id)).size !== pending.length) return false;
    if ([...cv.Experience, ...imported.Experience].some((row) => row.source && row.source.page > pages))
      return false;
    if (!layoutOf(cv).some((item) => item.id === position.section)) return false;
    const rows = rowsOf(cv, position.section);
    if (!rows.length)
      return position.id === "" && position.field === fields[kindOf(position.section)][0];
    return rows.some((row) => row.id === position.id);
  });
export type Draft = z.infer<typeof draftSchema>;
export type Target = z.infer<typeof targetSchema>;
export type Pending = z.infer<typeof pendingSchema>;
export type Issue = Target & { kind: "email" | "date" | "check" | "empty"; message: string };

export function entry(values: Partial<Record<Field, string>> = {}): Row {
  return { id: crypto.randomUUID(), values };
}

export function emptyCV(): CV {
  return {
    Contact: [entry()],
    Summary: [entry()],
    Experience: [],
    Education: [],
    Skills: [],
    Projects: [],
  };
}

export function skillGroups(rows: Row[]) {
  const groups: { name: string; rows: Row[] }[] = [];
  for (const row of rows) {
    const name = row.values.Group ?? "";
    const last = groups.at(-1);
    if (last?.name === name) last.rows.push(row);
    else groups.push({ name, rows: [row] });
  }
  return groups;
}

export function newDraft(
  name: string,
  file: Blob,
  pages: number,
  cv: CV,
  pending: Pending[] = [],
): Draft {
  return draftSchema.parse({
    id: crypto.randomUUID(),
    name,
    file,
    pages,
    imported: cv,
    cv,
    pending,
    step: "Review",
    position: firstTarget(cv, "Contact"),
    savedAt: Date.now(),
  });
}

export function applyLayout(
  draft: Draft,
  layout: LayoutItem[],
  open?: SectionId,
): Pick<Draft, "cv" | "position" | "step"> {
  const cv = { ...draft.cv, layout };
  if (draft.step === "Export" && !open) {
    const error = issues(cv).find((issue) => issue.kind !== "check");
    if (error) {
      const { section, id, field } = error;
      return { cv, position: { section, id, field }, step: "Edit" };
    }
  }
  const current = draft.position;
  const active = layoutOf(cv).find((item) => item.id === (open ?? current.section) && !item.hidden);
  const position = active?.id === current.section ? current : firstTarget(cv, active?.id ?? "Contact");
  return { cv, position, step: open ? "Edit" : draft.step };
}

export function firstTarget(cv: CV, section: SectionId): Target {
  return { section, id: rowsOf(cv, section)[0]?.id ?? "", field: fields[kindOf(section)][0] };
}

export function visibleValue(row: Row, field: string) {
  if (field === "End date" && row.current) return "Present";
  return row.values[field]?.trim() ?? "";
}

export function hasData(row: Row) {
  return Boolean(row.current || Object.values(row.values).some((value) => value.trim()));
}

function rowName(row: Row, section: SectionId) {
  if (section !== "Experience") return visibleValue(row, fields[kindOf(section)][0]);
  const company = visibleValue(row, "Company");
  if (company) return company;
  const dates = [visibleValue(row, "Start date"), visibleValue(row, "End date")];
  return [visibleValue(row, "Job title"), dates.filter(Boolean).join(" – ")].filter(Boolean).join(" · ");
}

export function rowLabel(rows: Row[], section: SectionId, index: number): string {
  const row = rows[index];
  const item = itemNames[kindOf(section)] ?? section;
  if (!row || !hasData(row)) return `Empty ${item} ${index + 1}`;

  const name = rowName(row, section);
  let matches = rows.filter((other) => rowName(other, section) === name && hasData(other));
  const parts = [name];
  if (section === "Experience" && visibleValue(row, "Company")) {
    for (const detail of ["Job title", "Start date", "End date"]) {
      if (matches.length === 1) break;
      const value = visibleValue(row, detail);
      if (!value) continue;
      parts.push(value);
      matches = matches.filter((other) => visibleValue(other, detail) === value);
    }
  }
  if (!name || matches.length > 1) {
    const rank = matches.filter((other) => other.id < row.id).length + 1;
    if (!name) return `${item} ${rank}`;
    parts.push(String(rank));
  }
  return parts.join(" · ");
}

export function sourceLineIndex(lines: { text: string }[], source: NonNullable<Row["source"]>) {
  const index = source.lineIndex;
  if (index === null) return -1;
  if (index !== undefined) return lines[index]?.text.includes(source.text) ? index : -1;
  // Older drafts have no line index. Highlight only unambiguous matches.
  const matches = (line: { text: string }) => line.text.includes(source.text);
  const first = lines.findIndex(matches);
  return first === lines.findLastIndex(matches) ? first : -1;
}

export function isPending(source: Pending, cv: CV) {
  const target = source.decision;
  if (target === "skip") return false;
  if (!target) return true;
  if (!layoutOf(cv).some((item) => item.id === target.section && !item.hidden)) return true;
  const row = rowsOf(cv, target.section).find((r) => r.id === target.id);
  return !row || !visibleValue(row, target.field);
}

export const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function parseDate(input: string) {
  const value = input.trim();
  const numeric = /^(\d{1,2})\/(\d{4})$/.exec(value);
  const iso = /^(\d{4})-(\d{1,2})$/.exec(value);
  const english = /^([a-z]+)\s+(\d{4})$/i.exec(value);
  if (/^\d{4}$/.test(value)) return { year: Number(value), month: 0 };
  if (!numeric && !iso && !english) return null;
  const year = Number(numeric?.[2] ?? iso?.[1] ?? english?.[2]);
  const month = english
    ? months.findIndex((name) =>
        [name, name.slice(0, 3)].some((part) => part.toLowerCase() === english[1]?.toLowerCase()),
      ) + 1
    : Number(numeric?.[1] ?? iso?.[2]);
  return month >= 1 && month <= 12 ? { year, month } : null;
}

const emailAddress = z.email().refine((value) => !value.split("@")[1]?.includes("-."));

export function issues(cv: CV): Issue[] {
  const result: Issue[] = [];
  const contact = cv.Contact[0];
  const visible = layoutOf(cv).filter((item) => !item.hidden);
  if (!visible.some((item) => rowsOf(cv, item.id).some(hasData))) {
    return [
      {
        ...firstTarget(cv, "Contact"),
        kind: "empty",
        message: "Add at least one detail to export your CV.",
      },
    ];
  }
  if (contact?.values.Email?.trim() && !emailAddress.safeParse(contact.values.Email.trim()).success) {
    result.push({
      section: "Contact",
      id: contact.id,
      field: "Email",
      kind: "email",
      message: "Enter an email like name@example.com.",
    });
  }
  if (!visible.some((item) => item.id === "Experience")) return result;
  for (const row of cv.Experience) {
    const target = { section: "Experience", id: row.id } as const;
    const start = parseDate(row.values["Start date"] ?? "");
    const end = parseDate(row.values["End date"] ?? "");
    for (const field of ["Start date", "End date"]) {
      if (field === "End date" && row.current) continue;
      if (visibleValue(row, field) && !parseDate(visibleValue(row, field))) {
        result.push({
          ...target,
          field,
          kind: "date",
          message: "Enter a month and year like 04/2024, or a year like 2024.",
        });
      }
    }
    if (row.current) continue;
    if (
      start &&
      end &&
      (end.year < start.year ||
        (end.year === start.year && end.month && start.month && end.month < start.month))
    ) {
      const earliest = start.month ? `${months[start.month - 1]} ${start.year}` : start.year;
      result.push({
        ...target,
        field: "End date",
        kind: "date",
        message: `End date must be ${earliest} or later.`,
      });
    }
    if ((row.source || row.importedDate) && !row.acceptedBlank && !visibleValue(row, "End date")) {
      result.push({
        ...target,
        field: "End date",
        kind: "check",
        message: "End date is blank.",
      });
    }
  }
  return result.sort((a, b) => Number(a.kind === "check") - Number(b.kind === "check"));
}

export function fixLabel(errors: Issue[]) {
  if (errors.length > 1) return `Fix ${errors.length} errors`;
  switch (errors[0]?.kind) {
    case "empty":
      return "Add details";
    case "email":
      return "Fix email";
    case "date":
      return "Fix date";
    case "check":
      return "Check date";
    default:
      return "Preview PDF";
  }
}

export function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export function shortName(name: string) {
  return name.length > 30 ? `${name.slice(0, 15)}…${name.slice(-11)}` : name;
}
