import assert from "node:assert/strict";
import { test } from "node:test";
import { TextSelection, type Transaction } from "prosemirror-state";
import { changesSinceImport } from "../src/cv/changes.ts";
import { cvSchema, emptyCV, entry, firstTarget } from "../src/cv/model.ts";
import {
  paperSelection,
  paperState,
  resumePaper,
  sameStructure,
  writePaper,
} from "../src/screens/paper.ts";
import { commands, setStyle } from "../src/screens/richText.ts";

test("one selection formats a role, company and description without changing the dates or other roles", () => {
  const cv = emptyCV();
  const row = entry({
    "Job title": "Kỹ sư",
    Company: "Đường Mây",
    "Start date": "2022",
    Description: "Designed the new workflow.",
  });
  cv.Experience = [row, entry({ Company: "Second" })];
  let state = paperState(cv);
  const first = firstTarget(cv, "Experience");
  const from = paperSelection(state.doc, first).selection?.from;
  const end = paperSelection(state.doc, { ...first, field: "Description" }).selection?.from;
  assert.ok(from && end);
  const apply = (tr: Transaction) => {
    assert.ok(sameStructure(state.doc, tr.doc));
    state = state.apply(tr);
  };
  apply(state.tr.setSelection(TextSelection.create(state.doc, from, end + 8)));
  const before = state.doc;
  setStyle({ font: "roboto", size: 15 })(state, apply);
  apply(state.tr.setDocAttribute("font", "bevietnampro"));
  const result = cvSchema.parse(writePaper(cv, before, state.doc));
  const role = result.Experience[0];
  assert.deepEqual(role?.values, row.values);
  assert.equal(role?.fieldFormatting?.["Job title"]?.[0]?.spans[0]?.font, "roboto");
  assert.equal(role?.fieldFormatting?.Company?.[0]?.spans[0]?.size, 15);
  assert.equal(role?.formatting?.[0]?.spans[0]?.to, 8);
  assert.deepEqual(result.Experience[1], cv.Experience[1]);
  assert.ok(paperState(result).doc.eq(state.doc));
  assert.equal(changesSinceImport(cv, result).length, 4);
});

test("undo in Write keeps the new contact details from Fields", () => {
  const cv = emptyCV();
  const contact = entry({ "Full name": "Nguyễn An", Email: "old@example.com" });
  cv.Contact = [contact];
  const before = paperState(cv);
  const position = paperSelection(before.doc, firstTarget(cv, "Contact")).selection;
  assert.ok(position);
  const edited = before.apply(before.tr.insertText("Lê ", position.from));
  const updated = writePaper(cv, before.doc, edited.doc);
  const changed = updated.Contact[0];
  assert.ok(changed);
  changed.values.Email = "new@example.com";
  let resumed = resumePaper(edited, paperState(updated));
  assert.ok(
    commands.undo(resumed, (tr) => {
      resumed = resumed.apply(tr);
    }),
  );
  const restored = writePaper(updated, edited.doc, resumed.doc);
  assert.equal(restored.Contact[0]?.values["Full name"], "Nguyễn An");
  assert.equal(restored.Contact[0]?.values.Email, "new@example.com");
  assert.ok(resumed.doc.eq(paperState(restored).doc));
});

test("a role title edit in Fields preserves selection and undo for the summary", () => {
  const cv = emptyCV();
  cv.Contact = [entry({ "Full name": "Nguyễn An" })];
  cv.Summary = [entry({ Summary: "Kỹ sư phần mềm" })];
  let state = paperState(cv);
  const start = paperSelection(state.doc, firstTarget(cv, "Summary")).selection?.from;
  assert.ok(start);
  const before = state.doc;
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  apply(state.tr.setSelection(TextSelection.create(state.doc, start, start + 5)));
  commands.italic(state, apply);
  const changed = writePaper(cv, before, state.doc);
  const contact = changed.Contact[0];
  assert.ok(contact);
  contact.values["Role title"] = "Software Developer";
  state = resumePaper(state, paperState(changed));
  assert.equal(state.doc.textBetween(state.selection.from, state.selection.to), "Kỹ sư");
  const after = state.doc;
  assert.ok(commands.undo(state, apply));
  const restored = writePaper(changed, after, state.doc);
  assert.equal(restored.Contact[0]?.values["Role title"], "Software Developer");
  assert.equal(restored.Summary[0]?.formatting, undefined);
  assert.ok(state.doc.eq(paperState(restored).doc));
});

test("adding a location and overwriting a job title in Fields keeps the next useful undo", () => {
  const cv = emptyCV();
  cv.Summary = [entry({ Summary: "Developer" })];
  cv.Experience = [entry({ "Job title": "Engineer", Company: "Acme" })];
  const original = paperState(cv);
  const summary = paperSelection(original.doc, firstTarget(cv, "Summary")).selection;
  assert.ok(summary);
  const edited = original.apply(original.tr.insertText("Web ", summary.from));
  const job = paperSelection(edited.doc, firstTarget(cv, "Experience")).selection;
  assert.ok(job);
  const latest = edited.apply(edited.tr.insertText("Lead ", job.from));
  const changed = writePaper(cv, original.doc, latest.doc);
  const row = changed.Experience[0];
  assert.ok(row);
  row.values.Location = "Hà Nội";
  row.values["Job title"] = "Technical Lead";
  let resumed = resumePaper(latest, paperState(changed));
  const before = resumed.doc;
  assert.ok(before.eq(paperState(changed).doc));
  const apply = (tr: Transaction) => {
    resumed = resumed.apply(tr);
  };
  assert.ok(commands.undo(resumed, apply));
  const restored = writePaper(changed, before, resumed.doc);
  assert.equal(restored.Summary[0]?.values.Summary, "Developer");
  assert.equal(restored.Experience[0]?.values.Location, "Hà Nội");
  assert.equal(restored.Experience[0]?.values["Job title"], "Technical Lead");
  assert.ok(commands.redo(resumed, apply));
  assert.ok(resumed.doc.eq(before));
  row.values.Location = "";
  resumed = resumePaper(resumed, paperState(changed));
  assert.ok(commands.undo(resumed, apply));
  assert.ok(!resumed.doc.textContent.includes("Web Developer"));
});

test("undo and redo in Write keep a role added in Fields and preserve later sections", () => {
  const cv = emptyCV();
  cv.Summary = [entry({ Summary: "Designer" })];
  cv.Experience = [entry({ "Job title": "Designer" })];
  cv.Education = [entry({ School: "Đại học" })];
  const original = paperState(cv);
  const start = paperSelection(original.doc, firstTarget(cv, "Summary")).selection;
  assert.ok(start);
  const edited = original.apply(original.tr.insertText("Product ", start.from));
  const school = paperSelection(edited.doc, firstTarget(cv, "Education")).selection;
  assert.ok(school);
  const latest = edited.apply(edited.tr.insertText("Trường ", school.from));
  const changed = writePaper(cv, original.doc, latest.doc);
  changed.Experience = [...cv.Experience, entry({ "Job title": "Design Lead" })];
  let state = resumePaper(latest, paperState(changed));
  const before = state.doc;
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  assert.ok(commands.undo(state, apply));
  assert.ok(commands.undo(state, apply));
  assert.ok(state.doc.eq(paperState({ ...cv, Experience: changed.Experience }).doc));
  assert.ok(commands.redo(state, apply));
  assert.ok(commands.redo(state, apply));
  assert.ok(state.doc.eq(before));
});

test("converting imported bullets to a numbered list keeps the original text on undo", () => {
  const cv = emptyCV();
  const row = entry({ Summary: "• Nguyễn An\n• Software engineer" });
  cv.Summary = [row];
  let state = paperState(cv);
  const from = paperSelection(state.doc, firstTarget(cv, "Summary")).selection?.from;
  assert.ok(from);
  const before = state.doc;
  const apply = (tr: Transaction) => {
    state = state.apply(tr);
  };
  apply(state.tr.setSelection(TextSelection.create(state.doc, from, from + 20)));
  commands.number(state, apply);
  const summary = writePaper(cv, before, state.doc).Summary[0];
  assert.equal(summary?.values.Summary, "Nguyễn An\nSoftware engineer");
  assert.deepEqual(
    summary?.formatting?.map((line) => line.list),
    ["number", "number"],
  );
  commands.undo(state, apply);
  assert.ok(state.doc.eq(before));
});
