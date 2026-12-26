import assert from "node:assert/strict";
import { test } from "node:test";
import { selectAll } from "prosemirror-commands";
import { AllSelection, TextSelection, type Transaction } from "prosemirror-state";
import { describeFormatting, formattingSchema, textBlocks } from "../src/cv/format.ts";
import { emptyCV, entry } from "../src/cv/model.ts";
import { paperState, writePaper } from "../src/screens/paper.ts";
import {
  commands,
  hasMark,
  pasteText,
  readText,
  selectedStyle,
  setAlignment,
  setStyle,
  splitPastedLines,
  startEditor,
} from "../src/screens/richText.ts";

test("bold, italic and underline consistently apply to a mixed selection before toggling off", () => {
  let state = startEditor("Product designer", [
    { spans: [{ from: 0, to: 7, marks: ["bold", "italic", "underline"] }] },
  ]);
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  apply(state.tr.setSelection(TextSelection.create(state.doc, 1, 10)));
  for (const mark of ["bold", "italic", "underline"] as const) {
    assert.equal(hasMark(state, mark), false);
    commands[mark](state, apply);
    assert.equal(hasMark(state, mark), true);
    commands[mark](state, apply);
    assert.equal(hasMark(state, mark), false);
  }
  assert.equal(readText(state.doc).formatting, undefined);
});

test("style changes keep unrelated attributes across mixed fonts and undo as one action", () => {
  const value = "Trần Lan";
  let state = startEditor(value, [
    {
      spans: [
        { from: 0, to: 4, marks: ["bold"], font: "spectral" },
        { from: 5, to: 8, marks: [], font: "inter" },
      ],
    },
  ]);
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  const original = readText(state.doc);
  apply(state.tr.setSelection(TextSelection.create(state.doc, 2, 7)));
  setStyle({ size: 13.5, color: "#AD1234" })(state, apply);
  assert.deepEqual(selectedStyle(state), { mixedFont: true, size: 13.5, color: "#AD1234" });
  const edited = readText(state.doc);
  assert.deepEqual(textBlocks(value, edited.formatting)[0]?.runs, [
    { text: "T", marks: ["bold"], font: "spectral" },
    { text: "rần", marks: ["bold"], font: "spectral", size: 13.5, color: "#AD1234" },
    { text: " ", marks: [], size: 13.5, color: "#AD1234" },
    { text: "L", marks: [], font: "inter", size: 13.5, color: "#AD1234" },
    { text: "an", marks: [], font: "inter" },
  ]);
  commands.undo(state, apply);
  assert.deepEqual(readText(state.doc), original);
  commands.redo(state, apply);
  assert.deepEqual(readText(state.doc), edited);
  setStyle({ size: null })(state, apply);
  assert.deepEqual(selectedStyle(state), { mixedFont: true, color: "#AD1234" });
  setStyle({ color: null })(state, apply);
  assert.deepEqual(readText(state.doc), original);
});

test("select all in Write changes the CV font and removes overrides in one undoable edit", () => {
  const cv = emptyCV();
  cv.font = "inter";
  cv.Contact = [entry({ "Full name": "Lan", Email: "lan@example.com" })];
  const summary = entry({ Summary: "Designer" });
  summary.formatting = [
    {
      align: "right",
      list: "bullet",
      spans: [{ from: 0, to: 8, marks: ["italic"], font: "spectral", size: 14 }],
    },
  ];
  cv.Summary = [summary];
  let state = paperState(cv);
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  selectAll(state, apply);
  const before = state.doc;
  assert.equal(selectedStyle(state).mixedFont, true);
  setStyle({ font: "roboto" })(state, apply);
  const saved = writePaper(cv, before, state.doc);
  assert.equal(saved.font, "roboto");
  assert.deepEqual(saved.Contact, cv.Contact);
  assert.deepEqual(saved.Summary[0]?.formatting, [
    { align: "right", list: "bullet", spans: [{ from: 0, to: 8, marks: ["italic"], size: 14 }] },
  ]);
  assert.equal(selectedStyle(state).font, "roboto");
  commands.undo(state, apply);
  assert.ok(state.doc.eq(before));
  commands.redo(state, apply);
  const edited = state.doc;
  assert.ok(edited.eq(paperState(saved).doc));
  setStyle({ font: null })(state, apply);
  assert.equal(writePaper(saved, edited, state.doc).font, undefined);
  assert.equal(selectedStyle(state).font, undefined);
  commands.undo(state, apply);
  assert.equal(selectedStyle(state).font, "roboto");
});

test("select all in a standalone field applies the font to its text", () => {
  let state = startEditor("Lan");
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  selectAll(state, apply);
  setStyle({ font: "roboto" })(state, apply);
  assert.equal(readText(state.doc).formatting?.[0]?.spans[0]?.font, "roboto");
  assert.equal(state.doc.attrs.font, null);
});

test("caret styles survive list and alignment changes, typing, multiline paste and reload", () => {
  let state = startEditor("");
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  const style = { font: "bevietnampro", size: 16, color: "#2049af" } as const;
  setStyle(style)(state, apply);
  commands.number(state, apply);
  setAlignment("center")(state, apply);
  assert.deepEqual(selectedStyle(state), { ...style, align: "center" });
  apply(state.tr.insertText("Hà"));
  setStyle({ color: null, font: null })(state, apply);
  const pasted = pasteText(" Nội\nDesigner", state.selection.$from, state.storedMarks);
  apply(state.tr.replaceSelection(splitPastedLines(pasted, state.selection)));
  const edited = readText(state.doc);
  assert.equal(edited.value, "Hà Nội\nDesigner");
  assert.deepEqual(edited.formatting, [
    {
      list: "number",
      align: "center",
      spans: [
        { from: 0, to: 2, marks: [], ...style },
        { from: 2, to: 6, marks: [], size: 16 },
      ],
    },
    { list: "number", align: "center", spans: [{ from: 0, to: 8, marks: [], size: 16 }] },
  ]);
  const saved = formattingSchema.parse(JSON.parse(JSON.stringify(edited.formatting)));
  assert.match(describeFormatting(saved), /Align center, Be Vietnam Pro, 16 pt, #2049af/);
  state = startEditor(edited.value, saved);
  assert.deepEqual(readText(state.doc), edited);
  apply(state.tr.setSelection(new AllSelection(state.doc)));
  assert.deepEqual(selectedStyle(state), { mixedFont: true, size: 16, align: "center" });
  commands.clear(state, apply);
  assert.equal(readText(state.doc).formatting, undefined);
  commands.undo(state, apply);
  assert.deepEqual(readText(state.doc), edited);
});

test("paragraph alignment works independently of text marks, including empty lines", () => {
  let state = startEditor("A\n\nB");
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  apply(state.tr.setSelection(TextSelection.create(state.doc, 4)));
  setAlignment("right")(state, apply);
  assert.equal(readText(state.doc).formatting?.[1]?.align, "right");
  apply(state.tr.setSelection(new AllSelection(state.doc)));
  assert.equal(selectedStyle(state).align, undefined);
  assert.equal(selectedStyle(state).mixedAlign, true);
  setAlignment("left")(state, apply);
  assert.equal(selectedStyle(state).mixedAlign, undefined);
  assert.deepEqual(
    readText(state.doc).formatting?.map((line) => line.align),
    ["left", "left", "left"],
  );
  commands.undo(state, apply);
  assert.deepEqual(
    readText(state.doc).formatting?.map((line) => line.align),
    [undefined, "right", undefined],
  );
});

test("drafts accept legacy marks and bounded styles and reject invalid spans", () => {
  const accepts = (style: object) =>
    formattingSchema.safeParse([{ spans: [{ from: 0, to: 1, marks: [], ...style }] }]).success;
  assert.ok(accepts({ marks: ["italic"] }));
  assert.ok(accepts({ size: 8 }));
  assert.ok(accepts({ size: 36 }));
  for (const style of [{}, { font: "unknown" }, { size: 7 }, { size: 37 }, { color: "#fff" }]) {
    assert.equal(accepts(style), false);
  }
});
