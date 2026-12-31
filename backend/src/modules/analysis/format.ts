import { randomUUID } from "node:crypto";
import { z } from "zod";

const standardKinds = ["Summary", "Experience", "Education", "Skills", "Projects"] as const;
const text = z
  .string()
  .trim()
  .refine((value) => !value.includes("\0"));
const lineNumber = z.number().int().nonnegative();
const coveredLines = z.array(z.number().int().positive());
const section = z.strictObject({
  kind: z.enum([...standardKinds, "Custom"]),
  title: text,
  entries: z.array(
    z.strictObject({ title: text, subtitle: text, period: text, link: text, description: text }),
  ),
});

export const extracted = z.strictObject({
  documentType: z.enum(["cv", "job_description", "other"]),
  contact: z.strictObject({
    name: text,
    roleTitle: text,
    roleLines: coveredLines,
    email: text,
    phone: text,
    location: text,
    website: text,
    additionalDetails: text,
  }),
  summary: text,
  experience: z.array(
    z.strictObject({
      role: text,
      roleBeforeStart: z.boolean(),
      company: text,
      employerLine: lineNumber,
      location: text,
      start: text,
      end: text,
      description: text,
      descriptionLines: coveredLines,
      dateLine: lineNumber,
    }),
  ),
  education: z.array(
    z.strictObject({ school: text, degree: text, period: text, description: text, coveredLines }),
  ),
  skills: z.array(z.strictObject({ group: text, items: z.array(text) })),
  projects: z.array(
    z.strictObject({
      name: text,
      subtitle: text,
      period: text,
      link: text,
      description: text,
      descriptionLines: coveredLines,
    }),
  ),
  sections: z.array(section),
  unplaced: z.array(lineNumber),
});

export function sourcePages(content: string) {
  return content
    .replace(/\f$/, "")
    .split("\f")
    .map((page) =>
      page
        .normalize("NFC")
        .split(/\r?\n/)
        .map((line) => line.trim().replace(/\s+/g, " "))
        .filter(Boolean),
    );
}

export const analysisFiles = { schema: "cv-analysis-v10.json", instructions: "cv-analysis-v10.md" };

export function promptFor(pages: string[][]) {
  let id = 0;
  return JSON.stringify(
    pages.map((lines, index) => ({
      page: index + 1,
      lines: lines.map((line) => [++id, line]),
    })),
  );
}

export class AnalysisError extends Error {
  readonly status: number;

  constructor(status: number, code: string) {
    super(code);
    this.status = status;
  }
}

function row(values: Record<string, string>) {
  return { id: randomUUID(), values };
}

type Standard = (typeof standardKinds)[number];
type Row = ReturnType<typeof row>;
type LayoutItem =
  | { id: Standard; title: string; hidden: boolean }
  | { id: `custom:${string}`; title: string; hidden: boolean; rows: Row[] };

function hasData(item: Row & { current?: boolean }) {
  return item.current || Object.values(item.values).some(Boolean);
}

function repeatsHeader(
  title: string,
  entries: z.infer<typeof section>["entries"],
  cv: Record<Standard | "Contact", Row[]>,
) {
  const key = headingKey(title).replace(/ \(\d+\)$/, "");
  if (headingKinds.get(key) === "Summary") {
    const content = entries.flatMap((entry) => Object.values(entry)).filter(Boolean).join(" ");
    const summary = cv.Summary[0]?.values.Summary;
    return Boolean(summary && paragraphKey(content) === paragraphKey(summary));
  }
  if (key !== "contact") return false;
  const contact = cv.Contact[0]?.values ?? {};
  const parts = (value: string) => value.normalize("NFC").split(/[\r\n|]+/).map((part) => part.trim());
  const fields = new Set(Object.values(contact).flatMap(parts).filter(Boolean));
  if (!fields.size) return false;
  return entries.every(({ title, ...rest }) => {
    const values = Object.values(rest).filter(Boolean);
    const label = Object.keys(contact).find((name) => headingKey(title) === headingKey(name));
    const repeatsLabel = label && values.includes(contact[label] ?? "");
    if (title && !repeatsLabel) values.push(title);
    return values.flatMap(parts).every((part) => fields.has(part));
  });
}

function buildLayout(sections: z.infer<typeof section>[], cv: Record<Standard | "Contact", Row[]>) {
  const layout: LayoutItem[] = [];
  const remaining = new Set(standardKinds);
  const titles = new Set(["contact"]);

  function uniqueTitle(title: string, fallback: string) {
    const base =
      title
        .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
        .trim()
        .normalize("NFC") || fallback;
    for (let index = 1; ; index++) {
      const suffix = index === 1 ? "" : ` (${index})`;
      const prefix = base
        .slice(0, 60 - suffix.length)
        .replace(/[\uD800-\uDBFF]$/, "")
        .trimEnd();
      const candidate = prefix + suffix;
      const key = candidate.toLowerCase();
      if (!titles.has(key)) {
        titles.add(key);
        return candidate;
      }
    }
  }

  function addStandard(id: Standard, title: string) {
    if (!remaining.delete(id)) return;
    layout.push({ id, title: uniqueTitle(title, id), hidden: !cv[id].some(hasData) });
  }

  if (cv.Summary.some(hasData) && !sections.some(({ kind }) => kind === "Summary")) {
    addStandard("Summary", "Summary");
  }
  for (const { kind, title, entries } of sections) {
    if (kind !== "Custom") {
      addStandard(kind, title);
      continue;
    }
    if (repeatsHeader(title, entries, cv)) continue;
    const rows = entries
      .map(({ title, subtitle, period, link, description }) =>
        row({
          Title: title,
          Subtitle: subtitle,
          "Year or period": period,
          Link: link,
          Description: description,
        }),
      )
      .filter(hasData);
    layout.push({
      id: `custom:${randomUUID()}`,
      title: uniqueTitle(title, kind),
      hidden: !rows.length,
      rows,
    });
  }
  for (const id of remaining) addStandard(id, id);
  return layout;
}

function dateInLine(line: string, date: string, phone: string) {
  if (!date) return false;
  const index = line.indexOf(date);
  if (index < 0 || index !== line.lastIndexOf(date)) return false;
  if (/^\d{4}$/.test(date)) {
    const digits = phone.replace(/\D/g, "");
    if (digits.includes(date) && line.replace(/\D/g, "").includes(digits)) return false;
    if (/(?:^|\D)\d{3}[.\s-]*$/.test(line.slice(0, index))) return false;
  }
  return !/[\p{L}\p{N}]/u.test(line.charAt(index - 1) + line.charAt(index + date.length));
}

function repeatsPeriod(location: string, start: string, end: string) {
  if (!start || !end) return false;
  const value = location.toLowerCase();
  if (!value.startsWith(start.toLowerCase()) || !value.endsWith(end.toLowerCase())) return false;
  const separator = value.slice(start.length, -end.length).trim();
  return /^(-|–|—|to|đến)$/.test(separator);
}

function roleFromInlineEmployer(candidate: string, company: string) {
  if (!company) return "";
  const separator = /(?:[,|·–—]|\s-)$/;
  const heading = candidate.replace(separator, "").trimEnd();
  if (heading.slice(-company.length).toLowerCase() !== company.toLowerCase()) return "";
  const prefix = heading.slice(0, -company.length).trimEnd();
  return separator.test(prefix) ? prefix.slice(0, -1).trimEnd() : "";
}

function jobHeading(
  job: z.infer<typeof extracted>["experience"][number],
  beforeStart: string,
  employer: string,
  locations: string[],
  description: string,
) {
  const location =
    locations.find(
      (value) =>
        employer.endsWith(` ${value}`) &&
        (!job.location || value === job.location || value.endsWith(` ${job.location}`)),
    ) || job.location;
  const separateEmployer = location && employer.endsWith(location);
  const printedCompany = separateEmployer
    ? employer
        .slice(0, -location.length)
        .trim()
        .replace(/[,|·]$/, "")
        .trim()
    : "";
  const adjacent = job.employerLine === job.dateLine + 1;
  const merged = (job.employerLine || job.dateLine) && fieldKey(job.company) === fieldKey(employer);
  const truncated =
    beforeStart &&
    (adjacent || !job.employerLine) &&
    job.company &&
    printedCompany.endsWith(` ${job.company}`) &&
    !bullet.test(printedCompany);
  const separate = printedCompany && (merged || truncated || (job.employerLine && job.location));
  const company = separate ? printedCompany : job.company;
  const fallback = { role: job.role, company, location: separate ? location : job.location };
  if (!beforeStart) return fallback;
  const roleKey = descriptionKey(job.role);
  const repeatsBullet = description.split("\n").some(
    (line) => (bullet.test(line) || bullet.test(job.role)) && descriptionKey(line) === roleKey,
  );
  if (roleKey && beforeStart !== company && repeatsBullet) {
    return { ...fallback, role: beforeStart };
  }
  const prefix = beforeStart.slice(0, -job.role.length).trimEnd();
  if (prefix && beforeStart.endsWith(` ${job.role}`) && printedCompany.endsWith(` ${prefix}`)) {
    if (adjacent || job.company === prefix)
      return { role: beforeStart, company: printedCompany, location };
  }
  if (printedCompany && job.role && beforeStart.startsWith(`${job.role} `)) {
    const qualifier = beforeStart.slice(job.role.length).replace(/^\s*[-—–]\s*/, "");
    if (qualifier && job.company === `${qualifier} ${printedCompany}`) {
      return { role: beforeStart, company: printedCompany, location };
    }
  }
  return job.roleBeforeStart ? { ...fallback, role: beforeStart } : fallback;
}

function hasContent(data: z.infer<typeof extracted>) {
  return (
    data.summary.length > 0 ||
    data.skills.some(({ items }) => items.some(Boolean)) ||
    data.experience.some(
      (job) => job.role || job.company || job.description || job.descriptionLines.length,
    ) ||
    data.education.some((study) => study.school || study.degree) ||
    data.projects.some(
      (project) => project.name || project.description || project.descriptionLines.length,
    ) ||
    data.sections.some(
      ({ kind, entries }) =>
        kind === "Custom" && entries.some((entry) => entry.title || entry.subtitle || entry.description),
    )
  );
}

const headingKinds = new Map<string, Standard | "Custom">([
  ["summary", "Summary"],
  ["professional summary", "Summary"],
  ["profile", "Summary"],
  ["professional profile", "Summary"],
  ["objective", "Summary"],
  ["career objective", "Summary"],
  ["about me", "Summary"],
  ["tóm tắt", "Summary"],
  ["giới thiệu", "Summary"],
  ["giới thiệu bản thân", "Summary"],
  ["mục tiêu nghề nghiệp", "Summary"],
  ["experience", "Experience"],
  ["work experience", "Experience"],
  ["professional experience", "Experience"],
  ["kinh nghiệm", "Experience"],
  ["kinh nghiệm làm việc", "Experience"],
  ["education", "Education"],
  ["học vấn", "Education"],
  ["skills", "Skills"],
  ["technical skills", "Skills"],
  ["core competencies", "Skills"],
  ["kỹ năng", "Skills"],
  ["projects", "Projects"],
  ["dự án", "Projects"],
  ["certifications", "Custom"],
  ["chứng chỉ", "Custom"],
  ["languages", "Custom"],
  ["ngoại ngữ", "Custom"],
  ["ngôn ngữ", "Custom"],
]);

function headingKey(value: string) {
  return value.normalize("NFC").replace(/\s*:$/, "").toLowerCase();
}

function paragraphKey(value: string) {
  return value.normalize("NFC").replace(/[‐‑]/g, "-").replace(/\s+/g, " ").replace(/\.$/, "");
}

const bullet = /^[ \t]*[•▪◦-][ \t]+/;

function descriptionKey(value: string) {
  return value.trim().normalize("NFC").replace(bullet, "").replace(/\s+[•▪◦]\s+|\s+/g, " ");
}

function repeatsCitations(provided: string[], cited: string[]) {
  const paragraph = (parts: string[]) => parts.join(" ").replace(/\.(?= |$)/g, "");
  const text = paragraph(provided);
  if (text === paragraph(cited)) return true;
  if (cited.length < 2) return false;
  const body = ` ${paragraph(cited.slice(1))}`;
  if (!text.endsWith(body)) return false;
  const prefix = text.slice(0, -body.length);
  return prefix.length > 0 && paragraph(cited.slice(0, 1)).startsWith(`${prefix} `);
}

function fieldKey(value: string) {
  return value
    .normalize("NFC")
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/[\s,|·]+/g, " ")
    .trim();
}

function matchesEducation(line: string, study: z.infer<typeof extracted>["education"][number]) {
  const school = fieldKey(study.school);
  const degree = fieldKey(study.degree);
  const fields = [school, degree, fieldKey(study.period), fieldKey(study.description)].filter(Boolean);
  let remaining = `${line} `;
  let hasSchoolOrDegree = false;
  while (remaining) {
    const index = fields.findIndex((field) => remaining.startsWith(`${field} `));
    const field = fields[index];
    if (!field) return false;
    if (field === school || field === degree) hasSchoolOrDegree = true;
    remaining = remaining.slice(field.length + 1);
    fields.splice(index, 1);
  }
  return hasSchoolOrDegree;
}

function recoverSummary(
  data: z.infer<typeof extracted>,
  lines: { page: number; text: string }[],
  unresolved: Set<number>,
) {
  const { sections, contact } = data;
  const headings = new Map(headingKinds);
  const summary = sections.find(({ kind }) => kind === "Summary");
  if (
    summary &&
    (headingKey(summary.title) === headingKey(contact.roleTitle) || data.summary.startsWith(summary.title))
  ) {
    summary.title = "Summary";
  }
  for (const { title, kind, entries } of sections) {
    if (kind !== "Custom" || entries.some((entry) => Object.values(entry).some(Boolean))) {
      headings.set(headingKey(title), kind);
    }
  }
  const start = lines.findIndex(({ text }) => headings.get(headingKey(text)) === "Summary");
  const heading = lines[start];
  if (!heading) {
    if (!data.summary) return;
    const end = lines.findIndex(({ text }) => headings.has(headingKey(text)));
    if (end < 1) return;
    const expected = paragraphKey(data.summary);
    let first = end;
    let length = 0;
    while (first > 0 && length < expected.length) {
      const line = lines[--first];
      if (line?.page !== 1) return;
      length += first === end - 1 ? paragraphKey(line.text).length : line.text.length + 1;
    }
    const opening = lines.slice(first, end).map((line) => line.text).join(" ");
    if (!opening || paragraphKey(opening) !== expected) return;
    for (let id = first + 1; id <= end; id++) unresolved.delete(id);
    if (summary) {
      sections.splice(sections.indexOf(summary), 1);
      sections.unshift({ ...summary, title: "Summary" });
    }
    return;
  }
  const stop = lines.findIndex(
    (line, index) => index > start && headings.has(headingKey(line.text)),
  );
  const end = stop < 0 ? lines.length : stop;
  const body = lines.slice(start + 1, end);
  if (!body.length) return;
  const content = body.map((line) => line.text).join(" ");
  if (content.includes("\0")) throw new Error("Invalid source text");
  const ids = body.map((_, index) => start + index + 2);
  const roleInside = contact.roleLines.filter((id) => id > start + 1 && id <= end);
  const misplacedRole = roleInside.length > 0 && roleInside.length === contact.roleLines.length;
  if (data.summary && paragraphKey(data.summary) !== paragraphKey(content)) {
    for (const id of roleInside) unresolved.add(id);
    return;
  }
  if (!data.summary) {
    const assigned = new Set([
      ...data.experience.flatMap((job) => [job.dateLine, job.employerLine, ...job.descriptionLines]),
      ...data.education.flatMap((study) => study.coveredLines),
      ...data.projects.flatMap((project) => project.descriptionLines),
    ]);
    const uncertain = body.at(-1)?.page !== heading.page || (stop < 0 && body.length > 1);
    const conflictingRole = roleInside.length > 0 && !misplacedRole;
    if (uncertain || conflictingRole || ids.some((id) => assigned.has(id))) {
      for (const id of ids) {
        if (!assigned.has(id)) unresolved.add(id);
      }
      return;
    }
  }
  if (!data.summary || misplacedRole) data.summary = content;
  if (misplacedRole) contact.roleTitle = "";
  unresolved.delete(start + 1);
  for (const id of ids) unresolved.delete(id);
  if (sections.some(({ kind }) => kind === "Summary")) return;
  const next = lines[end];
  const nextKey = next && headingKey(next.text);
  const nextKind = nextKey && headings.get(nextKey);
  const index = sections.findIndex(
    ({ title, kind }) => headingKey(title) === nextKey || (kind !== "Custom" && kind === nextKind),
  );
  sections.splice(next ? Math.max(0, index) : sections.length, 0, {
    kind: "Summary",
    title: heading.text.replace(/\s*:$/, ""),
    entries: [],
  });
}

export function parseAnalysis(output: string, pages: string[][]) {
  const json = output.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, "$1");
  const data = extracted.parse(JSON.parse(json));
  if (data.documentType === "job_description") throw new AnalysisError(422, "job_description");
  if (data.documentType === "other" || !hasContent(data)) throw new AnalysisError(422, "not_cv");
  const lines = pages.flatMap((page, index) => page.map((text) => ({ page: index + 1, text })));
  const source = (number: number) => {
    const line = lines[number - 1];
    if (!line) throw new Error("Invalid source reference");
    if (line.text.includes("\0")) throw new Error("Invalid source text");
    return line;
  };
  const { contact } = data;
  const unresolved = new Set(data.unplaced);
  const emptyCitations = new Set<number>();
  function accountFor(ids: number[], populated: boolean) {
    for (const id of ids) {
      source(id);
      if (populated) unresolved.delete(id);
      else emptyCitations.add(id);
    }
  }
  function descriptionOf(item: { description: string; descriptionLines: number[]; link?: string }) {
    const cited: string[] = [];
    let previous = 0;
    for (const id of new Set(item.descriptionLines)) {
      if (item.link && previous && id === previous + 2) {
        const gap = source(id - 1).text;
        if (gap.endsWith(` ${item.link}`)) {
          cited.push(gap);
          unresolved.delete(id - 1);
        }
      }
      cited.push(source(id).text);
      unresolved.delete(id);
      previous = id;
    }
    const keys = cited.map(descriptionKey);
    const provided = item.description.split(/\r?\n/).filter(Boolean);
    if (repeatsCitations(provided.map(descriptionKey), keys)) return cited.join("\n");
    const placed = new Set(keys);
    const extra = provided.filter((line) => !placed.has(descriptionKey(line)));
    return [...extra, ...cited].join("\n");
  }
  accountFor(contact.roleLines, Boolean(contact.roleTitle));
  recoverSummary(data, lines, unresolved);
  for (const job of data.experience) {
    if (repeatsPeriod(job.location, job.start, job.end)) job.location = "";
  }
  const locations = [contact.location, ...data.experience.map(({ location }) => location)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const cv = {
    Contact: [
      row({
        "Full name": contact.name,
        "Role title": contact.roleTitle,
        Email: contact.email,
        Phone: contact.phone,
        Location: contact.location,
        Website: contact.website,
        "Additional details": contact.additionalDetails,
      }),
    ],
    Summary: [row({ Summary: data.summary })],
    Experience: data.experience
      .map((job) => {
        const current = /^(present|current|nay|hiện tại)$/i.test(job.end);
        const printed = job.dateLine ? source(job.dateLine) : undefined;
        const beforeStart =
          printed && dateInLine(printed.text, job.start, contact.phone)
            ? printed.text.slice(0, printed.text.indexOf(job.start)).trim()
            : "";
        const employer = job.employerLine ? source(job.employerLine) : lines[job.dateLine];
        const description = descriptionOf(job);
        const { role, company, location } = jobHeading(
          job,
          beforeStart,
          employer?.text ?? "",
          locations,
          description,
        );
        const result = row({
          "Job title": roleFromInlineEmployer(role || beforeStart, company) || role,
          Company: company,
          Location: location,
          "Start date": job.start,
          "End date": current ? "" : job.end,
          Description: description,
        });
        const match = job.end || job.start;
        const date =
          printed && [match, job.start].find((date) => dateInLine(printed.text, date, contact.phone));
        return {
          ...result,
          current,
          importedDate: Boolean(match),
          source: printed && date ? { ...printed, match: date } : undefined,
        };
      })
      .filter(hasData),
    Education: data.education
      .map(({ school, degree, period, description, coveredLines }) => {
        const study = row({
          School: school,
          Degree: degree,
          "Year or period": period,
          Description: description,
        });
        accountFor(coveredLines, hasData(study));
        return study;
      })
      .filter(hasData),
    Skills: data.skills.flatMap(({ group, items }) =>
      items.filter(Boolean).map((Skill) => row({ Skill, Group: group })),
    ),
    Projects: data.projects
      .map((project) =>
        row({
          "Project name": project.name,
          Subtitle: project.subtitle,
          "Year or period": project.period,
          Link: project.link,
          Description: descriptionOf(project),
        }),
      )
      .filter(hasData),
  };
  const layout = buildLayout(data.sections, cv);
  if (!layout.some((item) => !item.hidden)) throw new AnalysisError(422, "not_cv");
  const headings = new Set(
    layout.filter((section) => !section.hidden).map(({ title }) => headingKey(title)),
  );
  const projectHeadings = new Set(
    data.projects
      .filter(({ name }) => name)
      .map(({ name, subtitle, period }) =>
        [name, subtitle && `/ ${subtitle}`, period].filter(Boolean).join(" "),
      ),
  );
  const occurrences = new Map<string, number>();
  for (const { text } of lines) {
    const key = fieldKey(text);
    occurrences.set(key, (occurrences.get(key) ?? 0) + 1);
  }
  const name = fieldKey(contact.name);
  const pending = [];
  for (const id of unresolved) {
    const line = source(id);
    if (projectHeadings.has(line.text)) continue;
    const key = fieldKey(line.text);
    if (key && occurrences.get(key) === 1 && !emptyCitations.has(id)) {
      if (headings.has(headingKey(line.text))) continue;
      if (key === name || data.education.some((study) => matchesEducation(key, study))) continue;
    }
    pending.push({ id: randomUUID(), ...line });
  }
  for (const [index, page] of pages.entries()) {
    if (!page.length) pending.push({ id: randomUUID(), page: index + 1, text: "" });
  }
  return { cv: { ...cv, layout }, pending, pages: pages.length };
}

export type Analysis = ReturnType<typeof parseAnalysis>;

export function hasSilentOmission({ cv, pending }: Analysis, pages: string[][]) {
  if (pending.length) return false;
  const visible = cv.layout.filter((section) => !section.hidden);
  const titles = new Set(visible.map((section) => headingKey(section.title)));
  const kinds = new Set(visible.map((section) => section.id));
  return pages.some((page) => {
    const keys = page.map(headingKey);
    if (!keys.some((key) => titles.has(key))) return false;
    return keys.some((key, index) => {
      const kind = headingKinds.get(key);
      if (!kind || kind === "Custom" || kinds.has(kind) || titles.has(key)) return false;
      const next = keys[index + 1];
      return Boolean(next && !headingKinds.has(next) && !titles.has(next));
    });
  });
}
