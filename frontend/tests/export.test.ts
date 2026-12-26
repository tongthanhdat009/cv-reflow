import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  type CV,
  draftSchema,
  emptyCV,
  entry,
  firstTarget,
  layoutOf,
  rowsOf,
  withRows,
} from "../src/cv/model.ts";
import { parsePages, type Line } from "../src/cv/parse.ts";
import { exampleCV } from "../src/cv/profiles.ts";
import { templateIds } from "../src/cv/templates.ts";
import { requestAnalysis } from "../src/pdf/analysis.ts";
import { pageLines } from "../src/pdf/lines.ts";
import { restoreLinks } from "../src/pdf/links.ts";
import { buildPdf } from "../src/pdf/write.ts";

async function reimport(file: Blob) {
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
    .promise;
  try {
    const pages: Line[][] = [];
    for (let i = 1; i <= pdf.numPages; i++) pages.push(await pageLines(await pdf.getPage(i)));
    return { ...parsePages(pages), linesByPage: pages };
  } finally {
    await pdf.destroy();
  }
}

test("editable project labels and work links survive export without duplicate URL text", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const cv = emptyCV();
  const project = entry({ "Project name": "Store", Description: "• Live: Web | Admin" });
  const job = entry({ "Job title": "Designer", Description: "• Built a prototype." });
  job.source = { page: 1, lineIndex: 2, text: "Designer 2024", match: "2024" };
  cv.Projects = [project];
  cv.Experience = [job];
  const line = (text: string): Line => ({ page: 1, text, x: 0, y: 0, height: 10, right: 300 });
  const captions = line("• Live: Web | Admin");
  const work = line("• Built a prototype.");
  const urls = ["https://web.example.com/", "https://admin.example.com/"];
  const jobUrl = "https://example.com/work";
  restoreLinks(
    cv,
    [[line("Store"), captions, line("Designer 2024"), work]],
    new Map([
      [captions, urls],
      [work, [jobUrl]],
    ]),
  );
  assert.equal(job.values.Link, jobUrl);
  const inspect = async () => {
    const { file } = await buildPdf(cv);
    const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
      .promise;
    try {
      const page = await pdf.getPage(1);
      const links = (await page.getAnnotations()).map((item) => item.url);
      return { links, text: (await pageLines(page)).map((item) => item.text).join("\n") };
    } finally {
      await pdf.destroy();
    }
  };
  const initial = await inspect();
  assert.deepEqual(initial.links, [jobUrl, ...urls]);
  assert.match(initial.text, /Live: Web \| Admin/);
  assert.ok(!initial.text.includes("admin.example.com"));
  const replacement = "https://dashboard.example.org/";
  project.values.Link = `${urls[0]} ${replacement}`;
  const updated = await inspect();
  assert.ok(!updated.text.includes("dashboard.example.org"));
  assert.deepEqual(updated.links, [jobUrl, urls[0], replacement]);
  project.values.Link = urls[0] ?? "";
  project.values.Description = "Renamed";
  const edited = await inspect();
  assert.deepEqual(edited.links, [jobUrl, urls[0]]);
  assert.match(edited.text, /web.example.com/);
});

test("restored edits keep Certifications before Work Experience in the PDF", async (t) => {
  const cv = emptyCV();
  cv.Experience = [entry({ "Job title": "Engineer" })];
  const section = "custom:certifications";
  const certificate = entry({
    Title: "Cloud Associate",
    Subtitle: "Acme",
    "Year or period": "2025",
    Link: "https://example.org/cert",
    Description: "Cloud infrastructure",
  });
  cv.layout = [
    { id: section, title: "Certifications", hidden: false, rows: [certificate] },
    { id: "Experience", title: "Work Experience", hidden: false },
    { id: "Summary", title: "Summary", hidden: true },
    { id: "Education", title: "Education", hidden: true },
    { id: "Projects", title: "Projects", hidden: true },
    { id: "Skills", title: "Skills", hidden: true },
  ];
  const result = { id: crypto.randomUUID(), pages: 1, cv, pending: [] };
  t.mock.method(globalThis, "fetch", async (url: string) =>
    url === "/api/analyses"
      ? Response.json(result)
      : new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const source = await buildPdf(cv);
  const pages = (await reimport(source.file)).linesByPage;
  const draft = await requestAnalysis(
    new File([source.file], "cv.pdf"),
    pages,
    new AbortController().signal,
  );
  const [row] = rowsOf(draft.cv, section);
  assert.ok(row);
  draft.step = "Edit";
  draft.position = firstTarget(draft.cv, section);
  const edited = { ...row, values: { ...row.values, Title: "Cloud Expert" } };
  draft.cv = withRows(draft.cv, section, [edited]);
  const restored = draftSchema.parse(structuredClone(draft));
  assert.deepEqual(restored.imported.layout, cv.layout);
  assert.equal(restored.position.id, certificate.id);
  const { file } = await buildPdf(restored.cv, false, "folio");
  const { linesByPage } = await reimport(file);
  assert.deepEqual(
    linesByPage.flat().map((line) => line.text),
    [
      "Certifications",
      "Cloud Expert | 2025",
      "Acme",
      "https://example.org/cert",
      "Cloud infrastructure",
      "Work Experience",
      "Engineer",
    ],
  );
});

test("PDF fonts preserve Greek fields and word boundaries in Vietnamese headings", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const cv = emptyCV();
  const name = "Αλέξανδρος Παπαδόπουλος";
  const title = "Chứng chỉ chuyên môn";
  cv.Contact = [entry({ "Full name": name })];
  cv.layout = [
    ...layoutOf(cv).slice(1),
    {
      id: "custom:languages",
      title,
      hidden: false,
      rows: [entry({ Title: "Ελληνικά", Description: "Γειά σου" })],
    },
  ];
  for (const id of templateIds) {
    const { file } = await buildPdf(cv, false, id);
    const { linesByPage, pending } = await reimport(file);
    const nameLines = linesByPage.flat().slice(0, -3);
    assert.equal(
      nameLines
        .map((line) => line.text)
        .join(" ")
        .toUpperCase(),
      name.toUpperCase(),
      id,
    );
    assert.equal(pending[0]?.text.toUpperCase(), title.toUpperCase(), id);
    assert.deepEqual(
      pending.slice(1).map((item) => item.text),
      ["Ελληνικά", "Γειά σου"],
      id,
    );
  }
});

test("only visible unsupported characters prevent downloading a corrupt PDF", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const cv = emptyCV();
  cv.Contact = [entry({ "Full name": "Lan" })];
  cv.Skills = [entry({ Skill: "Design 💡" })];
  await assert.rejects(buildPdf(cv, false, "folio"), {
    name: "UnsupportedGlyphError",
    message: /💡.*U\+1F4A1/,
  });
  cv.layout = layoutOf(cv)
    .slice(1)
    .map((item) => ({ ...item, hidden: item.id === "Skills" }));
  const { file } = await buildPdf(cv, false, "folio");
  assert.equal((await reimport(file)).cv.Contact[0]?.values["Full name"], "Lan");
});

test("Mono keeps custom entries in Sources across pages until the next renamed section", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const original = emptyCV();
  original.Skills = [entry({ Skill: "Drawing" })];
  original.Summary = [entry({ Summary: "Designer" })];
  original.layout = [
    { id: "Skills", title: "Skills", hidden: false },
    {
      id: "custom:publications",
      title: "Publications",
      hidden: false,
      rows: [
        entry({
          Title: "Atlas",
          Subtitle: "Huế",
          "Year or period": "2024",
          Link: "https://example.org/atlas",
          Description: [...Array(60).fill("Notes"), "Education"].join("\n"),
        }),
      ],
    },
    { id: "custom:profile", title: "Profile", hidden: false, rows: [entry({ Title: "Biography" })] },
    { id: "Summary", title: "Overview", hidden: false },
    ...layoutOf(original).filter(({ id }) => ["Education", "Experience", "Projects"].includes(id)),
  ];
  const { file } = await buildPdf(original, false, "mono");
  const { cv, pending } = await reimport(file);
  assert.deepEqual(
    cv.Skills.map((row) => row.values.Skill),
    ["Drawing"],
  );
  assert.deepEqual(cv.Education, []);
  assert.equal(cv.Summary[0]?.values.Summary, "Designer");
  assert.equal(pending.at(-1)?.page, 2);
  assert.deepEqual(
    pending.map(({ text }) => text.replace(/\s/g, "")),
    [
      "PUBLICATIONS",
      "Atlas|2024",
      "Huế",
      "https://example.org/atlas",
      ...Array(60).fill("Notes"),
      "Education",
      "PROFILE",
      "Biography",
    ],
  );
});

test("Gazette retains punctuation at line breaks in the summary", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const original = exampleCV("gazette");
  const { file } = await buildPdf(original, false, "gazette");
  const { cv } = await reimport(file);
  assert.equal(cv.Summary[0]?.values.Summary?.replace(/\n/g, " "), original.Summary[0]?.values.Summary);
});

test("wrapped websites stay separate from location in every header alignment", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const website = `https://example.org/${"x".repeat(107)}`;
  const original = emptyCV();
  for (const id of templateIds) {
    for (const location of ["", "Da Nang"]) {
      original.Contact = [entry({ "Full name": "Lan Tran", Website: website, Location: location })];
      const { file } = await buildPdf(original, false, id);
      const { cv, pending } = await reimport(file);
      assert.equal(cv.Contact[0]?.values.Website, website, id);
      assert.equal(cv.Contact[0]?.values.Location ?? "", location, id);
      assert.deepEqual(pending, [], id);
    }
  }
});

test("descriptions keep punctuation and bullets after a wrapped project link or a role", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const original = emptyCV();
  const description = "Built tools for families,\n- Designed an experiment";
  const link = `https://example.org/${"a".repeat(127)}`;
  original.Experience = [
    entry({ "Job title": "Designer", Company: "Atlas", Description: description }),
    entry({ "Job title": "Developer", Description: description }),
  ];
  original.Projects = [entry({ "Project name": "Atlas", Link: link, Description: description })];
  const { file } = await buildPdf(original, false, "quill");
  const { cv } = await reimport(file);
  assert.deepEqual(
    cv.Experience.map((row) => row.values),
    original.Experience.map((row) => row.values),
  );
  assert.deepEqual(cv.Projects[0]?.values, original.Projects[0]?.values);
});

test("links spanning pages keep every fragment and the next physical date position", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const original = emptyCV();
  const website = `https://example.org/${"W".repeat(2900)}`;
  original.Contact = [entry({ "Full name": "Lan Tran", Website: website })];
  original.Experience = [entry({ "Job title": "Designer", "Start date": "2020", "End date": "2024" })];
  original.Projects = [entry({ "Project name": "Map", Link: website, Description: "Travel" })];
  const { file, pages } = await buildPdf(original, false, "campus");
  assert.ok(pages >= 3);
  const { cv, pending, linesByPage } = await reimport(file);
  assert.equal(cv.Contact[0]?.values.Website, website);
  assert.deepEqual(cv.Projects[0]?.values, original.Projects[0]?.values);
  const source = cv.Experience[0]?.source;
  assert.ok(source && typeof source.lineIndex === "number");
  assert.equal(source.page, 2);
  assert.equal(linesByPage[source.page - 1]?.[source.lineIndex]?.text, "Designer | 2020 to 2024");
  assert.deepEqual(pending, []);
});

test("templates lay out the same selectable A4 CV differently and keep the website clickable", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const cv = exampleCV("classic");
  const website = "https://cv.example.org/";
  cv.Contact = [entry({ "Full name": "Trần Hà Lan", Location: "Đà Nẵng", Website: website })];
  const layouts = new Set<string>();
  for (const id of templateIds) {
    const { file } = await buildPdf(cv, false, id);
    const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
      .promise;
    try {
      assert.equal(pdf.numPages, 1, id);
      const page = await pdf.getPage(1);
      const { width, height } = page.getViewport({ scale: 1 });
      assert.deepEqual([Math.round(width), Math.round(height)], [595, 842], id);
      const { items } = await page.getTextContent();
      const lines = items.filter((item) => "str" in item);
      const text = lines.map((item) => item.str).join("");
      assert.ok(text.toUpperCase().includes("TRẦN HÀ LAN"), id);
      assert.ok(text.includes("Đà Nẵng"), id);
      layouts.add(JSON.stringify(lines.map((item) => item.transform)));
      const label = lines.find((item) => item.str.endsWith(website));
      const link = (await page.getAnnotations()).find((item) => item.url === website);
      assert.ok(label && link, id);
      assert.ok(Math.abs(label.transform[4] + label.width - link.rect[2]) < 1, id);
    } finally {
      await pdf.destroy();
    }
  }
  assert.equal(layouts.size, templateIds.length);
});

test("all templates follow the visible layout and wrap long section titles within A4 margins", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const cv = emptyCV();
  cv.Contact = [entry({ "Full name": "Lan" })];
  cv.Summary = [entry({ Summary: "Designer" })];
  cv.Skills = [entry({ Skill: "Drawing" })];
  cv.Experience = [entry({ Company: "Private" })];
  const link = "https://example.com/art";
  const heading = `Giải ${"W".repeat(54)}`;
  cv.layout = [
    { id: "Skills", title: "Tools", hidden: false },
    { id: "Experience", title: "Jobs", hidden: true },
    {
      id: "custom:awards",
      title: heading.normalize("NFD"),
      hidden: false,
      rows: [
        entry({
          Title: "Gold",
          Subtitle: "Huế",
          "Year or period": "2024",
          Link: link,
          Description: "First prize",
        }),
        entry({ Description: "Runner-up" }),
      ],
    },
    { id: "custom:empty", title: "Empty", hidden: false, rows: [entry({ Title: " " })] },
    {
      id: "custom:private",
      title: "Drafts",
      hidden: true,
      rows: [entry({ Link: "https://hidden.org" })],
    },
    { id: "Education", title: "School", hidden: false },
    { id: "Projects", title: "Work", hidden: false },
    { id: "Summary", title: "Profile", hidden: false },
  ];
  for (const id of templateIds) {
    const { file } = await buildPdf(cv, false, id);
    const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
      .promise;
    try {
      assert.equal(pdf.numPages, 1, id);
      const page = await pdf.getPage(1);
      const { width } = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      const lines = items.filter((item) => "str" in item).filter((item) => item.str.trim());
      const text = lines.map((item) => item.str).join("");
      const expected = `Lan Tools Drawing ${heading} Gold 2024 Huế ${link} First prize Runner-up Profile Designer`;
      assert.equal(text.toUpperCase().replace(/\s/g, ""), expected.toUpperCase().replace(/\s/g, ""), id);
      const parsed = parsePages([await pageLines(page)]);
      assert.deepEqual(
        parsed.cv.Skills.map((row) => row.values.Skill),
        ["Drawing"],
        id,
      );
      assert.equal(parsed.cv.Summary[0]?.values.Summary, "Designer", id);
      assert.equal(
        parsed.pending
          .map(({ text }) => text)
          .join("")
          .toUpperCase()
          .replace(/[\s|]/g, ""),
        `${heading} Gold 2024 Huế ${link} First prize Runner-up`.toUpperCase().replace(/\s/g, ""),
        id,
      );
      for (const line of lines) {
        assert.ok(line.transform[4] >= 50 && line.transform[4] + line.width <= width - 50, id);
      }
      const year = lines.find((line) => line.str === "2024");
      const title = lines.find((line) => line.str === "Gold");
      assert.ok(year && title && year.transform[5] === title.transform[5], id);
      assert.ok(Math.abs(width - year.transform[4] - year.width - 51) < 1, id);
      assert.deepEqual(
        (await page.getAnnotations()).map((annotation) => annotation.url),
        [link],
        id,
      );
    } finally {
      await pdf.destroy();
    }
  }
});

test("wrapped project links keep the complete URL on each line and in extracted text", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const link = `https://example.com/${"ABC123".repeat(43)}/Z`;
  const cv = emptyCV();
  cv.Projects = [
    entry({ "Project name": "Transit", Link: link }),
    entry({ "Project name": "Code", Link: "javascript:alert(0)" }),
  ];
  const { file } = await buildPdf(cv);
  const data = new Uint8Array(await file.arrayBuffer());
  const raw = spawnSync("pdftotext", ["-raw", "-", "-"], { input: data, encoding: "utf8" });
  if ((raw.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") {
    t.diagnostic("Install Poppler to also check extraction of PDF ActualText.");
  } else {
    assert.equal(raw.status, 0, raw.stderr);
    assert.equal(raw.stdout.split(link).length, 2);
  }
  const pdf = await getDocument({ data, verbosity: 0 }).promise;
  try {
    const page = await pdf.getPage(1);
    const { width } = page.getViewport({ scale: 1 });
    const annotations = await page.getAnnotations();
    assert.ok(annotations.length > 1);
    for (const annotation of annotations) {
      assert.equal(annotation.url, link);
      assert.ok(annotation.rect[0] >= 0 && annotation.rect[2] <= width);
    }
  } finally {
    await pdf.destroy();
  }
});

async function checkSecondPage(cv: CV, expected: string) {
  const { file } = await buildPdf(cv);
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
    .promise;
  try {
    assert.equal(pdf.numPages, 2);
    const page = await pdf.getPage(2);
    const { items } = await page.getTextContent();
    const content = items
      .map((item) => ("str" in item ? item.str : ""))
      .join("")
      .replace(/\s/g, "");
    assert.equal(content, expected);
  } finally {
    await pdf.destroy();
  }
}

test("keeps a section heading with its first wrapped link at the page boundary", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const cv = emptyCV();
  cv.Contact = [entry({ "Full name": "Lan Tran", Email: "lan@example.com" })];
  cv.Experience = Array.from({ length: 9 }, (_, index) =>
    entry({
      "Job title": "Engineer",
      Company: `Studio ${index}`,
      Description: "Improved rider flow.",
    }),
  );
  const link = `https://example.com/${"abc".repeat(90)}`;
  cv.Projects = [entry({ Link: link })];
  await checkSecondPage(cv, `PROJECTS${link}`);

  const custom = emptyCV();
  custom.Summary = [entry({ Summary: Array(39).fill("Line").join("\n") })];
  custom.layout = [
    ...layoutOf(custom).slice(1),
    {
      id: "custom:portfolio",
      title: "Portfolio",
      hidden: false,
      rows: [entry({ "Year or period": "2026", Subtitle: "Funding", Link: link })],
    },
  ];
  await checkSecondPage(custom, `PORTFOLIO2026Funding${link}`);
});
