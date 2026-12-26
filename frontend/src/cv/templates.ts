export const templateIds = [
  "classic",
  "atlas",
  "folio",
  "studio",
  "linear",
  "campus",
  "mono",
  "sage",
  "prism",
  "thesis",
  "circuit",
  "ledger",
  "gazette",
  "moss",
  "signal",
  "quill",
] as const;
export type TemplateId = (typeof templateIds)[number];

export const categories = ["Professional", "Creative", "Academic", "Technical"] as const;

type Template = {
  name: string;
  category: (typeof categories)[number];
  role: string;
  description: string;
  background: string;
};

export const templates: Record<TemplateId, Template> = {
  classic: {
    name: "Classic",
    category: "Professional",
    role: "Product Designer",
    description: "A serif name and green headings give each section a clear starting point.",
    background: "bg-[#e1eee6]",
  },
  atlas: {
    name: "Atlas",
    category: "Technical",
    role: "Software Engineer",
    description: "A navy header separates contact details from a compact work history and project list.",
    background: "bg-[#e1e9f6]",
  },
  folio: {
    name: "Folio",
    category: "Professional",
    role: "Financial Analyst",
    description: "A centered name, fine rules and tight spacing leave more room for work history.",
    background: "bg-[#ece8f5]",
  },
  studio: {
    name: "Studio",
    category: "Creative",
    role: "Art Director",
    description:
      "Warm terracotta type and a peach header frame a short introduction and portfolio links.",
    background: "bg-[#f5e7de]",
  },
  linear: {
    name: "Linear",
    category: "Technical",
    role: "Data Scientist",
    description: "Cobalt accents and compact headings make it easy to scan tools, skills and projects.",
    background: "bg-[#dfeef3]",
  },
  campus: {
    name: "Campus",
    category: "Academic",
    role: "Research Assistant",
    description:
      "A formal serif heading and burgundy rules give research and education their own space.",
    background: "bg-[#f4e4e7]",
  },
  mono: {
    name: "Mono",
    category: "Creative",
    role: "Architect",
    description: "Bold black type and strong dividers keep the page legible in monochrome print.",
    background: "bg-[#e7e8e7]",
  },
  sage: {
    name: "Sage",
    category: "Professional",
    role: "Project Manager",
    description: "Pale green section bands guide the eye through a longer employment history.",
    background: "bg-[#e4edda]",
  },
  prism: {
    name: "Prism",
    category: "Creative",
    role: "Illustrator",
    description:
      "A right-aligned name and violet tabs frame a portfolio of commissions and exhibitions.",
    background: "bg-[#e9e1f8]",
  },
  thesis: {
    name: "Thesis",
    category: "Academic",
    role: "Economics Lecturer",
    description: "A fine navy border, centered name and serif text recall a bound dissertation.",
    background: "bg-[#e2e9f4]",
  },
  circuit: {
    name: "Circuit",
    category: "Technical",
    role: "Embedded Systems Engineer",
    description: "A teal line connects section markers beside a compact engineering résumé.",
    background: "bg-[#d4eeec]",
  },
  ledger: {
    name: "Ledger",
    category: "Professional",
    role: "Operations Analyst",
    description: "Fine dividers and shaded dates make it easy to follow a career across several roles.",
    background: "bg-[#e5ebf0]",
  },
  gazette: {
    name: "Gazette",
    category: "Academic",
    role: "Historian",
    description: "A newspaper masthead and centered headings lend a formal rhythm to long descriptions.",
    background: "bg-[#f0e9dc]",
  },
  moss: {
    name: "Moss",
    category: "Creative",
    role: "Landscape Designer",
    description:
      "A pale olive header and generous serif headings set off site work and design projects.",
    background: "bg-[#e7ecd1]",
  },
  signal: {
    name: "Signal",
    category: "Technical",
    role: "Cloud Engineer",
    description:
      "A sunflower header, dark section labels and highlighted dates suit concise technical roles.",
    background: "bg-[#f7e9c9]",
  },
  quill: {
    name: "Quill",
    category: "Academic",
    role: "Research Librarian",
    description:
      "Copper dividers, a right-aligned serif name and book type give research notes room to breathe.",
    background: "bg-[#f3e1da]",
  },
};
