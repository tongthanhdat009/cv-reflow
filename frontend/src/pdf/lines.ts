import type { PDFPageProxy } from "pdfjs-dist";
import { sections, type Section } from "../cv/model.ts";
import type { Line } from "../cv/parse.ts";

export function textTag(kind: Section | "Custom" | NonNullable<Line["content"]>) {
  return `CVReflow${kind}`;
}

type Marker = Pick<Line, "heading" | "content">;
const tags = new Map<string, Marker>();
for (const heading of [...sections, "Custom"] as const) tags.set(textTag(heading), { heading });
for (const content of ["Link", "LinkContinuation", "Description"] as const)
  tags.set(textTag(content), { content });

export async function pageLines(page: PDFPageProxy): Promise<Line[]> {
  const { items } = await page.getTextContent({ includeMarkedContent: true });
  const viewport = page.getViewport({ scale: 1 });
  const lines: Line[] = [];
  const markers: (Marker | undefined)[] = [];
  for (const item of items) {
    if (!("str" in item)) {
      if (item.type === "endMarkedContent") markers.pop();
      else {
        const tag = "tag" in item && typeof item.tag === "string" ? item.tag : "";
        markers.push(tags.get(tag) ?? markers.at(-1));
      }
      continue;
    }
    if (!item.str.trim()) continue;
    const marker = markers.at(-1);
    const [x = 0, y = 0] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
    const height = item.height || 11;
    const text = item.str.normalize("NFC").trim();
    const previous = lines.at(-1);
    if (
      previous &&
      previous.heading === marker?.heading &&
      previous.content === marker?.content &&
      Math.abs(previous.y - y) < Math.max(height * 0.4, 2) &&
      x >= previous.x
    ) {
      const gap = x - previous.right;
      const separator = gap > height * 1.7 ? " | " : gap > height * 0.13 ? " " : "";
      previous.runs?.push({
        start: previous.text.length + separator.length,
        text,
        x,
        width: item.width,
      });
      previous.text += separator + text;
      previous.right = x + item.width;
      previous.height = Math.max(previous.height, height);
    } else {
      lines.push({
        text,
        ...marker,
        page: page.pageNumber,
        height,
        x,
        y,
        right: x + item.width,
        runs: [{ start: 0, text, x, width: item.width }],
      });
    }
  }
  return lines;
}
