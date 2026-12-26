import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import type { PDFPageProxy } from "pdfjs-dist";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { emptyCV, entry } from "../src/cv/model.ts";
import type { Line } from "../src/cv/parse.ts";
import {
  collectLinks,
  descriptionLinks,
  restoreLinks,
  syncLinkLabels,
  type SourceLinks,
} from "../src/pdf/links.ts";
import { buildPdf } from "../src/pdf/write.ts";

test("a replaced or removed URL leaves no stale text or annotation in an exported draft", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const text = "https://old.example.org";
  for (const Link of ["https://example.org/new", ""]) {
    const cv = emptyCV();
    const project = entry({
      "Project name": "Store",
      Description: `• Live: ${text}\n• Built a store.`,
      Link,
    });
    project.linkLabels = [{ text, uri: `${text}/` }];
    cv.Projects = [project];
    const { file } = await buildPdf(cv);
    const doc = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
      .promise;
    try {
      const page = await doc.getPage(1);
      const words = (await page.getTextContent()).items.map((item) => ("str" in item ? item.str : ""));
      const links = (await page.getAnnotations()).map((item) => item.url);
      assert.doesNotMatch(words.join(""), /old\.example/);
      assert.match(words.join(""), /Built a store/);
      if (Link) assert.equal(words.join("").split(Link).length, 2);
      else assert.doesNotMatch(words.join(""), /Live:/);
      assert.deepEqual(links, Link ? [Link] : []);
    } finally {
      await doc.destroy();
    }
  }
});

test("editing an address preserves the adjacent caption and formatting throughout typing", () => {
  const text = "old.example.org";
  const uri = `https://${text}/`;
  const second = "https://example.org/code";
  const original = entry({ Link: `${uri} ${second}`, Description: `${text} | GitHub` });
  original.linkLabels = [
    { text, uri },
    { text: "GitHub", uri: second },
  ];
  original.formatting = [
    { list: "bullet", spans: [{ from: text.length + 3, to: text.length + 9, marks: ["bold"] }] },
  ];
  const edit = (value: string) =>
    syncLinkLabels({ ...original, values: { ...original.values, Link: `${value} ${second}` } });
  for (const value of ["", "h", "https:", "https://", "https://example.org/revised"]) {
    const updated = edit(value);
    assert.ok(!updated.values.Description?.includes(text));
    assert.ok(updated.values.Description?.includes("GitHub"));
    const span = updated.formatting?.[0]?.spans[0];
    assert.ok(span);
    assert.equal(updated.values.Description?.slice(span.from, span.to), "GitHub");
  }
  const replacement = "https://example.org/revised";
  const final = edit(replacement);
  assert.equal(edit("").values.Description, "GitHub");
  assert.equal(final.values.Description, `${replacement} | GitHub`);
  assert.deepEqual(
    descriptionLinks(final).inline.map((part) => part.uri),
    [replacement, second],
  );
  assert.equal(original.values.Description, `${text} | GitHub`);
  for (const body of [`${text}/custom`, `${text} and ${text}`, "New words"]) {
    original.values.Description = body;
    assert.equal(edit(replacement).values.Description, body);
  }
});

test("a link inside a sentence stays on its phrase until the phrase becomes ambiguous", async () => {
  const text = "Built a demo for Mini App.";
  const uri = "https://example.org/demo";
  const cv = emptyCV();
  const project = entry({ "Project name": "Store", Description: text });
  cv.Projects = [project];
  const title: Line = { page: 1, text: "Store", x: 0, y: 10, height: 10, right: 50 };
  const width = text.length * 5;
  const line: Line = {
    page: 1,
    text,
    x: 0,
    y: 25,
    height: 10,
    right: width,
    runs: [{ start: 0, text, x: 0, width }],
  };
  const left = text.indexOf("Mini") * 5 + 3;
  const page = {
    getViewport: () => ({ convertToViewportRectangle: (rect: number[]) => rect }),
    getAnnotations: async () => [{ subtype: "Link", url: uri, rect: [left, 16, width - 3, 24] }],
  } as unknown as PDFPageProxy;
  const links: SourceLinks = new Map();
  await collectLinks(page, [title, line], links);
  restoreLinks(cv, [[title, line]], links);
  assert.equal(project.values.Link, uri);
  assert.deepEqual(project.linkLabels, [{ text: "Mini App", uri }]);
  const replacement = "https://example.org/revised";
  project.values.Link = replacement;
  assert.deepEqual(descriptionLinks(project), {
    inline: [{ start: text.indexOf("Mini"), end: text.length - 1, uri: replacement }],
    remaining: "",
  });
  project.values.Description = `${text} Another Mini App.`;
  assert.deepEqual(descriptionLinks(project), { inline: [], remaining: replacement });
});
