import { emptyCV, entry, type Pending, type Row, type Section } from "./model.ts";

export type Line = {
  page: number;
  text: string;
  heading?: Section | "Custom";
  content?: "Link" | "LinkContinuation" | "Description";
  x: number;
  y: number;
  right: number;
  height: number;
  runs?: { start: number; text: string; x: number; width: number }[];
};

const headings: Record<string, Section | "Custom"> = {
  contact: "Contact",
  "contact details": "Contact",
  "contact information": "Contact",
  "thông tin cá nhân": "Contact",
  "liên hệ": "Contact",
  profile: "Summary",
  summary: "Summary",
  "professional summary": "Summary",
  "about me": "Summary",
  objective: "Summary",
  "giới thiệu": "Summary",
  "mục tiêu nghề nghiệp": "Summary",
  "tóm tắt": "Summary",
  experience: "Experience",
  "work experience": "Experience",
  "employment history": "Experience",
  "professional experience": "Experience",
  "kinh nghiệm": "Experience",
  "kinh nghiệm làm việc": "Experience",
  education: "Education",
  "học vấn": "Education",
  "trình độ học vấn": "Education",
  skills: "Skills",
  "technical skills": "Skills",
  "kỹ năng": "Skills",
  "kĩ năng": "Skills",
  projects: "Projects",
  "personal projects": "Projects",
  "selected projects": "Projects",
  "dự án": "Projects",
  "dự án cá nhân": "Projects",
  awards: "Custom",
  publications: "Custom",
  certifications: "Custom",
  languages: "Custom",
  references: "Custom",
  interests: "Custom",
  volunteering: "Custom",
  "chứng chỉ": "Custom",
  "giải thưởng": "Custom",
  "sở thích": "Custom",
};
const spacedHeadings = new Map(
  Object.entries(headings).map(([name, section]) => [name.replace(/\s/g, ""), section]),
);
const month =
  /(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)/;
const date = String.raw`(?:${month.source}\s+|\d{1,2}\/)?(?:19|20)\d{2}(?:-\d\d)?`;
const ranges = new RegExp(
  String.raw`(${date})\s*(?:to|đến|[-–—])\s*(${date}|present|current|nay|hiện tại)`,
  "i",
);
const startOnly = new RegExp(String.raw`(?:^|\s+[|·–—-]\s+)(${date})$`, "i");
const roleSeparator = /\s+(?:at|@|[|–—-])\s+/i;
const companySuffix = /\b(?:co|corp|inc|ltd|llc|jsc)\.$/i;
const url = /(?:https?:\/\/|www\.|github\.com\/|linkedin\.com\/)[^\s|·]+/i;
const allUrls = new RegExp(url, "gi");
const email = /[^\s|·:,]+@[^\s|·]+/;
const phone = /\(?\+?\d[\d\s().-]{6,}\d/;
const clean = (text: string) => text.replace(/^[\s|·•,:–-]+|[\s|·,:–-]+$/g, "").trim();

function sectionHeading(text: string) {
  const name = text.normalize("NFC").trim().toLowerCase().replace(/:$/, "");
  const key = name.replace(/\s/g, "");
  const known = key === name ? headings[name] : spacedHeadings.get(key);
  if (typeof known === "string") return known;
  const label = clean(key);
  if (key !== label && spacedHeadings.get(label) === "Custom") return "Custom";
}

function isDateLine(text = "") {
  const value = clean(text);
  return ranges.exec(value)?.[0] === value || startOnly.exec(value)?.[1] === value;
}

function continuesLink(link: string, previous: Line, line: Line, rightEdge: number, following = "") {
  if (previous.content || line.content)
    return (
      line.content === "LinkContinuation" &&
      (previous.content === "Link" || previous.content === "LinkContinuation")
    );
  const gap = line.y - previous.y;
  return (
    (link.endsWith(previous.text) || previous.text.endsWith(link)) &&
    previous.page === line.page &&
    gap > 0 &&
    gap < line.height * 1.8 &&
    Math.abs(previous.x - line.x) < 1 &&
    Math.abs(previous.height - line.height) < 0.5 &&
    previous.right - previous.x > line.height * 20 &&
    rightEdge - previous.right < line.height * 1.5 &&
    !/[\s|·•]/.test(line.text) &&
    !url.test(line.text) &&
    !line.heading &&
    !sectionHeading(line.text) &&
    !(url.test(following) && !clean(following.replace(url, ""))) &&
    (line.text.length >= 20 ||
      /[/#?%=&_]/.test(line.text) ||
      /^[a-z]{1,2}$/i.test(line.text) ||
      /^[a-z0-9]+$/.test(line.text) ||
      /^[A-Z0-9]+$/.test(line.text))
  );
}

export function readingLines(lines: Line[]): Line[] {
  const rightEdge = lines.reduce((edge, line) => Math.max(edge, line.right), 0);
  const result: Line[] = [];
  for (const [index, line] of lines.entries()) {
    const previous = lines[index - 1];
    const last = result.at(-1);
    const link = last && url.exec(last.text)?.[0];
    if (
      previous &&
      last &&
      link &&
      continuesLink(link, previous, line, rightEdge, lines[index + 1]?.text)
    ) {
      result[result.length - 1] = { ...last, text: last.text + line.text };
    } else {
      result.push(line);
    }
  }
  return result;
}

function rolePeriod(text: string, inBody: boolean) {
  const period = ranges.exec(text);
  if (!period) return;
  const before = text.slice(0, period.index).trim();
  const after = text.slice(period.index + period[0].length).trim();
  if (!before && !after) return period;
  if (/[|·–—-]$/.test(before) || /^[|·–—-]/.test(after)) return period;
  if ((!before || !after) && (!inBody || /[|·]/.test(before || after))) return period;
}

function append(row: Row, field: string, text: string) {
  const old = row.values[field];
  row.values[field] = old ? `${old}\n${text}` : text;
}

function readContact(row: Row, text: string) {
  let rest = text.replace(
    /(?:email|e-mail|phone|mobile|tel|điện thoại|sđt|địa chỉ|location|website|name|họ tên)\s*:\s*/gi,
    "",
  );
  for (const [field, pattern] of [
    ["Email", email],
    ["Website", url],
    ["Phone", phone],
  ] as const) {
    const match = pattern.exec(rest);
    if (match && !row.values[field]) {
      row.values[field] = match[0];
      rest = rest.replace(match[0], " ");
    }
  }
  const extra = clean(rest);
  if (!extra) return true;
  const field = row.values["Full name"] ? "Location" : "Full name";
  if (row.values[field] || extra.length > 100) return false;
  row.values[field] = extra;
  return true;
}

export function parsePages(pages: Line[][]) {
  const cv = emptyCV();
  const pending: Pending[] = [];
  // Reflow marks every heading, so body text like "Education" is safe to keep verbatim.
  const marked = pages.some((lines) => lines.some((line) => line.heading));
  let section: Section | undefined = "Contact";
  let previous: Line | undefined;
  let startHeight = 0;
  let companyBeforeDates = false;
  function unplaced(page: number, text = "") {
    pending.push({ id: crypto.randomUUID(), page, text });
  }
  for (const [index, lines] of pages.entries()) {
    if (!lines.length) unplaced(index + 1);
    const rightEdge = lines.reduce((edge, line) => Math.max(edge, line.right), 0);
    for (const [lineIndex, line] of lines.entries()) {
      const known = marked || line.content ? line.heading : sectionHeading(line.text);
      if (known === "Custom") {
        section = undefined;
      } else if (known) {
        section = known;
        previous = undefined;
        continue;
      }
      if (!section) {
        unplaced(line.page, line.text);
        continue;
      }
      let text = section === "Summary" || line.content ? line.text.trim() : clean(line.text);
      if (!text) continue;
      const following = lines[lineIndex + 1]?.text ?? "";
      if (section === "Contact") {
        const contact = cv.Contact[0];
        if (
          contact?.values.Website &&
          previous &&
          continuesLink(contact.values.Website, previous, line, rightEdge, following)
        ) {
          contact.values.Website += line.text;
        } else if (contact && !readContact(contact, line.text)) unplaced(line.page, line.text);
      } else if (section === "Summary") {
        const summary = cv.Summary[0];
        if (summary) append(summary, "Summary", text);
      } else if (section === "Skills") {
        for (const Skill of text.split(/\s*[,;|•·]\s*/).filter(Boolean))
          cv.Skills.push(entry({ Skill }));
      } else {
        let row = cv[section].at(-1);
        if (line.content === "Description" && section !== "Education") {
          if (!row) {
            row = entry();
            cv[section].push(row);
          }
          append(row, "Description", text);
          previous = line;
          continue;
        }
        if (
          section === "Projects" &&
          previous &&
          row?.values.Link &&
          !row.values.Description &&
          continuesLink(row.values.Link, previous, line, rightEdge, following)
        ) {
          row.values.Link += line.text;
          previous = line;
          continue;
        }
        if (section === "Education") {
          text = clean(
            line.text.replace(allUrls, (link) => {
              unplaced(line.page, link);
              return "";
            }),
          );
          if (!text) continue;
        }
        const gap = previous && previous.page === line.page ? line.y - previous.y : 0;
        const newBlock = gap > line.height * 1.8 || line.height > startHeight * 1.12;
        const inRoleBody = row?.values.Company || row?.values.Description;
        const period =
          section === "Experience"
            ? rolePeriod(text, Boolean(previous && inRoleBody && !newBlock))
            : section === "Education"
              ? ranges.exec(text)
              : undefined;
        const start = section === "Experience" && !period ? startOnly.exec(text)?.[1] : undefined;
        const link = section === "Projects" ? url.exec(line.text)?.[0] : undefined;
        const year = section === "Education" ? /\b(?:19|20)\d{2}\b/.exec(text)?.[0] : undefined;
        const dates = period?.[0] ?? start ?? year;
        const title = clean(link ? line.text.replace(link, "") : text.replace(dates ?? "", ""));
        const nextProject =
          section === "Projects" &&
          row?.values.Link &&
          title &&
          !link &&
          url.test(following) &&
          !clean(following.replace(url, ""));
        const nextRole =
          section === "Experience" &&
          row?.values["Start date"] &&
          title &&
          !dates &&
          (isDateLine(following) ||
            (companyBeforeDates &&
              !sectionHeading(following) &&
              !roleSeparator.test(following) &&
              isDateLine(lines[lineIndex + 2]?.text)));
        const startsNext =
          row &&
          (nextProject ||
            nextRole ||
            newBlock ||
            (section === "Experience" && dates && row.values["Start date"]) ||
            (section === "Education" && dates && row.values["Year or period"]) ||
            (section === "Projects" && link && row.values.Link));
        if (!row || !previous || startsNext) {
          startHeight = line.height;
          companyBeforeDates = false;
          row = entry();
          cv[section].push(row);
        }
        const values = row.values;
        if (section === "Experience") {
          const startsDescription =
            values["Start date"] &&
            title.includes(" ") &&
            /[.!?]$/.test(title) &&
            !companySuffix.test(title);
          if (dates) {
            values["Start date"] = period?.[1] ?? dates;
            const end = period?.[2];
            row.current = /^(present|current|nay|hiện tại)$/i.test(end ?? "");
            if (end && !row.current) values["End date"] = end;
            row.source = {
              page: line.page,
              lineIndex,
              text: dates,
              match: period ? dates.slice(values["Start date"].length).trim() : dates,
            };
          }
          if (title && !values["Job title"]) {
            const [role, ...company] = title.split(roleSeparator);
            values["Job title"] = role ?? "";
            if (company.length) values.Company = company.join(" ");
          } else if (title && !values.Company && !values.Description && !startsDescription) {
            values.Company = title;
            companyBeforeDates = !values["Start date"];
          } else if (title) append(row, "Description", dates ? title : line.text.trim());
        } else if (section === "Education") {
          if (dates) values["Year or period"] = dates;
          if (title && !values.School) values.School = title;
          else if (title) values.Degree = [values.Degree, title].filter(Boolean).join(" ");
        } else {
          if (link) values.Link = link;
          if (title && !values["Project name"]) values["Project name"] = title;
          else if (title) append(row, "Description", link ? title : line.text.trim());
        }
      }
      previous = line;
    }
  }
  return { cv, pending };
}
