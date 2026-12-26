import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyLayout,
  draftSchema,
  emptyCV,
  entry,
  firstTarget,
  isPending,
  issues,
  layoutOf,
  newDraft,
  rowsOf,
  withRows,
  type LayoutItem,
} from "../src/cv/model.ts";

test("custom sections keep IDs, focus and links across a serialized draft and layout changes", () => {
  const old = newDraft("legacy.pdf", new Blob(), 1, emptyCV());
  const block: LayoutItem = { id: "custom:award", title: "Giải thưởng", hidden: false, rows: [entry()] };
  const sections = layoutOf(old.cv).slice(1);
  const created = applyLayout(old, [block, ...sections], block.id);
  const first = block.rows[0];
  assert.ok(first);
  const edited = withRows(created.cv, block.id, [{ ...first, values: { Title: "First prize" } }]);
  const decision = created.position;
  const source = { id: "line", page: 1, text: "First prize", decision };
  const current = draftSchema.parse({
    ...old,
    ...created,
    cv: JSON.parse(JSON.stringify(edited)),
    pending: [source],
  });
  assert.equal(current.position.field, "Title");
  assert.equal(rowsOf(current.cv, block.id)[0]?.values.Title, "First prize");
  assert.deepEqual(issues(current.cv), []);
  assert.equal(isPending(source, current.cv), false);
  assert.equal(block.rows[0]?.values.Title, undefined);
  const hidden = applyLayout(
    current,
    layoutOf(current.cv)
      .slice(1)
      .map((item) => ({ ...item, hidden: item.id === block.id })),
  );
  assert.equal(hidden.position.section, "Contact");
  assert.equal(isPending(source, hidden.cv), true);
  assert.equal(issues(hidden.cv)[0]?.kind, "empty");
  const removed = applyLayout(current, sections);
  assert.equal(isPending(source, removed.cv), true);
  assert.ok(draftSchema.safeParse({ ...current, ...removed }).success);
  assert.ok(!draftSchema.safeParse({ ...current, cv: removed.cv }).success);
});

test("hidden experience is preserved and only blocks export again once shown", () => {
  const cv = emptyCV();
  cv.Contact = [entry({ "Full name": "Vũ Nam" })];
  cv.Experience = [entry({ "Start date": "2024", "End date": "2022" })];
  const draft = newDraft("test.pdf", new Blob(), 1, cv);
  draft.position = firstTarget(cv, "Experience");
  const blocks = layoutOf(cv).slice(1);
  const result = applyLayout(
    draft,
    blocks.map((item) => ({ ...item, hidden: item.id === "Experience" })),
  );
  assert.deepEqual(issues(result.cv), []);
  assert.equal(result.position.section, "Contact");
  assert.equal(result.cv.Experience[0]?.values["Start date"], "2024");
  assert.equal(issues(applyLayout({ ...draft, ...result }, blocks).cv)[0]?.kind, "date");
});

test("hiding the last detail from Export returns to Edit even with unplaced text", () => {
  const cv = emptyCV();
  cv.Summary = [entry({ Summary: "Designer" })];
  const source = { id: "pending", page: 1, text: "Awards" };
  const draft = newDraft("summary.pdf", new Blob(), 1, cv, [source]);
  draft.step = "Export";
  const layout = layoutOf(cv)
    .slice(1)
    .map((item) => ({ ...item, hidden: item.id === "Summary" }));
  const next = applyLayout(draft, layout);
  assert.equal(next.step, "Edit");
  assert.deepEqual(next.position, firstTarget(cv, "Contact"));
  assert.equal(issues(next.cv)[0]?.kind, "empty");
  assert.ok(isPending(source, next.cv));
  assert.equal(next.cv.Summary[0]?.values.Summary, "Designer");
});

test("showing an invalid role from Export opens its end date instead of preparing a PDF", () => {
  const cv = emptyCV();
  cv.Contact = [entry({ "Full name": "Lan" })];
  const role = entry({ Company: "Acme", "Start date": "2024", "End date": "2022" });
  cv.Experience = [role];
  const layout = layoutOf(cv).slice(1);
  cv.layout = layout.map((item) => ({ ...item, hidden: item.id === "Experience" }));
  const draft = newDraft("roles.pdf", new Blob(), 1, cv, [{ id: "line", page: 1, text: "Awards" }]);
  draft.step = "Export";
  assert.equal(applyLayout(draft, cv.layout).step, "Export");
  const next = applyLayout(draft, layout);
  assert.equal(next.step, "Edit");
  assert.deepEqual(next.position, { section: "Experience", id: role.id, field: "End date" });
  assert.ok(draftSchema.safeParse({ ...draft, ...next }).success);
});

test("invalid custom sections cannot displace built-in data or reuse IDs", () => {
  const draft = newDraft("layout.pdf", new Blob(), 1, emptyCV());
  const defaults = layoutOf(draft.cv).slice(1);
  const custom = { id: "custom:one", title: "Projects 2", hidden: false, rows: [entry()] };
  for (const layout of [
    defaults.slice(1),
    [...defaults, custom, custom],
    [...defaults, { ...custom, title: "  " }],
    [...defaults, { ...custom, title: "projects" }],
    [...defaults, { ...custom, rows: draft.cv.Contact }],
    [...defaults, { ...custom, rows: [entry({ Company: "Unknown" })] }],
    [...defaults, { ...custom, id: "__proto__" }],
  ]) {
    assert.ok(!draftSchema.safeParse({ ...draft, cv: { ...draft.cv, layout } }).success);
  }
});
