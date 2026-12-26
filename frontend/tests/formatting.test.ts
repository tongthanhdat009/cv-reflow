import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { Fragment, Slice } from "prosemirror-model";
import { AllSelection, TextSelection, type Transaction } from "prosemirror-state";
import { changesSinceImport } from "../src/cv/changes.ts";
import { draftSchema, emptyCV, entry, newDraft } from "../src/cv/model.ts";
import { pageLines } from "../src/pdf/lines.ts";
import { buildPdf } from "../src/pdf/write.ts";
import {
  commands,
  pasteText,
  readText,
  splitPastedLines,
  startEditor,
} from "../src/screens/richText.ts";

test("plain text paste follows the explicitly enabled and cleared marks at the caret", () => {
  let state = startEditor("");
  function toggleBold() {
    commands.bold(state, (transaction) => {
      state = state.apply(transaction);
    });
  }
  function paste(value: string) {
    const slice = pasteText(value, state.selection.$from, state.storedMarks);
    state = state.apply(state.tr.replaceSelection(slice));
  }
  toggleBold();
  paste("One");
  toggleBold();
  paste("Two");
  assert.deepEqual(readText(state.doc), {
    value: "OneTwo",
    formatting: [{ list: undefined, spans: [{ from: 0, to: 3, marks: ["bold"] }] }],
  });
});

test("HTML paste splits marked line breaks in paragraph and inline clipboard fragments", () => {
  const state = startEditor("");
  const { schema } = state;
  const bold = schema.mark("bold");
  const runs = Fragment.fromArray([
    schema.text("One", [bold]),
    schema.node("lineBreak"),
    schema.text("Two", [bold, schema.mark("italic")]),
  ]);
  const paragraph = schema.node("paragraph", null, runs);
  for (const slice of [new Slice(runs, 0, 0), new Slice(Fragment.from(paragraph), 1, 1)]) {
    const pasted = state.tr.replaceSelection(splitPastedLines(slice, state.selection));
    assert.deepEqual(readText(pasted.doc), {
      value: "One\nTwo",
      formatting: [
        { list: undefined, spans: [{ from: 0, to: 3, marks: ["bold"] }] },
        { list: undefined, spans: [{ from: 0, to: 3, marks: ["bold", "italic"] }] },
      ],
    });
  }
});

test("pasting list items after text or into a selected paragraph keeps every marker", () => {
  for (const list of ["number", "bullet"] as const) {
    const format = [
      { list, spans: [{ from: 0, to: 3, marks: ["bold" as const] }] },
      { list, spans: [] },
    ];
    const source = startEditor("One\nTwo", format);
    const slice = TextSelection.create(source.doc, 1, source.doc.content.size - 1).content();
    const previous = startEditor("Prev");
    const end = TextSelection.create(previous.doc, 5);
    const appended = previous.tr.setSelection(end).replaceSelection(splitPastedLines(slice, end));
    assert.deepEqual(readText(appended.doc), {
      value: "Prev\nOne\nTwo",
      formatting: [{ list: undefined, spans: [] }, ...format],
    });
    for (const value of ["", "Old text", "Two\nparagraphs"]) {
      const state = startEditor(value);
      const selection = TextSelection.create(state.doc, 1, state.doc.content.size - 1);
      const pasted = state.tr
        .setSelection(selection)
        .replaceSelection(splitPastedLines(slice, selection));
      assert.deepEqual(readText(pasted.doc), { value: "One\nTwo", formatting: format });
    }
  }
});

test("switching list types preserves explicit bold and plain text at the caret", () => {
  let state = startEditor("");
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  function paste(value: string) {
    const slice = pasteText(value, state.selection.$from, state.storedMarks);
    apply(state.tr.replaceSelection(splitPastedLines(slice, state.selection)));
  }
  commands.bold(state, apply);
  commands.bullet(state, apply);
  paste("One");
  commands.bold(state, apply);
  commands.number(state, apply);
  paste("Two");
  assert.deepEqual(readText(state.doc), {
    value: "OneTwo",
    formatting: [{ list: "number", spans: [{ from: 0, to: 3, marks: ["bold"] }] }],
  });
});

test("pasting plain text into a formatted list preserves empty lines and styles", () => {
  const state = startEditor("Lan", [{ list: "bullet", spans: [{ from: 0, to: 3, marks: ["bold"] }] }]);
  const selection = TextSelection.create(state.doc, 4);
  const pasted = pasteText(" Trần\r\n\r\nĐà Nẵng", selection.$from);
  const result = readText(state.apply(state.tr.setSelection(selection).replaceSelection(pasted)).doc);
  assert.equal(result.value, "Lan Trần\n\nĐà Nẵng");
  assert.deepEqual(
    result.formatting?.map((line) => line.list),
    ["bullet", "bullet", "bullet"],
  );
  assert.deepEqual(result.formatting?.[2]?.spans[0]?.marks, ["bold"]);
});

test("editor marks, lists and undo round-trip in the draft while preserving plain text", () => {
  const value = "Trần Hà Lan\nDesigner";
  const cv = emptyCV();
  const row = entry({ Summary: value });
  cv.Summary = [row];
  const draft = newDraft("lan.pdf", new Blob(), 1, cv);
  let state = startEditor(value);
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  assert.deepEqual(readText(state.doc), { value, formatting: undefined });
  apply(state.tr.setSelection(TextSelection.create(state.doc, 1, 5)));
  commands.bold(state, apply);
  commands.italic(state, apply);
  commands.underline(state, apply);
  apply(state.tr.setSelection(new AllSelection(state.doc)));
  commands.number(state, apply);
  const edited = readText(state.doc);
  assert.equal(edited.value, value);
  assert.deepEqual(edited.formatting, [
    { list: "number", spans: [{ from: 0, to: 4, marks: ["bold", "italic", "underline"] }] },
    { list: "number", spans: [] },
  ]);
  draft.cv.Summary = [{ ...row, formatting: edited.formatting }];
  const restored = draftSchema.parse(structuredClone(draft));
  const changes = changesSinceImport(restored.imported, restored.cv);
  assert.equal(changes.length, 1);
  assert.equal(changes[0]?.before, "Plain text");
  assert.match(changes[0]?.after ?? "", /Bold/);
  state = startEditor(value, restored.cv.Summary[0]?.formatting);
  assert.deepEqual(readText(state.doc), edited);
  apply(state.tr.setSelection(new AllSelection(state.doc)));
  commands.clear(state, apply);
  assert.equal(readText(state.doc).formatting, undefined);
  commands.undo(state, apply);
  assert.deepEqual(readText(state.doc), edited);
  commands.redo(state, apply);
  assert.deepEqual(readText(state.doc), { value, formatting: undefined });
});

test("rich PDF runs preserve Vietnamese, list numbering, description tags and A4 wrapping", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string) => new Response(await readFile(new URL(`../public${url}`, import.meta.url))),
  );
  const cv = emptyCV();
  cv.Summary = [
    {
      ...entry({ Summary: "Trần Hà Lan" }),
      formatting: [
        {
          spans: [
            { from: 0, to: 4, marks: ["bold"] },
            { from: 5, to: 7, marks: ["italic", "underline"] },
          ],
        },
      ],
    },
  ];
  const longWord = "W".repeat(170);
  cv.Experience = [
    {
      ...entry({ "Job title": "Designer", Description: `One\nTwo\nThree\n${longWord}` }),
      formatting: [
        { list: "number", spans: [] },
        { list: "number", spans: [] },
        { list: "bullet", spans: [] },
        { list: "number", spans: [{ from: 15, to: 120, marks: ["bold"] }] },
      ],
    },
  ];
  const { file } = await buildPdf(cv);
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
    .promise;
  try {
    const page = await pdf.getPage(1);
    const { items } = await page.getTextContent();
    const text = items.filter((item) => "str" in item);
    const bold = text.find((item) => item.str.trim() === "Trần");
    const italic = text.find((item) => item.str.trim().startsWith("Hà"));
    assert.ok(bold && italic);
    assert.notEqual(bold.fontName, italic.fontName);
    assert.ok(italic.transform[2] > 0);
    const lines = await pageLines(page);
    assert.equal(lines[1]?.text, "Trần Hà Lan");
    const content = lines.filter((line) => line.content === "Description");
    assert.equal(
      content
        .map((line) => line.text)
        .join("")
        .replaceAll(" ", ""),
      `1.One2.Two•Three1.${longWord}`,
    );
    for (const line of content) assert.ok(line.right <= 545);
  } finally {
    await pdf.destroy();
  }
});
