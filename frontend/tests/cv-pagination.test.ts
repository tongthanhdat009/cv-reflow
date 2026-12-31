import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { type TestContext, test } from "node:test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { defaultTypesetting, emptyCV, entry, layoutOf } from "../src/cv/model.ts";
import { buildPdf } from "../src/pdf/write.ts";

function serveFonts(t: TestContext) {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
}

test("a dense CV fits on one sheet with all its text, links and selection targets", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  const website = "https://example.org/";
  cv.Contact = [entry({ "Full name": "Name", "Role title": "Technical Writer", Website: website })];
  cv.Summary = [entry({ Summary: "Technical writing for cloud applications. ".repeat(5) })];
  cv.Experience = Array.from({ length: 3 }, (_, index) =>
    entry({
      "Job title": `Technical Writer ${index}`,
      Company: `Company ${index}`,
      "Start date": "2023",
      "End date": "2025",
      Description: Array.from(
        { length: 4 },
        (_, line) => `• Detail ${index}.${line} ${"release ".repeat(10)}`,
      ).join("\n"),
    }),
  );
  cv.Education = [entry({ School: "University", Degree: "Bachelor of Arts" })];
  cv.Skills = Array.from({ length: 4 }, (_, i) => entry({ Skill: `Tools ${i}`, Group: `Group ${i}` }));
  cv.Projects = Array.from({ length: 3 }, (_, index) =>
    entry({
      "Project name": `Project ${index}`,
      Subtitle: "Open source",
      Description: `Report ${index} ${"analysis ".repeat(13)}`,
    }),
  );
  const original = structuredClone(cv);
  const { file, regions, pages } = await buildPdf(cv);
  assert.deepEqual(cv, original);
  assert.equal(pages, 1);
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 }).promise;
  try {
    assert.equal(pdf.numPages, 1);
    const page = await pdf.getPage(1);
    const { width, height } = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    const lines = items.filter((item) => "str" in item).filter((item) => item.str.trim());
    const text = lines.map((item) => item.str).join("").replace(/\s/g, "");
    assert.equal(text.match(/release/g)?.length, 120);
    assert.equal(text.match(/analysis/g)?.length, 39);
    assert.ok((await page.getAnnotations()).some((link) => link.url === website));
    for (const item of lines) {
      assert.ok(item.height >= 9.5);
      const x = item.transform[4];
      const y = item.transform[5];
      assert.ok(x >= 33 && x + item.width <= width - 33);
      assert.ok(y >= 33 && y + item.height <= height - 33);
    }
    for (const row of [...cv.Experience, ...cv.Projects]) {
      assert.ok(regions.some(({ target }) => target.id === row.id && target.field === "Description"));
    }
  } finally {
    await pdf.destroy();
  }
});

test("an explicit page layout preserves its text size and shares overflow between sheets", async (t) => {
  serveFonts(t);
  const cv = emptyCV();
  cv.typesetting = { ...defaultTypesetting };
  cv.Summary = [entry({ Summary: Array(46).fill("Delivery").join("\n") })];
  const { file, pages, regions } = await buildPdf(cv);
  assert.equal(pages, 2);
  assert.ok((regions.at(-1)?.bottom ?? 0) > 0.2);
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 }).promise;
  try {
    let count = 0;
    for (const number of [1, 2]) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      for (const item of items) {
        if (!("str" in item) || item.str !== "Delivery") continue;
        assert.equal(item.height, 11);
        assert.ok(Math.abs(item.transform[4] - 51) < 0.1);
        count++;
      }
    }
    assert.equal(count, 46);
  } finally {
    await pdf.destroy();
  }
  cv.typesetting = undefined;
  assert.equal((await buildPdf(cv)).pages, 1);
  cv.Skills = [entry({ Skill: "Writing" })];
  cv.Summary = [entry({ Summary: "First page" })];
  cv.layout = layoutOf(cv).slice(1).map((item) => ({ ...item, pageBreak: item.id === "Skills" }));
  const manual = await buildPdf(cv);
  assert.equal(manual.pages, 2);
  assert.equal(manual.regions.at(-1)?.target.section, "Skills");
});
