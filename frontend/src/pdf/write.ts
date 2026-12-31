import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument,
  PageSizes,
  type PDFFont,
  PDFHexString,
  PDFName,
  PDFOperator,
  PDFOperatorNames,
  PDFString,
  beginMarkedContent,
  degrees,
  endMarkedContent,
  rgb,
} from "pdf-lib";
import { type FontId, fontFile } from "../cv/fonts.ts";
import { type Formatting, textBlocks } from "../cv/format.ts";
import {
  type CV,
  type Field,
  type Row,
  type Target,
  defaultTypesetting,
  fields,
  formattingOf,
  hasData,
  isParagraph,
  kindOf,
  layoutOf,
  rowsOf,
  skillGroups,
  visibleValue,
} from "../cv/model.ts";
import type { TemplateId } from "../cv/templates.ts";
import { textTag } from "./lines.ts";
import { descriptionLinks, syncLinkLabels, webAddress } from "./links.ts";
import { margin as defaultMargin, lineHeightRatio, styles } from "./styles.ts";

export type PdfRegion = {
  target: Target;
  page: number;
  top: number;
  bottom: number;
  left: number;
  right: number;
  heading?: boolean;
};

type FieldText = { target: Target; text: string };
type FieldSpan = { target: Target; start: number; end: number; uri?: string };
type InlineText = FieldText & { spans?: FieldSpan[] };

function normalize(text: string) {
  return text.normalize("NFC").replaceAll("\t", "    ").replace(/\r\n?/g, "\n");
}

// Keep the offsets used for typesetting so adjacent values are individually selectable.
function joinFields(parts: FieldText[], separator: string, firstSeparator = separator): InlineText {
  let text = "";
  const spans = parts.map((part, index) => {
    if (index) text += index === 1 ? firstSeparator : separator;
    const start = text.length;
    text += normalize(part.text);
    const { field } = part.target;
    const uri =
      field === "Website" || field === "Link"
        ? webAddress(part.text)
        : field === "Email" && /^[\w.+-]+@[\w.-]+$/.test(part.text)
          ? `mailto:${part.text}`
          : undefined;
    return { target: part.target, start, end: text.length, uri };
  });
  const first = parts[0];
  if (!first) throw new Error("Expected a field to typeset");
  return { target: first.target, text, spans };
}

const fontFiles = new Map<string, Promise<ArrayBuffer>>();
type TemplateFace = (typeof styles)[TemplateId]["body" | "title"];

function textColor(hex: string) {
  const channel = (start: number) => Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return rgb(channel(1), channel(3), channel(5));
}

export class UnsupportedGlyphError extends Error {
  constructor(character: string) {
    const code = character.codePointAt(0)?.toString(16).toUpperCase().padStart(4, "0");
    super(`Replace “${character}” (U+${code}) in Edit. The PDF font cannot display it in this field.`);
    this.name = "UnsupportedGlyphError";
  }
}

function fontBytes(name: string) {
  const cached = fontFiles.get(name);
  if (cached) return cached;
  const request = fetch(`/fonts/${name}.ttf`)
    .then((response) => {
      if (!response.ok) throw new Error("Font unavailable");
      return response.arrayBuffer();
    })
    .catch((error) => {
      fontFiles.delete(name);
      throw error;
    });
  fontFiles.set(name, request);
  return request;
}

const [width, height] = PageSizes.A4;

function wrapLine(text: string, measure: (line: string, start: number) => number, limit: number) {
  const lines: { text: string; start: number }[] = [];
  let start = 0;
  let line = "";
  function flush() {
    lines.push({ text: line.trimEnd(), start });
    start += line.length;
    line = "";
  }
  for (const word of text.split(/(?<=\s)/u)) {
    if (line && measure(line + word, start) > limit) flush();
    if (!line && measure(word, start) > limit) {
      for (const char of word) {
        if (measure(line + char, start) > limit) flush();
        line += char;
      }
    } else line += word;
  }
  flush();
  return lines;
}

function wrap(text: string, measure: (line: string) => number, limit: number) {
  return normalize(text)
    .split("\n")
    .flatMap((line) => wrapLine(line, measure, limit).map((part) => part.text));
}

export async function buildPdf(cv: CV, sample = false, template: TemplateId = "classic") {
  const settings = cv.typesetting ?? defaultTypesetting;
  let layout = await layoutPdf(cv, sample, template, settings);
  if (!sample && !layout.fixedBreak && layout.pages > 1) {
    const overflow = layout.lastBottom / (layout.pages - 1);
    if (!cv.typesetting && (layout.pages === 2 || (layout.pages === 3 && overflow < 0.2))) {
      const fits = [
        { size: 0, margin: 15, spacing: 0.75, leading: 1.33 },
        { size: -1, margin: 13, spacing: 0.6, leading: 1.3 },
        { size: Math.max(-2, 9.5 - styles[template].size), margin: 12, spacing: 0.45, leading: 1.23 },
      ];
      const start = overflow > 0.5 ? 2 : overflow > 0.25 ? 1 : 0;
      for (const fit of fits.slice(start)) {
        const candidate = await layoutPdf(cv, sample, template, fit);
        if (candidate.pages < layout.pages) {
          layout = candidate;
          break;
        }
      }
    }
    if (layout.pages > 1 && layout.lastBottom < 0.25) {
      const balanced = await layoutPdf(cv, sample, template, layout.settings, layout.pages - 1);
      if (balanced.pages === layout.pages) layout = balanced;
    }
  }
  const bytes = await layout.doc.save();
  return {
    file: new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
    pages: layout.pages,
    regions: layout.regions,
  };
}

async function layoutPdf(
  cv: CV,
  sample: boolean,
  template: TemplateId,
  settings: typeof defaultTypesetting & { leading?: number },
  balancePage?: number,
) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const style = styles[template];
  const { ink, accent, header, section: sectionStyle } = style;
  const { spacing } = settings;
  const margin = (width * settings.margin) / 210;
  const area = width - 2 * margin;
  const headerInset = header.inset * (margin / defaultMargin);
  const railX = Math.min(32, margin - 12);
  const leading = settings.leading ?? lineHeightRatio(spacing);
  const embedded = new Map<string, Promise<{ font: PDFFont; characters: Set<string> }>>();
  function embed(name: string) {
    const existing = embedded.get(name);
    if (existing) return existing;
    const resource = fontBytes(name).then(async (bytes) => {
      const font = await doc.embedFont(bytes, { features: { liga: false, clig: false } });
      const characters = new Set(font.getCharacterSet().map((point) => String.fromCodePoint(point)));
      characters.delete("\uffff");
      return { font, characters };
    });
    embedded.set(name, resource);
    return resource;
  }
  async function fontFor(text: string, face: TemplateFace, font?: FontId, strong?: boolean) {
    const family = font ?? cv.font ?? (face.startsWith("spectral") ? "spectral" : "inter");
    const bold = strong ?? !face.endsWith("400");
    const preferred = await embed(fontFile(family, bold));
    const chars = [...new Set(text.normalize("NFC").replace(/[\r\n\t]/g, ""))];
    if (chars.every((char) => preferred.characters.has(char))) return preferred.font;
    const alternate = await embed(fontFile(family === "inter" ? "spectral" : "inter", bold));
    const missing = chars.find((char) => !alternate.characters.has(char));
    if (missing) throw new UnsupportedGlyphError(missing);
    return alternate.font;
  }
  const { body, title } = style;
  const size = (sample ? 15 : style.size) + settings.size;
  const titleSize = size + (style.title === "spectral600" ? 2 : 0.5);
  const lineHeight = size * leading;
  const regions: PdfRegion[] = [];
  function addPage() {
    const sheet = doc.addPage(PageSizes.A4);
    if (style.stationery === "frame") {
      sheet.drawRectangle({
        x: 27,
        y: 27,
        width: width - 54,
        height: height - 54,
        borderColor: accent,
        borderWidth: 1,
      });
    } else if (style.stationery === "rail") {
      sheet.drawLine({
        start: { x: railX, y: margin },
        end: { x: railX, y: height - headerInset },
        thickness: 1.25,
        color: accent,
      });
    }
    return sheet;
  }
  let page = addPage();
  let fixedBreak = false;
  let inHeader = true;
  let top = height - margin;
  function nextPage() {
    if (regions.at(-1)?.page !== doc.getPageCount()) return;
    page = addPage();
    top = height - (inHeader ? headerInset : margin);
  }
  function reserve(space: number) {
    const extra = doc.getPageCount() === balancePage ? height * 0.2 : 0;
    if (top - space < margin + extra) nextPage();
  }
  function mark(
    target: Target,
    depth: number,
    left = margin - 5,
    right = width - margin + 5,
    heading = false,
  ) {
    const previous = regions.at(-1);
    const number = doc.getPageCount();
    const bottom = (height - (top - depth)) / height;
    if (
      previous?.page === number &&
      previous.target.section === target.section &&
      previous.target.id === target.id &&
      previous.target.field === target.field &&
      previous.left === left / width &&
      previous.right === right / width
    ) {
      previous.bottom = bottom;
      previous.heading = false;
    } else {
      regions.push({
        target,
        page: number,
        top: (height - top) / height,
        bottom,
        left: left / width,
        right: right / width,
        heading,
      });
    }
  }

  function annotate(uri: string, left: number, right: number, pt: number, baseline = top - pt) {
    const annotation = doc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [left, baseline - pt * 0.25, right, baseline + pt],
      Border: [0, 0, 0],
      A: { S: "URI", URI: PDFString.of(uri.replace(/[\\()]/g, "\\$&")) },
    });
    page.node.addAnnot(doc.context.register(annotation));
  }

  function markInline(
    spans: FieldSpan[],
    line: string,
    start: number,
    x: number,
    measure: (part: string) => number,
    pt: number,
    depth = pt * 1.25,
  ) {
    for (const span of spans) {
      if (span.start >= start + line.length) break;
      if (span.end <= start) continue;
      const offset = (index: number) => measure(line.slice(0, Math.max(0, index - start)));
      const left = x + offset(span.start);
      const right = x + offset(span.end);
      if (right <= left) continue;
      mark(span.target, depth, left - 2, right + 2);
      if (span.uri) annotate(span.uri, left, right, pt);
    }
  }
  function beginLine(pt: number, tag?: string) {
    if (inHeader && typeof header.trim === "object") {
      // Extend each strip past the next baseline gap so wrapped headers have a continuous fill.
      const upper = top === height - headerInset ? height : top + 1;
      const lower = top - pt * leading - 19;
      page.drawRectangle({ x: 0, y: lower, width, height: upper - lower, color: header.trim });
    }
    if (tag) page.pushOperators(beginMarkedContent(tag));
  }
  function alignOffset(slack: number, align = inHeader ? header.align : "left") {
    if (align === "center") return slack / 2;
    return align === "right" ? slack : 0;
  }
  function rule(y: number, thickness: number, color = accent, start = margin, end = width - margin) {
    page.drawLine({ start: { x: start, y }, end: { x: end, y }, thickness, color });
  }
  async function layoutRuns(
    runs: ReturnType<typeof textBlocks>[number]["runs"],
    face: TemplateFace,
    pt: number,
    color: typeof ink,
    uppercase = false,
  ) {
    let text = "";
    const segments = (
      await Promise.all(
        runs.map(async (run) => {
          const content = normalize(uppercase ? run.text.toUpperCase() : run.text);
          const start = text.length;
          text += content;
          const weight = run.marks.find((mark) => mark === "bold" || mark === "regular");
          const family = run.font ?? cv.font ?? (face.startsWith("spectral") ? "spectral" : "inter");
          const bold = weight ? weight === "bold" : !face.endsWith("400");
          const preferred = await embed(fontFile(family, bold));
          const parts: { start: number; end: number; font: PDFFont }[] = [];
          let offset = start;
          for (const char of content) {
            const font = preferred.characters.has(char)
              ? preferred.font
              : await fontFor(char, face, family, bold);
            const last = parts.at(-1);
            if (last?.font === font) last.end += char.length;
            else parts.push({ start: offset, end: offset + char.length, font });
            offset += char.length;
          }
          return parts.map((part) => ({
            ...part,
            size: run.size ?? pt,
            color: run.color ? textColor(run.color) : color,
            italic: run.marks.includes("italic"),
            underline: run.marks.includes("underline"),
          }));
        }),
      )
    ).flat();
    function lineMetrics(part: string, start: number, origin?: { x: number; y: number }) {
      let advance = 0;
      let largest = 0;
      for (const segment of segments) {
        if (segment.end <= start) continue;
        if (segment.start >= start + part.length) break;
        const content = part.slice(Math.max(segment.start - start, 0), segment.end - start);
        const length = segment.font.widthOfTextAtSize(content, segment.size);
        largest = Math.max(largest, segment.size);
        if (origin) {
          const x = origin.x + advance;
          const { y } = origin;
          page.drawText(content, {
            x,
            y,
            size: segment.size,
            color: segment.color,
            font: segment.font,
            ySkew: degrees(segment.italic ? 12 : 0),
          });
          if (segment.underline) {
            rule(y - segment.size * 0.14, segment.size * 0.055, segment.color, x, x + length);
          }
        }
        advance += length;
      }
      return { width: advance, pt: largest || pt };
    }
    const overhang = segments.reduce(
      (max, segment) => (segment.italic ? Math.max(max, segment.size * 0.2) : max),
      0,
    );
    return { text, lineMetrics, overhang };
  }

  async function layoutSuffix(suffix: InlineText) {
    const { text, lineMetrics } = await layoutRuns(
      [{ text: suffix.text, marks: [] }],
      body,
      size,
      style.dateFill ? accent : ink,
    );
    const measure = (part: string) => lineMetrics(part, 0).width;
    const suffixWidth = measure(text);
    const x = width - margin - suffixWidth;
    function draw(pt: number) {
      if (suffix.spans) markInline(suffix.spans, text, 0, x, measure, size, pt * 1.25);
      else mark(suffix.target, pt * 1.25, x - 5, width - margin + 5);
      if (style.dateFill) {
        page.drawRectangle({
          x: x - 4,
          y: top - pt - 3,
          width: suffixWidth + 8,
          height: size + 3,
          color: style.dateFill,
        });
      }
      lineMetrics(text, 0, { x, y: top - pt });
    }
    return { x, width: suffixWidth, draw };
  }

  type ParagraphOptions = {
    face?: TemplateFace;
    pt?: number;
    suffix?: InlineText;
    tag?: string;
    spans?: FieldSpan[];
    formatting?: Formatting;
    links?: ReturnType<typeof descriptionLinks>["inline"];
  };
  async function paragraph(target: Target, value: string, options: ParagraphOptions = {}) {
    const { face = body, pt = size, tag, spans, formatting } = options;
    const suffix = options.suffix && { ...options.suffix, text: normalize(options.suffix.text) };
    if (!value && !suffix?.text) return;
    const blocks = textBlocks(value, formatting);
    const inlineSuffix =
      suffix?.text && !suffix.text.includes("\n") ? await layoutSuffix(suffix) : undefined;
    const suffixSpace = inlineSuffix ? inlineSuffix.width + 18 : 0;
    const color = inHeader ? header.color : ink;
    const uppercase = header.uppercase && target.field === "Full name";
    const links = (options.links ?? []).map(({ start, end, uri }) => ({
      start: normalize(value.slice(0, start)).length,
      end: normalize(value.slice(0, end)).length,
      uri,
    }));
    let number = 0;
    let offset = 0;
    let suffixDrawn = false;
    for (const { list, align, runs } of blocks) {
      number = list === "number" ? number + 1 : 0;
      const marker = list === "bullet" ? "•" : number ? `${number}.` : "";
      const markerFont = marker && (await fontFor(marker, face));
      const indent = markerFont ? Math.max(pt * 1.6, markerFont.widthOfTextAtSize(marker, pt) + 5) : 0;
      const { text, lineMetrics, overhang } = await layoutRuns(runs, face, pt, color, uppercase);
      const limit = area - indent - overhang;
      const wrapped = wrapLine(text, (part, start) => lineMetrics(part, start).width, limit);
      const lines = wrapped.map((line) => {
        const metrics = lineMetrics(line.text, line.start);
        const sameLine =
          inlineSuffix && offset === 0 && wrapped.length === 1 && metrics.width + suffixSpace < limit;
        const markerSize = markerFont && line.start === 0 ? pt : 0;
        const lineSize = Math.max(metrics.pt, markerSize, sameLine ? size : 0);
        const x = margin + alignOffset(limit - metrics.width - (sameLine ? suffixSpace : 0), align);
        return { ...line, x, pt: lineSize, sameLine };
      });
      if (!value && !lines[0]?.sameLine) break;
      if (marker || /^\s*[•●▪◦*-]\s/u.test(text)) {
        const blockHeight = lines.reduce((total, line) => total + line.pt * leading, 0);
        if (blockHeight <= height - 2 * margin) reserve(blockHeight);
      }
      for (const line of lines) {
        reserve(line.pt * leading);
        const x = line.x + indent;
        const y = top - line.pt;
        beginLine(line.pt, tag);
        if (markerFont && line.start === 0) {
          page.drawText(marker, { font: markerFont, x: line.x, y, size: pt, color });
        }
        lineMetrics(line.text, line.start, { x, y });
        for (const link of links) {
          const lineStart = offset + line.start;
          const start = Math.max(0, link.start - lineStart);
          const end = Math.min(line.text.length, link.end - lineStart);
          if (start >= end) continue;
          const left = x + lineMetrics(line.text.slice(0, start), line.start).width;
          const label = lineMetrics(line.text.slice(start, end), line.start + start);
          const right = left + label.width;
          annotate(link.uri, left, right, label.pt, y);
          rule(y - label.pt * 0.15, 0.5, accent, left, right);
        }
        if (tag) page.pushOperators(endMarkedContent());
        if (spans && text) {
          markInline(
            spans,
            line.text,
            offset + line.start,
            x,
            (part) => lineMetrics(part, line.start).width,
            pt,
          );
        } else if (line.sameLine && inlineSuffix) {
          if (line.text.trim()) mark(target, line.pt * 1.25, margin - 5, inlineSuffix.x - 7);
        } else {
          mark(target, line.pt * 1.25);
        }
        if (line.sameLine && inlineSuffix) {
          inlineSuffix.draw(line.pt);
          suffixDrawn = true;
        }
        top -= line.pt * leading;
      }
      offset += text.length + 1;
    }
    if (suffix?.text && !suffixDrawn) {
      await paragraph(suffix.target, suffix.text, { spans: suffix.spans });
    }
  }
  async function fieldParagraph(
    target: Target,
    row: Row,
    options: Pick<ParagraphOptions, "face" | "pt" | "suffix" | "links"> = {},
  ) {
    const { field } = target;
    const formatting = formattingOf(row, field);
    const preserveOffsets =
      formatting ||
      field === "Description" ||
      target.section === "Experience" ||
      target.section === "Education";
    const value = preserveOffsets ? (row.values[field] ?? "") : visibleValue(row, field);
    if (isParagraph(field) && !value.trim()) return;
    return paragraph(target, value, {
      ...options,
      formatting,
      tag: field === "Description" ? textTag(field) : undefined,
    });
  }
  async function webLink(
    target: Target,
    value: string,
    options: { pt?: number; details?: FieldText[]; afterHeading?: boolean } = {},
  ) {
    const { pt = size, details = [], afterHeading } = options;
    const separator = "   ·   ";
    const links = value.trim().split(/\s+/).filter(Boolean);
    if (!links.length && !details.length) return;
    const multiple = links.length > 1 && links.every(webAddress);
    const parts = multiple ? links : [value.trim()].filter(Boolean);
    const combined = joinFields([...details, ...parts.map((text) => ({ target, text }))], separator);
    const font = await fontFor(combined.text, body);
    const measure = (text: string) => font.widthOfTextAtSize(text, pt);
    if (!combined.text.includes("\n") && measure(combined.text) <= area) {
      await paragraph(combined.target, combined.text, {
        pt,
        spans: combined.spans,
        tag: links.length ? textTag("Link") : undefined,
      });
      return;
    }
    if (details.length) {
      const prefix = joinFields(details, separator);
      await paragraph(prefix.target, prefix.text, { pt, spans: prefix.spans });
      return webLink(target, value, { pt });
    }
    if (multiple) {
      for (const link of parts) await webLink(target, link, { pt, afterHeading });
      return;
    }
    const link = value.trim();
    const uri = webAddress(link);
    if (!uri) return paragraph(target, link, { pt });
    const lines = wrap(link, measure, area);
    const rowHeight = pt * leading;
    if (!afterHeading && lines.length * rowHeight <= height - margin * 2)
      reserve(lines.length * rowHeight);
    for (let i = 0; i < lines.length; ) {
      reserve(rowHeight);
      const count = Math.max(1, Math.floor((top - margin) / rowHeight));
      const group = lines.slice(i, i + count);
      // One replacement string per page for readers that honor PDF ActualText.
      if (group.length > 1) {
        const props = doc.context.obj({ ActualText: PDFHexString.fromText(group.join("")) });
        page.pushOperators(
          PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [
            PDFName.of("Span"),
            props.toString(),
          ]),
        );
      }
      for (const [offset, line] of group.entries()) {
        const tag = textTag(i + offset === 0 ? "Link" : "LinkContinuation");
        const x = margin + alignOffset(area - measure(line));
        beginLine(pt, tag);
        page.drawText(line, { font, size: pt, x, y: top - pt, color: inHeader ? header.color : ink });
        page.pushOperators(endMarkedContent());
        mark(target, pt * 1.25);
        annotate(uri, x, x + measure(line), pt);
        top -= rowHeight;
      }
      if (group.length > 1) page.pushOperators(endMarkedContent());
      i += group.length;
    }
  }
  async function heading(name: string, target: Target, first: Row, startsWithLink: boolean) {
    const { decoration, tracking } = sectionStyle;
    const label = tracking ? name.toUpperCase() : name;
    const font = await fontFor(label, sectionStyle.font);
    const pt = sample ? 14 : sectionStyle.size;
    const gap = Math.max(8, (sample ? 21 : sectionStyle.gap) * spacing);
    const tab = decoration === "tab";
    const decorated = decoration === "band" || decoration === "underline" || tab;
    const padding = decorated ? Math.max(8, 12 * spacing) : 9 * spacing;
    const inset = decoration === "bar" ? 11 : decoration === "band" || tab ? 8 : 0;
    const color = tab ? rgb(1, 1, 1) : accent;
    const charSize = (index: number) => (decoration === "center" && index > 0 ? pt * 0.8 : pt);
    const measure = (line: string) => {
      if (!tracking) return font.widthOfTextAtSize(line, pt);
      const [first = "", ...rest] = line;
      return (
        font.widthOfTextAtSize(first, pt) +
        font.widthOfTextAtSize(rest.join(""), charSize(1)) +
        rest.length * pt * tracking
      );
    };
    const lines = wrap(label, measure, area - 2 * inset);
    const headingHeight = pt + (lines.length - 1) * pt * leading;
    const firstField = fields[kindOf(target.section)].find((field) => visibleValue(first, field));
    const firstLine = formattingOf(first, firstField ?? target.field)?.[0];
    let keepWithHeading = lineHeight * 2.2;
    for (const span of firstLine?.spans ?? []) {
      if (span.size) keepWithHeading = Math.max(keepWithHeading, span.size * leading);
    }
    if (startsWithLink) {
      const period = visibleValue(first, "Year or period");
      const intro = [period, visibleValue(first, "Subtitle"), visibleValue(first, "Link")]
        .filter(Boolean)
        .join("\n");
      const introFont = await fontFor(intro, body);
      const introLines = wrap(intro, (line) => introFont.widthOfTextAtSize(line, size), area);
      const extraHeight = period ? (titleSize - size) * leading : 0;
      keepWithHeading = Math.max(keepWithHeading, introLines.length * lineHeight + extraHeight);
    }
    const blockHeight = gap + headingHeight + padding + keepWithHeading;
    reserve(Math.min(blockHeight, height - 2 * margin));
    top -= gap;
    mark(target, headingHeight + pt * 0.25, margin - 5, width - margin + 5, true);
    const bottom = top - headingHeight;
    const midpoint = top - pt * 0.64;
    if (style.stationery === "rail") {
      page.drawCircle({
        x: railX,
        y: midpoint,
        size: 5,
        borderWidth: 2,
        borderColor: accent,
        color: rgb(1, 1, 1),
      });
    }
    if (decoration === "bar") {
      page.drawRectangle({
        x: margin,
        y: bottom - 3,
        width: 3.5,
        height: headingHeight + 4,
        color: accent,
      });
    } else if (decoration === "band" || tab) {
      const tabWidth = Math.max(...lines.map(measure)) + 2 * inset;
      page.drawRectangle({
        x: margin,
        y: bottom - 6,
        width: tab ? tabWidth : area,
        height: headingHeight + 10,
        color: tab ? accent : rgb(0.86, 0.94, 0.89),
      });
    } else if (decoration === "marker") {
      const start = margin + Math.max(...lines.map(measure)) + 12;
      if (start < width - margin - 8) {
        rule(midpoint, 0.6, accent, start, width - margin - 8);
        page.drawRectangle({
          x: width - margin - 4,
          y: midpoint - 2,
          width: 4,
          height: 4,
          color: accent,
        });
      }
    } else if (decoration === "overline") {
      rule(top + 6, 2.5);
    } else if (decoration === "underline") {
      rule(bottom - 4, 0.55);
    }
    page.pushOperators(beginMarkedContent(textTag(kindOf(target.section))));
    for (const [row, line] of lines.entries()) {
      const y = top - pt - row * pt * leading;
      const mid = y + pt * 0.36;
      let x = margin + inset;
      if (!tracking) {
        page.drawText(line, { font, size: pt, x, y, color });
        continue;
      }
      if (decoration === "center") {
        x = (width - measure(line)) / 2;
        if (x > margin + 12) {
          rule(mid, 0.6, accent, margin, x - 12);
          rule(mid, 0.6, accent, width - x + 12);
        }
      }
      for (const [index, char] of [...line].entries()) {
        const size = charSize(index);
        page.drawText(char, { font, size, x, y, color });
        x += font.widthOfTextAtSize(char, size) + pt * tracking;
      }
      if (decoration === "trailing" && x + 10 < width - margin) rule(mid, 0.7, accent, x + 10);
    }
    page.pushOperators(endMarkedContent());
    top = bottom - padding;
  }
  const contact = cv.Contact[0];
  if (header.trim === "stripe") rule(height - 3, 6, accent, 0, width);
  if (contact && hasData(contact)) {
    const target = (field: Field): Target => ({ section: "Contact", id: contact.id, field });
    top = height - headerInset;
    if (header.trim === "masthead") rule(top + 6, 3);
    await fieldParagraph(target("Full name"), contact, {
      face: header.font,
      pt: sample ? 37 : header.size,
    });
    await fieldParagraph(target("Role title"), contact, {
      face: title,
      pt: sample ? 18 : header.contactSize + 2,
    });
    const detailFields: Field[] = ["Location", "Email", "Phone", "Additional details"];
    const filled = detailFields.filter((field) => visibleValue(contact, field));
    await webLink(target("Website"), contact.values.Website ?? "", {
      pt: sample ? 14 : header.contactSize,
      details: filled.map((field) => ({ target: target(field), text: contact.values[field] ?? "" })),
    });
    if (typeof header.trim === "object") {
      top -= 22;
    } else if (header.trim === "rule" || header.trim === "double" || header.trim === "masthead") {
      top -= settings.leading ? 6 : 12;
      if (top >= margin) {
        rule(top, 0.8, header.color);
        if (header.trim === "double") rule(top - 3, 0.4, header.color);
        if (header.trim === "masthead") rule(top - 4, 2, header.color);
      }
      top -= 3;
    }
  }
  inHeader = false;
  for (const item of layoutOf(cv)) {
    if (item.id === "Contact" || item.hidden) continue;
    const rows = rowsOf(cv, item.id).filter(hasData);
    const first = rows[0];
    if (!first) continue;
    if (item.pageBreak) {
      fixedBreak = true;
      nextPage();
    }
    const section = kindOf(item.id);
    const primary: Target = { section: item.id, id: first.id, field: fields[section][0] };
    const titleField = section === "Projects" ? "Project name" : "Title";
    const startsWithLink = Boolean(visibleValue(first, "Link") && !visibleValue(first, titleField));
    const beforeHeading = page;
    await heading(item.title, primary, first, startsWithLink);
    if (startsWithLink && page !== beforeHeading) fixedBreak = true;
    if (section === "Summary") {
      await fieldParagraph(primary, first);
      continue;
    }
    if (section === "Skills") {
      for (const group of skillGroups(rows)) {
        const head = group.rows[0];
        if (!head) continue;
        const values: FieldText[] = group.rows.map((row) => ({
          text: visibleValue(row, "Skill"),
          target: { section: item.id, id: row.id, field: "Skill" },
        }));
        const label = group.name.trim();
        if (label) {
          values.unshift({ text: label, target: { section: item.id, id: head.id, field: "Group" } });
        }
        const skills = joinFields(values, ", ", label ? ": " : ", ");
        await paragraph(primary, skills.text, { spans: skills.spans });
      }
      continue;
    }
    for (const [index, row] of rows.entries()) {
      if (index > 0) top -= (sample ? 17 : style.rowGap) * spacing;
      reserve(lineHeight * 2.2);
      const value = row.values;
      const target = (field: Field): Target => ({ section: item.id, id: row.id, field });
      if (section === "Experience") {
        const start = visibleValue(row, "Start date");
        const end = visibleValue(row, "End date");
        await fieldParagraph(target("Job title"), row, {
          face: title,
          pt: titleSize,
          suffix:
            start && end
              ? joinFields(
                  [
                    { target: target("Start date"), text: start },
                    { target: target("End date"), text: end },
                  ],
                  " to ",
                )
              : { target: target(start ? "Start date" : "End date"), text: start || end },
        });
        await fieldParagraph(target("Company"), row, {
          face: sample || template !== "classic" ? body : title,
          suffix: { target: target("Location"), text: visibleValue(row, "Location") },
        });
        if (value.Company || value.Location) top -= 2 * spacing;
      } else {
        const name = section === "Education" ? "School" : titleField;
        const detail = section === "Education" ? "Degree" : "Subtitle";
        const suffix = { target: target("Year or period"), text: value["Year or period"] ?? "" };
        const compact =
          settings.leading &&
          value[name] &&
          value[detail] &&
          !formattingOf(row, name) &&
          !formattingOf(row, detail);
        if (compact) {
          const caption = joinFields(
            [
              { target: target(name), text: visibleValue(row, name) },
              { target: target(detail), text: visibleValue(row, detail) },
            ],
            " · ",
          );
          await paragraph(caption.target, caption.text, {
            face: title,
            pt: titleSize,
            suffix,
            spans: caption.spans,
          });
        } else {
          await fieldParagraph(target(name), row, { face: title, pt: titleSize, suffix });
          await fieldParagraph(target(detail), row);
        }
      }
      const linkedRow = syncLinkLabels(row);
      const { inline, remaining } = descriptionLinks(linkedRow);
      if (remaining) {
        await webLink(target("Link"), remaining, { afterHeading: startsWithLink && index === 0 });
      }
      await fieldParagraph(target("Description"), linkedRow, { links: inline });
    }
  }
  const lastBottom = regions.at(-1)?.bottom ?? 1;
  return { doc, pages: doc.getPageCount(), regions, settings, fixedBreak, lastBottom };
}
