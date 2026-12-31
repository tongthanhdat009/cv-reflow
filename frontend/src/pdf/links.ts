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
    if (!uri) return Boolean(token) && !/^[|·•]$/.test(token);
    return !addresses.some((url) => uri === url || (!/[?#]/.test(uri) && linkKey(uri) === linkKey(url)));
  });
  row.values[field] = [...retained, ...incoming].join(" ");
}

function anchor(text: string) {
  return text.normalize("NFKC").replace(/[‐‑]/g, "-").trim().toLowerCase();
}

function attachLinks(row: Row, line: Line, sources: SourceLink[]) {
  const captionsByUrl = new Map<string, string | undefined>();
  for (const source of sources) {
    if (typeof source !== "string") captionsByUrl.set(source.uri, source.text);
    else if (!captionsByUrl.has(source)) captionsByUrl.set(source, undefined);
  }
  const addresses = [...captionsByUrl.keys()];
  mergeLinks(row, "Link", addresses);
  const parts = line.text.split(/\s+[|·]\s+/);
  const captions = parts.slice(-addresses.length);
  if (parts.length === addresses.length) {
    const first = captions[0] ?? "";
    const separator = first.indexOf(": ");
    if (separator >= 0) captions[0] = first.slice(separator + 2).trim();
    else if (addresses.length === 1 && !webAddress(first)) captions[0] = "";
  }
  for (const [index, uri] of addresses.entries()) {
    const fallback = captions.length === addresses.length ? captions[index] : undefined;
    const caption = captionsByUrl.get(uri)?.replace(/^[|·]\s+/, "");
    const text = caption && row.values.Description?.includes(caption) ? caption : fallback;
    if (!text || !row.values.Description?.includes(text)) continue;
    row.linkLabels ??= [];
    if (row.linkLabels.some((label) => label.uri === uri)) continue;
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
    const start = content.lastIndexOf(text);
    if (start < 0) continue;
    const first = content.indexOf(text);
    if (first !== start && content.slice(first, start) !== `${text}: `) continue;
    const end = start + text.length;
    if (inline.some((part) => start < part.end && end > part.start)) continue;
    inline.push({ start, end, uri: address });
  }
  const remaining = links
    .filter((url) => !inline.some((part) => part.uri === webAddress(url)))
    .join(" ");
  return { inline, remaining };
}

function descriptionKey(text: string) {
  return anchor(text).replace(/^[•●▪◦*-]\s*/, "").replace(/[\s|·]+/g, " ");
}

export function restoreLinks(cv: CV, pages: Line[][], links: SourceLinks) {
  if (!links.size) return;
  const headings = new Map(layoutOf(cv).map(({ title, id }) => [anchor(title), id]));
  const descriptions = new Map<string, Row | undefined>();
  for (const row of [...cv.Experience, ...cv.Projects]) {
    for (const text of row.values.Description?.split(/\r?\n/) ?? []) {
      const key = descriptionKey(text);
      if (key) descriptions.set(key, descriptions.has(key) ? undefined : row);
    }
  }
  const projects = cv.Projects.map((row) => ({ row, name: anchor(row.values["Project name"] ?? "") }))
    .filter(({ name }) => name)
    .sort((a, b) => b.name.length - a.name.length);
  const contact = cv.Contact[0];
  let inContact = true;
  for (const lines of pages) {
    let owner: Row | undefined;
    for (const [index, line] of lines.entries()) {
      const label = anchor(line.text);
      const heading = line.heading ?? headings.get(label.replace(/\s*:$/, ""));
      if (heading) {
        inContact = heading === "Contact";
        owner = undefined;
        continue;
      }
      const job = cv.Experience.find(
        ({ source }) => source?.page === line.page && source.lineIndex === index,
      );
      const titles = [label, ...label.split(" / ").slice(1)];
      const named = projects.find(({ name }) =>
        titles.some((part) => part === name || part.startsWith(`${name} `)),
      );
      const sources = links.get(line);
      if (sources && inContact && contact && line.page === 1 && !job && !named) {
        const profileLabels = label
          .split(/\s*[|·]\s*/)
          .every((part) => /^(github|linkedin|portfolio|website)$/.test(part));
        const profiles = sources
          .map((source) => (typeof source === "string" ? source : source.uri))
          .filter((url) => profileLabels || label.includes(anchor(linkKey(url))));
        if (profiles.length) {
          if (profileLabels && anchor(contact.values.Website ?? "") === label)
            contact.values.Website = "";
          mergeLinks(contact, "Website", profiles);
          continue;
        }
      }
      owner = job ?? descriptions.get(descriptionKey(line.text)) ?? named?.row ?? owner;
      if (owner) inContact = false;
      if (sources && owner) attachLinks(owner, line, sources);
    }
  }
}
