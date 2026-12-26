import { PageSizes, type RGB, rgb } from "pdf-lib";
import type { TemplateId } from "../cv/templates.ts";

type DisplayFont = "inter700" | "spectral600";
type Style = {
  ink: RGB;
  accent: RGB;
  body: "inter400" | "spectral400";
  title: DisplayFont;
  size: number;
  rowGap: number;
  stationery?: "frame" | "rail";
  dateFill?: RGB;
  header: {
    font: DisplayFont;
    size: number;
    contactSize: number;
    inset: number;
    color: RGB;
    align: "left" | "center" | "right";
    uppercase: boolean;
    trim: "none" | "rule" | "double" | "stripe" | "masthead" | RGB;
  };
  section: {
    font: DisplayFont;
    size: number;
    gap: number;
    tracking: number;
    decoration:
      | "plain"
      | "trailing"
      | "underline"
      | "bar"
      | "center"
      | "overline"
      | "band"
      | "tab"
      | "marker";
  };
};

export const margin = (PageSizes.A4[0] * 18) / 210;

export function lineHeightRatio(spacing: number) {
  return 1.4 + (spacing - 1) * 0.35;
}

const forest = rgb(0.086, 0.176, 0.153);
const black = rgb(0.06, 0.06, 0.06);
const clay = rgb(0.66, 0.22, 0.11);
const cobalt = rgb(0.08, 0.26, 0.81);
const wine = rgb(0.49, 0.1, 0.19);
const sage = rgb(0.06, 0.32, 0.23);
const iris = rgb(0.34, 0.14, 0.63);
const navy = rgb(0.12, 0.21, 0.35);
const teal = rgb(0, 0.36, 0.37);
const slate = rgb(0.18, 0.29, 0.36);
const olive = rgb(0.2, 0.31, 0.1);
const copper = rgb(0.53, 0.23, 0.12);
const header: Style["header"] = {
  font: "spectral600",
  size: 24,
  contactSize: 10.5,
  inset: margin,
  color: forest,
  align: "left",
  uppercase: false,
  trim: "none",
};
const section: Style["section"] = {
  font: "inter700",
  size: 10,
  gap: 16,
  tracking: 0.08,
  decoration: "plain",
};

export const styles: Record<TemplateId, Style> = {
  classic: {
    ink: forest,
    accent: rgb(0.035, 0.35, 0.263),
    body: "inter400",
    title: "inter700",
    size: 11,
    rowGap: 14,
    header: { ...header, contactSize: 11, trim: "rule" },
    section: { ...section, gap: 19 },
  },
  atlas: {
    ink: rgb(0.09, 0.15, 0.23),
    accent: rgb(0.07, 0.31, 0.66),
    body: "inter400",
    title: "inter700",
    size: 11.5,
    rowGap: 13,
    header: {
      ...header,
      font: "inter700",
      size: 30,
      inset: 28,
      color: rgb(1, 1, 1),
      trim: rgb(0.045, 0.13, 0.255),
    },
    section: { ...section, size: 11, decoration: "trailing" },
  },
  folio: {
    ink: black,
    accent: black,
    body: "spectral400",
    title: "spectral600",
    size: 11.5,
    rowGap: 11,
    header: { ...header, size: 29, inset: 32, color: black, align: "center" },
    section: { font: "spectral600", size: 14, gap: 12, tracking: 0, decoration: "underline" },
  },
  studio: {
    ink: rgb(0.21, 0.14, 0.12),
    accent: clay,
    body: "inter400",
    title: "inter700",
    size: 11.5,
    rowGap: 12,
    header: {
      ...header,
      font: "inter700",
      size: 34,
      inset: 30,
      color: clay,
      trim: rgb(1, 0.91, 0.84),
    },
    section: { ...section, size: 15, gap: 15, tracking: 0 },
  },
  linear: {
    ink: rgb(0.1, 0.12, 0.17),
    accent: cobalt,
    body: "inter400",
    title: "inter700",
    size: 11,
    rowGap: 11,
    header: { ...header, font: "inter700", size: 28, inset: 35, color: cobalt, trim: "stripe" },
    section: { ...section, size: 11, decoration: "bar" },
  },
  campus: {
    ink: rgb(0.16, 0.1, 0.12),
    accent: wine,
    body: "inter400",
    title: "spectral600",
    size: 11.5,
    rowGap: 12,
    header: { ...header, size: 28, inset: 34, color: wine, align: "center", trim: "double" },
    section: { ...section, font: "spectral600", size: 14, decoration: "center" },
  },
  mono: {
    ink: black,
    accent: black,
    body: "inter400",
    title: "inter700",
    size: 11.5,
    rowGap: 13,
    header: { ...header, font: "inter700", size: 29, inset: 32, color: black, uppercase: true },
    section: { ...section, size: 11, gap: 21, tracking: 0.09, decoration: "overline" },
  },
  sage: {
    ink: forest,
    accent: sage,
    body: "inter400",
    title: "spectral600",
    size: 11,
    rowGap: 10,
    header: { ...header, size: 32, inset: 29, color: sage, align: "center" },
    section: { ...section, gap: 18, decoration: "band" },
  },
  prism: {
    ink: rgb(0.16, 0.1, 0.21),
    accent: iris,
    body: "inter400",
    title: "spectral600",
    size: 11,
    rowGap: 11,
    header: { ...header, font: "inter700", size: 36, inset: 29, color: iris, align: "right" },
    section: { ...section, size: 10.5, gap: 19, decoration: "tab" },
  },
  thesis: {
    ink: black,
    accent: navy,
    body: "spectral400",
    title: "spectral600",
    size: 12,
    rowGap: 13,
    stationery: "frame",
    header: { ...header, size: 27, contactSize: 11, color: navy, align: "center", trim: "rule" },
    section: { ...section, size: 10, gap: 17 },
  },
  circuit: {
    ink: rgb(0.06, 0.17, 0.18),
    accent: teal,
    body: "inter400",
    title: "inter700",
    size: 11,
    rowGap: 13,
    stationery: "rail",
    header: { ...header, font: "inter700", size: 32, inset: 34, color: teal },
    section: { ...section, size: 13, gap: 18, tracking: 0 },
  },
  ledger: {
    ink: rgb(0.08, 0.13, 0.18),
    accent: slate,
    body: "inter400",
    title: "inter700",
    size: 11,
    rowGap: 14,
    dateFill: rgb(0.88, 0.93, 0.96),
    header: {
      ...header,
      font: "inter700",
      size: 25,
      inset: 35,
      color: slate,
      align: "right",
      uppercase: true,
      trim: "double",
    },
    section: { ...section, size: 11.5, gap: 15, tracking: 0.05, decoration: "trailing" },
  },
  gazette: {
    ink: black,
    accent: black,
    body: "spectral400",
    title: "inter700",
    size: 12,
    rowGap: 12,
    header: {
      ...header,
      size: 32,
      inset: 39,
      contactSize: 11,
      color: black,
      align: "center",
      uppercase: true,
      trim: "masthead",
    },
    section: { ...section, size: 11, gap: 15, tracking: 0.07, decoration: "center" },
  },
  moss: {
    ink: forest,
    accent: olive,
    body: "inter400",
    title: "inter700",
    size: 11,
    rowGap: 11,
    header: {
      ...header,
      size: 36,
      inset: 22,
      color: olive,
      align: "center",
      trim: rgb(0.88, 0.93, 0.74),
    },
    section: { ...section, font: "spectral600", size: 16, gap: 13, tracking: 0, decoration: "bar" },
  },
  signal: {
    ink: black,
    accent: rgb(0.09, 0.1, 0.13),
    body: "inter400",
    title: "inter700",
    size: 10.75,
    rowGap: 11,
    dateFill: rgb(1, 0.94, 0.69),
    header: {
      ...header,
      font: "inter700",
      size: 26,
      inset: 23,
      color: black,
      uppercase: true,
      trim: rgb(1, 0.82, 0.21),
    },
    section: { ...section, size: 11, gap: 17, tracking: 0, decoration: "tab" },
  },
  quill: {
    ink: rgb(0.18, 0.1, 0.07),
    accent: copper,
    body: "spectral400",
    title: "spectral600",
    size: 12,
    rowGap: 12,
    header: {
      ...header,
      size: 32,
      inset: 33,
      contactSize: 11.5,
      color: copper,
      align: "right",
      trim: "rule",
    },
    section: { ...section, font: "spectral600", size: 14, gap: 16, tracking: 0, decoration: "marker" },
  },
};
