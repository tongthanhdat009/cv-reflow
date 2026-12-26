import assert from "node:assert/strict";
import { test } from "node:test";
import { changesSinceImport } from "../src/cv/changes.ts";
import { type CV, draftSchema, emptyCV, entry, layoutOf, newDraft, type Row } from "../src/cv/model.ts";

function withAwards(cv: CV, rows: Row[]) {
  const awards = { id: "custom:awards" as const, title: "Awards", hidden: false, rows };
  return { ...cv, layout: [awards, ...layoutOf(cv).slice(1)] };
}

test("a renamed group produces one change targeting the editable group header", () => {
  const imported = emptyCV();
  imported.Skills = ["Rust", "Go"].map((Skill) => entry({ Skill, Group: "Languages" }));
  const cv = structuredClone(imported);
  for (const skill of cv.Skills) skill.values.Group = "Programming";
  const changes = changesSinceImport(imported, cv);
  assert.equal(changes.length, 1);
  assert.equal(changes[0]?.field, "Group");
  assert.equal(changes[0]?.id, cv.Skills[0]?.id);
  assert.equal(changes[0]?.before, "Languages");
  assert.equal(changes[0]?.after, "Programming");
});

test("moving a skill and renaming its former group links each change to the correct input", () => {
  const imported = emptyCV();
  const api = entry({ Skill: "REST", Group: "Backend & APIs" });
  const events = entry({ Skill: "SSE", Group: "Backend & APIs" });
  const database = entry({ Skill: "PostgreSQL", Group: "Databases" });
  imported.Skills = [api, events, database];
  const cv = structuredClone(imported);
  cv.Skills = [
    { ...api, values: { ...api.values, Group: "Practical skills" } },
    database,
    { ...events, values: { ...events.values, Group: "Databases" } },
  ];
  const changes = changesSinceImport(imported, cv);
  assert.equal(changes.length, 3);
  const [rename, move, order] = changes;
  assert.equal(rename?.field, "Group");
  assert.equal(rename?.id, api.id);
  assert.equal(rename?.before, "Backend & APIs");
  assert.equal(rename?.after, "Practical skills");
  assert.equal(move?.id, events.id);
  assert.equal(move?.field, "Skill");
  assert.match(move?.label ?? "", /SSE/);
  assert.equal(move?.before, "Backend & APIs");
  assert.equal(move?.after, "Databases");
  assert.equal(order?.label, "Skills order");
  assert.equal(order?.before, "2. SSE → 3. PostgreSQL");
  assert.equal(order?.after, "2. PostgreSQL → 3. SSE");
  assert.equal(order?.id, database.id);
  assert.equal(order?.field, "Skill");
});

test("separate skill swaps preserve position numbers and skip unchanged skills", () => {
  const imported = emptyCV();
  const go = entry({ Skill: "Go" });
  const rust = entry({ Skill: "Rust" });
  const sql = entry({ Skill: "SQL" });
  const react = entry({ Skill: "React" });
  const vue = entry({ Skill: "Vue" });
  imported.Skills = [go, rust, sql, react, vue];
  const cv = { ...imported, Skills: [rust, go, sql, vue, react] };
  const changes = changesSinceImport(imported, cv);
  assert.equal(changes.length, 1);
  assert.equal(changes[0]?.before, "1. Go → 2. Rust → 4. React → 5. Vue");
  assert.equal(changes[0]?.after, "1. Rust → 2. Go → 4. Vue → 5. React");
});

test("compares saved layouts with legacy imports and keeps each version's headings in order", () => {
  const imported = emptyCV();
  imported.Experience.push(entry({ Company: "Studio" }));
  const cv = { ...imported, layout: layoutOf(imported).slice(1) };
  assert.deepEqual(changesSinceImport(imported, cv), []);
  const work = cv.layout.find((item) => item.id === "Experience");
  assert.ok(work);
  work.title = "Work history";
  work.hidden = true;
  cv.layout = [work, ...cv.layout.filter((item) => item !== work)];
  const changes = changesSinceImport(imported, cv);
  assert.deepEqual(
    changes.map(({ before, after }) => [before, after]),
    [
      [
        "Summary → Experience → Education → Skills → Projects",
        "Work history → Summary → Education → Skills → Projects",
      ],
      ["Experience", "Work history"],
      ["Visible", "Hidden"],
    ],
  );
  assert.equal(new Set(changes.map((change) => change.key)).size, changes.length);
  const draft = newDraft("cv.pdf", new Blob(), 1, imported);
  for (const position of changes) {
    assert.equal(position.manage, true);
    assert.ok(draftSchema.safeParse({ ...draft, cv, position }).success);
  }
  const hidden = structuredClone(cv);
  work.hidden = false;
  const [unhide] = changesSinceImport(hidden, cv);
  assert.equal(unhide?.label, "Work history visibility");
  assert.equal(unhide?.before, "Hidden");
  assert.equal(unhide?.after, "Visible");
});

test("adding a custom section lists its content once and links to the new entry", () => {
  const imported = emptyCV();
  const prize = entry({
    Title: "City prize",
    Subtitle: "Design",
    "Year or period": "2024",
    Link: "https://example.com",
    Description: "Won first place.",
  });
  const cv = withAwards(imported, [entry(), prize]);
  const changes = changesSinceImport(imported, cv);
  assert.equal(changes.length, 1);
  const [added] = changes;
  assert.ok(added);
  assert.equal(added.label, "Awards");
  assert.equal(added.before, "");
  assert.equal(added.after, "City prize · Design · 2024 · https://example.com · Won first place.");
  assert.equal(added.section, "custom:awards");
  assert.equal(added.id, prize.id);
  assert.equal(added.field, "Title");
  assert.ok(!added.manage && !added.removed);
  const removed = changesSinceImport(cv, imported);
  assert.equal(removed.length, 1);
  assert.equal(removed[0]?.before, `Awards\n${added.after}`);
  assert.equal(removed[0]?.after, "");
  assert.equal(removed[0]?.manage, true);
  assert.equal(removed[0]?.section, "Contact");
});

test("adding an empty section has a manager target until it has content", () => {
  const imported = emptyCV();
  const cv = withAwards(imported, [entry()]);
  const changes = changesSinceImport(imported, cv);
  assert.equal(changes.length, 1);
  assert.equal(changes[0]?.after, "Awards");
  assert.equal(changes[0]?.manage, true);
});

test("a renamed summary keeps one editable change when the stored row ID differs", () => {
  const imported = emptyCV();
  imported.Summary = [entry({ Summary: "Designer" })];
  const summary = entry({ Summary: "Product designer" });
  const layout = layoutOf(imported).slice(1);
  const profile = layout.find((item) => item.id === "Summary");
  assert.ok(profile);
  profile.title = "Profile";
  const cv = { ...imported, layout, Summary: [summary] };
  const changes = changesSinceImport(imported, cv);
  assert.equal(changes.length, 2);
  const edit = changes.find((change) => !change.manage);
  assert.equal(edit?.label, "Profile");
  assert.equal(edit?.id, summary.id);
  assert.equal(edit?.field, "Summary");
  assert.equal(edit?.before, "Designer");
  assert.equal(edit?.after, "Product designer");
});

test("custom edits use the current heading and stable entry IDs across moves and renames", () => {
  const prize = entry({ Title: "City prize", Subtitle: "Design" });
  const medal = entry({ Title: "Gold medal" });
  const base = emptyCV();
  const imported = withAwards(base, [medal, prize]);
  const cv = withAwards(base, [{ ...prize, values: { ...prize.values, Subtitle: "UX" } }, medal]);
  const awards = cv.layout[0];
  assert.ok(awards);
  awards.title = "Honors";
  const changes = changesSinceImport(imported, cv);
  assert.equal(changes.length, 3);
  const [, order, edit] = changes;
  assert.equal(order?.label, "Honors order");
  assert.equal(order?.before, "Gold medal → City prize");
  assert.equal(order?.after, "City prize → Gold medal");
  assert.equal(order?.id, prize.id);
  assert.equal(edit?.field, "Subtitle");
  assert.equal(edit?.before, "Design");
  assert.equal(edit?.after, "UX");
  assert.equal(edit?.id, prize.id);
  assert.match(edit?.label ?? "", /Honors/);
  assert.match(edit?.label ?? "", /City prize/);
  awards.title = "Distinctions";
  assert.deepEqual(
    changesSinceImport(imported, cv).map((change) => change.key),
    changes.map((change) => change.key),
  );
});
