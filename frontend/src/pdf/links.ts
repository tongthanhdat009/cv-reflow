import type { PDFPageProxy } from "pdfjs-dist";
import { layoutOf, type CV, type Row } from "../cv/model.ts";
import type { Line } from "../cv/parse.ts";

export function webAddress(value: string) {
  if (!value || /[\s\\]/.test(value)) return;
  const text = value.replace(/[‐‑]/g, "-");
  const candidate = /^(?:[\w-]+\.)+[a-z]{2,}(?:[/?#]|$)/i.test(text) ? `https://${text}` : text;
  if (!/^https?:\/\//i.test(candidate) || !URL.canParse(candidate)) return;
  const url = new URL(candidate);
  if (!url.hostname || url.username || url.password) return;
  return url.href;
}

type SourceLink = string | { uri: string; text: string };
export type SourceLinks = Map<Line, SourceLink[]>;

function annotationCaption(line: Line, left: number, right: number) {
  const run = line.runs?.find((run) => left >= run.x - 1 && right <= run.x + run.width + 1);
  if (!run || run.width <= 0 || right <= left) return;
  // PDF.js gives one width for a whole run. Only snap approximate positions
  // to a unique word boundary and a known end of text.
  const scale = run.text.length / run.width;
  const start = (left - run.x) * scale;
  const end = (right - run.x) * scale;
  const text = run.text.replace(/[.,;:!?]+$/, "");
  if (Math.abs(end - text.length) > 1) return;
  const matches = [...text.matchAll(/\S+/g)].filter((match) => Math.abs(match.index - start) <= 1);
  if (matches.length === 1) return text.slice(matches[0]?.index);
}

export async function collectLinks(page: PDFPageProxy, lines: Line[], links: SourceLinks) {
  const viewport = page.getViewport({ scale: 1 });
  const annotations = await page.getAnnotations().catch(() => []);
  for (const { subtype, rect, url } of annotations.sort((a, b) => a.rect?.[0] - b.rect?.[0])) {
    if (subtype !== "Link" || typeof url !== "string" || !Array.isArray(rect)) continue;
    const address = webAddress(url);
    if (!address) continue;
    const [left = 0, top = 0, right = 0, bottom = 0] = viewport.convertToViewportRectangle(rect);
    const x = (left + right) / 2;
    const y = (top + bottom) / 2;
    const line = lines.find(
      (line) => x >= line.x && x <= line.right && y >= line.y - line.height && y <= line.y,
    );
    if (!line) continue;
    const text = annotationCaption(line, left, right);
    links.set(line, [...(links.get(line) ?? []), text ? { uri: address, text } : address]);
  }
}

function linkKey(url: string) {
  const address = new URL(url);
  return address.host.replace(/^www\./, "") + address.pathname.replace(/\/$/, "");
}

function mergeLinks(row: Row, field: "Website" | "Link", addresses: string[]) {
  const incoming = new Set(addresses);
  const retained = (row.values[field] ?? "").split(/\s+/).filter((token) => {
    const uri = webAddress(token);
    if (!uri) return Boolean(token);
    return !addresses.some((url) => uri === url || (!/[?#]/.test(uri) && linkKey(uri) === linkKey(url)));
  });
  row.values[field] = [...retained, ...incoming].join(" ");
}

function anchor(text: string) {
  return text.normalize("NFKC").replace(/[‐‑]/g, "-").trim().toLowerCase();
}

function attachLinks(row: Row, line: Line, addresses: string[], caption?: string) {
  mergeLinks(row, "Link", addresses);
  const parts = line.text.split(/\s+\|\s+/);
  const captions = parts.slice(-addresses.length);
  if (captions.length !== addresses.length) return;
  if (parts.length === captions.length) {
    const first = captions[0] ?? "";
    const separator = first.indexOf(": ");
    if (separator >= 0) captions[0] = first.slice(separator + 2).trim();
    else if (caption) captions[0] = caption;
    else return;
  }
  for (const [index, uri] of addresses.entries()) {
    const text = captions[index];
    if (!text || !row.values.Description?.includes(text)) continue;
    row.linkLabels ??= [];
    row.linkLabels.push({ text, uri });
  }
}

function replaceCaption(row: Row, text: string, replacement: string) {
  const content = row.values.Description ?? "";
  const index = content.indexOf(text);
  if (index < 0 || index !== content.lastIndexOf(text)) return false;
  const lines = content.split(/\r\n?|\n/);
  const number = lines.findIndex((line) => line.includes(text));
  const line = lines[number];
  if (!line) return false;
  let start = line.indexOf(text);
  let end = start + text.length;
  const before = line.slice(0, start);
  const after = line.slice(end);
  if (before && !/[\s(:|]$/.test(before)) return false;
  if (after && !/^(?:[\s)|]|[.,;!?](?:\s|$))/.test(after)) return false;
  if (
    !replacement &&
    !after.trim() &&
    /^\s*[•●▪◦*-]?\s*(?:(?:Live|Demo|URL|Link|Website):\s*)?$/i.test(before)
  ) {
    lines.splice(number, 1);
    row.formatting?.splice(number, 1);
  } else {
    if (!replacement) {
      const separator = after.match(/^\s*\|\s*/);
      if (separator) end += separator[0].length;
      else start -= before.match(/\s*\|\s*$/)?.[0].length ?? 0;
    }
    lines[number] = line.slice(0, start) + replacement + line.slice(end);
    const format = row.formatting?.[number];
    if (format) {
      const move = (offset: number) => {
        if (offset <= start) return offset;
        if (offset >= end) return offset + replacement.length - (end - start);
        return start + Math.min(offset - start, replacement.length);
      };
      format.spans = format.spans
        .map((span) => ({ ...span, from: move(span.from), to: move(span.to) }))
        .filter(({ from, to }) => from < to);
    }
  }
  row.values.Description = lines.join("\n");
  return true;
}

export function syncLinkLabels(row: Row): Row {
  const labels = row.linkLabels;
  if (!labels?.length) return row;
  const links = (row.values.Link ?? "").split(/\s+/).filter(Boolean);
  if (labels.every(({ uri }) => links.includes(uri))) return row;
  const next = structuredClone(row);
  next.linkLabels = labels.flatMap((label, index) => {
    if (links.includes(label.uri) || !webAddress(label.text)) return [label];
    const candidate = links.length === labels.length ? links[index] : undefined;
    const replacement =
      candidate && webAddress(candidate) && !labels.some(({ uri }) => uri === candidate)
        ? candidate
        : "";
    if (!replaceCaption(next, label.text, replacement)) return [label];
    return replacement ? [{ text: replacement, uri: replacement }] : [];
  });
  return next;
}

export function descriptionLinks(row: Row) {
  const content = row.values.Description ?? "";
  const links = (row.values.Link ?? "").trim().split(/\s+/);
  const inline: { start: number; end: number; uri: string }[] = [];
  const labels = row.linkLabels ?? [];
  for (const [index, label] of labels.entries()) {
    const { text } = label;
    let uri = label.uri;
    if (!links.includes(uri)) {
      const replacement = links[index];
      if (labels.length !== links.length || !replacement || webAddress(text)) continue;
      if (labels.some((other) => other.uri === replacement)) continue;
      uri = replacement;
    }
    const address = webAddress(uri);
    if (!address) continue;
    const start = content.indexOf(text);
    if (start < 0 || start !== content.lastIndexOf(text)) continue;
    const end = start + text.length;
    if (inline.some((part) => start < part.end && end > part.start)) continue;
    inline.push({ start, end, uri: address });
  }
  const remaining = links
    .filter((url) => !inline.some((part) => part.uri === webAddress(url)))
    .join(" ");
  return { inline, remaining };
}

export function restoreLinks(cv: CV, pages: Line[][], links: SourceLinks) {
  if (!links.size) return;
  const headings = new Set(layoutOf(cv).map((section) => anchor(section.title)));
  const contact = cv.Contact[0];
  for (const lines of pages) {
    let owner: Row | undefined;
    for (const [index, line] of lines.entries()) {
      const label = anchor(line.text);
      if (headings.has(label)) owner = undefined;
      const job = cv.Experience.find(
        ({ source }) => source?.page === line.page && source.lineIndex === index,
      );
      const named = cv.Projects.find(({ values }) => {
        const name = anchor(values["Project name"] ?? "");
        return name && (label === name || label.startsWith(`${name} `) || label.includes(` / ${name}`));
      });
      owner = job ?? named ?? owner;
      const sources = links.get(line);
      if (!sources) continue;
      const addresses = sources.map((source) => (typeof source === "string" ? source : source.uri));
      const single = sources.length === 1 ? sources[0] : undefined;
      if (owner)
        attachLinks(owner, line, addresses, typeof single === "object" ? single.text : undefined);
      else if (contact && line.page === 1) {
        const profiles = addresses.filter((url) => label.includes(anchor(linkKey(url))));
        if (profiles.length) mergeLinks(contact, "Website", profiles);
      }
    }
  }
}
