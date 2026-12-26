import { z } from "zod";
import { fontIds, fontNames } from "./fonts.ts";

const mark = z.enum(["bold", "regular", "italic", "underline"]);
export const alignmentSchema = z.enum(["left", "center", "right"]);
export const textStyleSchema = z.object({
  font: z.enum(fontIds).optional(),
  size: z.number().min(8).max(36).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .optional(),
});
const span = z
  .object({
    from: z.int().nonnegative(),
    to: z.int().positive(),
    marks: z.array(mark).max(3),
    ...textStyleSchema.shape,
  })
  .refine(({ marks, font, size, color }) => Boolean(marks.length || font || size || color));

// Offsets are UTF-16 indices within a single line of the field's plain text.
export const formattingSchema = z.array(
  z.object({
    list: z.enum(["bullet", "number"]).optional(),
    align: alignmentSchema.optional(),
    spans: z.array(span),
  }),
);
export type Formatting = z.infer<typeof formattingSchema>;
export type StyleMark = z.infer<typeof mark>;
export type ListKind = Formatting[number]["list"];
export type Alignment = z.infer<typeof alignmentSchema>;
export type TextStyle = z.infer<typeof textStyleSchema>;
type TextRun = Omit<z.infer<typeof span>, "from" | "to"> & { text: string };

export function textBlocks(value: string, formatting?: Formatting) {
  return value.split(/\r\n?|\n/).map((line, index) => {
    const format = formatting?.[index];
    const runs: TextRun[] = [];
    let offset = 0;
    for (const { from, to, ...style } of format?.spans ?? []) {
      if (from < offset || to <= from || to > line.length) continue;
      if (from > offset) runs.push({ text: line.slice(offset, from), marks: [] });
      runs.push({ text: line.slice(from, to), ...style });
      offset = to;
    }
    if (offset < line.length) runs.push({ text: line.slice(offset), marks: [] });
    return { list: format?.list, align: format?.align, runs };
  });
}

export function describeFormatting(formatting?: Formatting) {
  const styles = new Set<string>();
  for (const { list, align, spans } of formatting ?? []) {
    if (list) styles.add(list === "bullet" ? "Bullets" : "Numbered list");
    if (align) styles.add(`Align ${align}`);
    for (const span of spans) {
      for (const mark of span.marks) styles.add(mark.charAt(0).toUpperCase() + mark.slice(1));
      if (span.font) styles.add(fontNames[span.font]);
      if (span.size) styles.add(`${span.size} pt`);
      if (span.color) styles.add(span.color);
    }
  }
  return [...styles].join(", ") || "Plain text";
}
