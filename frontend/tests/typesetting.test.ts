import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { type TestContext, test } from "node:test";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { fontIds } from "../src/cv/fonts.ts";
import { type CV, defaultTypesetting, emptyCV, entry, layoutOf } from "../src/cv/model.ts";
import { lineHeightRatio } from "../src/pdf/styles.ts";
import { buildPdf } from "../src/pdf/write.ts";

function serveFonts(t: TestContext) {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
}

async function inspect(cv: CV) {
  const { file, pages, regions } = await buildPdf(cv);
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
    .promise;
  try {
    assert.equal(pdf.numPages, pages);
    const lines = [];
    for (let number = 1; number <= pages; number++) {
      const page = await pdf.getPage(number);
      const { width, height } = page.getViewport({ scale: 1 });
      const bands = regions.filter((region) => region.page === number);
      assert.ok(bands.length);
      for (const [index, band] of bands.entries()) {
        assert.ok(0 <= band.top && band.top < band.bottom && band.bottom <= 1);
        assert.ok(0 <= band.left && band.left < band.right && band.right <= 1);
        const prior = bands[index - 1];
        if (prior && prior.bottom > band.top) {
          assert.equal(prior.top, band.top);
          assert.ok(prior.right <= band.left);
        }
      }
      for (const item of (await page.getTextContent()).items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const y = height - item.transform[5];
        const center = (y - item.height / 2) / height;
        const x = (item.transform[4] + item.width / 2) / width;
        const hit =
          bands.find(
            (band) => band.top <= center && center <= band.bottom && band.left <= x && x <= band.right,
          ) ?? bands.find((band) => band.top <= center && center <= band.bottom);
        assert.ok(hit, `Missing selection for ${item.str} on page ${number}`);
        lines.push({ text: item.str, x: item.transform[4], y, size: item.height, ...hit });
      }
    }
    return { lines, regions, pages };
  } finally {
    await pdf.destroy();
  }
}

test("Vietnamese and English words stay searchable in every CV font", async (t) => {
  serveFonts(t);
  const text = "Kỹ sư phần mềm, field office workflow";
  for (const font of fontIds) {
    const cv = emptyCV();
    cv.font = font;
    cv.Summary = [entry({ Summary: text })];
    const { lines } = await inspect(cv);
    assert.ok(lines.some((line) => line.text === text), font);
  }
});

test("short bullets remain on one sheet when they wrap at a page break", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  const description = Array.from(
    { length: 48 },
    (_, index) => `• Start${index} ${"delivery ".repeat(15)}end${index}.`,
  ).join("\n");
  cv.Experience = [entry({ "Job title": "Developer", Description: description })];
  const { lines, pages } = await inspect(cv);
  assert.ok(pages > 1);
  for (let index = 0; index < 48; index++) {
    const start = lines.find((line) => line.text.includes(`Start${index} `));
    const end = lines.find((line) => line.text.includes(`end${index}.`));
    assert.ok(start && end);
    assert.equal(start.page, end.page);
  }
});

test("11pt body text uses the same line height in Write and PDF at 100% and 120%", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  cv.Summary = [entry({ Summary: "First\nSecond" })];
  for (const [spacing, expected] of [
    [1, 15.4],
    [1.2, 16.17],
  ] as const) {
    cv.typesetting = { ...defaultTypesetting, spacing };
    const { lines } = await inspect(cv);
    const first = lines.find((line) => line.text === "First");
    const second = lines.find((line) => line.text === "Second");
    assert.ok(first && second);
    assert.equal(first.size, 11);
    assert.ok(Math.abs(first.size * lineHeightRatio(spacing) - expected) < 0.01);
    assert.ok(Math.abs(second.y - first.y - expected) < 0.01);
  }
});

test("font size, line spacing and page margins move selectable PDF text", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  cv.Contact = [entry({ "Full name": "Lan", Email: "lan@example.org" })];
  cv.Summary = [entry({ Summary: "First\nSecond" })];
  for (const margin of [12, 24]) {
    const size = margin === 12 ? -1.5 : 2;
    const positions = [];
    for (const spacing of [0.8, 1.4]) {
      const { lines } = await inspect({ ...cv, typesetting: { size, spacing, margin } });
      const name = lines.find((line) => line.text === "Lan");
      const first = lines.find((line) => line.text === "First");
      const second = lines.find((line) => line.text === "Second");
      assert.ok(name && first && second);
      assert.equal(name.target.field, "Full name");
      assert.equal(lines.find((line) => line.text === "lan@example.org")?.target.field, "Email");
      assert.equal(first.target.field, "Summary");
      assert.equal(first.size, 11 + size);
      assert.ok(Math.abs(first.x - (margin * 72) / 25.4) < 0.01);
      assert.ok(Math.abs(name.y - name.size - first.x) < 0.01);
      positions.push(second.y - first.y);
    }
    const [compact, loose] = positions;
    assert.ok(compact && loose && compact < loose);
  }
});

test("the role under the name and formatted education notes are individually editable", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  const contact = entry({
    "Full name": "Lan",
    "Role title": "Software Engineer (AI Training)",
    Email: "lan@example.org",
  });
  const school = entry({
    School: "Saigon University",
    Degree: "Information Technology",
    "Year or period": "Expected Mar 2027",
    Description: "GPA 7.64/10",
  });
  school.formatting = [{ list: "bullet", spans: [{ from: 0, to: 3, marks: ["bold"] }] }];
  cv.Contact = [contact];
  cv.Education = [school];
  const { lines } = await inspect(cv);
  const [name, role, email] = lines;
  assert.ok(name && role && email);
  assert.equal(name.text, "Lan");
  assert.equal(role.text, "Software Engineer (AI Training)");
  assert.equal(email.text, "lan@example.org");
  assert.ok(name.y < role.y && role.y < email.y);
  assert.deepEqual(role.target, { section: "Contact", id: contact.id, field: "Role title" });
  const notes = lines.filter(
    (line) => line.target.id === school.id && line.target.field === "Description",
  );
  assert.equal(
    notes
      .map((line) => line.text)
      .join("")
      .replaceAll(/\s/g, ""),
    "•GPA7.64/10",
  );
});

test("mixed fonts, point sizes, colors and alignment keep dates and linked labels in place", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  cv.font = "roboto";
  const contact = entry({ "Full name": "Nguyễn Văn An" });
  contact.fieldFormatting = {
    "Full name": [{ align: "center", spans: [{ from: 0, to: 13, marks: [], size: 31 }] }],
  };
  cv.Contact = [contact];
  const uri = "https://example.org/";
  const job = entry({
    "Job title": "Kỹ sư",
    "Start date": "2021",
    "End date": "2026",
    Description: "Giá trị Lan\nDòng tiếp",
    Link: uri,
  });
  job.linkLabels = [{ text: "Lan", uri }];
  job.fieldFormatting = {
    "Job title": [
      {
        spans: [
          { from: 0, to: 5, marks: ["underline"], size: 22, color: "#d72638", font: "spectral" },
        ],
      },
    ],
  };
  job.formatting = [
    {
      align: "right",
      spans: [{ from: 0, to: 7, marks: ["bold"], size: 29, color: "#36ab77", font: "inter" }],
    },
  ];
  cv.Experience = [job];
  const { file, regions } = await buildPdf(cv);
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
    .promise;
  try {
    const page = await pdf.getPage(1);
    const { width } = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    const text = items.filter((item) => "str" in item);
    const name = text.find((item) => item.str === "Nguyễn Văn An");
    const title = text.find((item) => item.str === "Kỹ sư");
    const date = text.find((item) => item.str === "2021 to 2026");
    const large = text.find((item) => item.str.trim() === "Giá trị");
    const label = text.find((item) => item.str.trim() === "Lan");
    const next = text.find((item) => item.str === "Dòng tiếp");
    assert.ok(name && title && date && large && label && next);
    assert.equal(name.height, 31);
    assert.ok(Math.abs(name.transform[4] + name.width / 2 - width / 2) < 0.1);
    assert.equal(title.height, 22);
    assert.equal(title.transform[5], date.transform[5]);
    assert.ok(regions.some(({ target }) => target.field === "End date"));
    assert.equal(large.height, 29);
    assert.equal(large.transform[5], label.transform[5]);
    assert.ok(large.transform[5] - next.transform[5] > next.height + large.height * 0.3);
    assert.ok(Math.abs(label.transform[4] + label.width - date.transform[4] - date.width) < 0.1);
    const link = (await page.getAnnotations()).find((annotation) => annotation.url === uri);
    assert.ok(link && Math.abs(link.rect[0] - label.transform[4]) < 0.1);
    assert.ok(Math.abs(link.rect[2] - label.transform[4] - label.width) < 0.1);
    const { fnArray, argsArray } = await page.getOperatorList();
    const colors = argsArray.filter((_, index) => fnArray[index] === OPS.setFillRGBColor).flat();
    assert.ok(colors.includes("#d72638") && colors.includes("#36ab77"));
    assert.match(page.commonObjs.get(name.fontName).name, /^Roboto/);
    assert.match(page.commonObjs.get(title.fontName).name, /^Spectral/);
    assert.match(page.commonObjs.get(large.fontName).name, /^Inter/);
    assert.match(page.commonObjs.get(label.fontName).name, /^Roboto/);
  } finally {
    await pdf.destroy();
  }
});

test("only the non-breaking hyphen falls back to Inter in a right-aligned date", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  cv.font = "bevietnampro";
  cv.Experience = [
    entry({ "Job title": "Developer", "Start date": "2021\u201101", "End date": "2026" }),
  ];
  const { file, regions } = await buildPdf(cv);
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
    .promise;
  try {
    const page = await pdf.getPage(1);
    const { items } = await page.getTextContent({ disableNormalization: true });
    await page.getOperatorList();
    const text = items.filter((item) => "str" in item);
    const title = text.find((item) => item.str === "Developer");
    const date = text.filter((item) => /[\d\u2011]/.test(item.str));
    assert.deepEqual(
      date.map((item) => [item.str, page.commonObjs.get(item.fontName).name.split("-")[0]]),
      [
        ["2021", "BeVietnamPro"],
        ["\u2011", "Inter"],
        ["01 to 2026", "BeVietnamPro"],
      ],
    );
    const { width } = page.getViewport({ scale: 1 });
    const start = regions.find(({ target }) => target.field === "Start date");
    const end = regions.find(({ target }) => target.field === "End date");
    const [first, hyphen, last] = date;
    assert.ok(title && start && end && first && hyphen && last);
    assert.equal(title.transform[5], first.transform[5]);
    assert.ok(start.left * width <= first.transform[4] && hyphen.transform[4] < start.right * width);
    assert.ok(start.right < end.left && last.transform[4] + last.width <= end.right * width);
    assert.ok(Math.abs(last.transform[4] + last.width + title.transform[4] - width) < 0.1);
  } finally {
    await pdf.destroy();
  }
});

test("large titles move with their heading and wrap above their dates", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  cv.Summary = [entry({ Summary: Array(40).fill("Đà Nẵng").join("\n") })];
  const title = "Kỹ sư phần mềm và kiến trúc sư giải pháp";
  const job = entry({ "Job title": title, "Start date": "2020", "End date": "2024" });
  job.fieldFormatting = {
    "Job title": [{ spans: [{ from: 0, to: title.length, marks: [], size: 36 }] }],
  };
  cv.Experience = [job];
  const { lines } = await inspect(cv);
  const heading = lines.find((line) => line.text === "EXPERIENCE");
  const wrapped = lines.filter((line) => line.size === 36);
  const dates = lines.find((line) => line.text === "2020 to 2024");
  const first = wrapped[0];
  const last = wrapped.at(-1);
  assert.ok(heading && first && last && dates);
  assert.equal(heading.page, first.page);
  assert.equal(wrapped.map((line) => line.text).join(" "), title);
  assert.ok(last.y - first.y > first.size);
  assert.ok(dates.y - last.y > dates.size);
});

test("page breaks skip empty and hidden sections and preserve field targets over page boundaries", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  const role = entry({
    "Job title": "Developer",
    Company: "Acme",
    Description: Array(75).fill("Delivery").join("\n"),
  });
  role.formatting = [{ list: "bullet", spans: [{ from: 0, to: 8, marks: ["bold"] }] }];
  const award = entry({ Title: "Gold", Subtitle: "Hanoi", Link: "https://example.org" });
  cv.Experience = [entry(), role];
  cv.Skills = [entry({ Skill: "Hidden" })];
  cv.layout = [
    ...layoutOf(cv)
      .slice(1)
      .map((item) => ({ ...item, pageBreak: true, hidden: item.id === "Skills" })),
    { id: "custom:awards", title: "Awards", hidden: false, pageBreak: true, rows: [award] },
  ];
  const { lines, regions, pages } = await inspect(cv);
  assert.equal(pages, 3);
  assert.deepEqual(
    regions.map(({ target, page }) => [page, target.section, target.id, target.field]),
    [
      [1, "Experience", role.id, "Job title"],
      [1, "Experience", role.id, "Company"],
      [1, "Experience", role.id, "Description"],
      [2, "Experience", role.id, "Description"],
      [3, "custom:awards", award.id, "Title"],
      [3, "custom:awards", award.id, "Subtitle"],
      [3, "custom:awards", award.id, "Link"],
    ],
  );
  assert.equal(lines.find((line) => line.text === "Acme")?.target.field, "Company");
  assert.equal(lines.find((line) => line.text === "Hanoi")?.target.field, "Subtitle");
});
test("contact details, dates, and individual skills have distinct targets on shared lines", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  cv.Contact = [
    entry({ Location: "Hà Nội", Email: "a@example.com", Phone: "123", Website: "https://cv.dev" }),
  ];
  cv.Experience = [entry({ "Job title": "Engineer", "Start date": "2021", "End date": "2023" })];
  cv.Skills = Array.from({ length: 28 }, (_, index) => entry({ Skill: `Tool ${index}` }));
  const { regions } = await inspect(cv);
  const targets = regions.filter((region) => !region.heading);
  assert.deepEqual(
    targets.slice(0, 7).map((region) => region.target.field),
    ["Location", "Email", "Phone", "Website", "Job title", "Start date", "End date"],
  );
  assert.equal(targets[0]?.top, targets[3]?.top);
  assert.equal(targets[4]?.top, targets[6]?.top);
  const skills = targets.filter((region) => region.target.section === "Skills");
  assert.ok(new Set(skills.map((region) => region.top)).size > 1);
  assert.deepEqual(
    [...new Set(skills.map((region) => region.target.id))],
    cv.Skills.map((row) => row.id),
  );
});
