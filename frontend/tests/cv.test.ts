import assert from "node:assert/strict";
import { test } from "node:test";
import { changesSinceImport } from "../src/cv/changes.ts";
import {
  draftSchema,
  emptyCV,
  entry,
  firstTarget,
  issues,
  isPending,
  layoutOf,
  newDraft,
  parseDate,
  rowLabel,
  sourceLineIndex,
  visibleValue,
} from "../src/cv/model.ts";
import { parsePages } from "../src/cv/parse.ts";
import { AnalysisFailure, requestAnalysis } from "../src/pdf/analysis.ts";
import { templateIds } from "../src/cv/templates.ts";

function lines(text: string) {
  return text
    .split("\n")
    .map((text, index) => ({ text, x: 30, y: 30 + index * 15, right: 340, height: 11, page: 1 }));
}

test("separates two jobs and linked projects in a Vietnamese PDF", () => {
  const input = lines(
    [
      "Trần Hà Lan",
      "Điện thoại: (+84) 901 234 567",
      "lan@example.com",
      "Tóm tắt",
      "Kỹ sư phần mềm",
      "Kinh nghiệm làm việc",
      "Engineer | Đường Mây | 2021-04 to 2024-05",
      "Cut steps from 5 to 3.",
      "Designer | Nếp Studio | 2019 to 2021",
      "Designed a new route map.",
      "Học vấn",
      "University of Đà Nẵng | 2018",
      "Kỹ năng",
      "React, Figma",
      "Dự án",
      "Bus map",
      "https://example.com/bus",
      "Shows stops.",
      "Bus routes",
      "https://example.com/routes",
      "Shows routes.",
    ].join("\n"),
  );
  const { cv, pending } = parsePages([input, []]);
  assert.equal(cv.Contact[0]?.values.Phone, "(+84) 901 234 567");
  assert.equal(cv.Contact[0]?.values.Email, "lan@example.com");
  assert.equal(cv.Education[0]?.values["Year or period"], "2018");
  assert.equal(cv.Skills.length, 2);
  assert.deepEqual(
    cv.Experience.map((r) => r.values.Company),
    ["Đường Mây", "Nếp Studio"],
  );
  assert.deepEqual(
    cv.Projects.map((r) => [r.values["Project name"], r.values.Link]),
    [
      ["Bus map", "https://example.com/bus"],
      ["Bus routes", "https://example.com/routes"],
    ],
  );
  assert.equal(pending[0]?.page, 2);
  assert.deepEqual(issues(cv), []);
});

test("opens legacy drafts in Classic and restores the selected template with the edited CV", () => {
  const { template, ...legacy } = newDraft("cv.pdf", new Blob(["x"]), 1, emptyCV());
  assert.equal(template, "classic");
  legacy.cv.Contact = [entry({ "Full name": "Trần Hà Lan" })];
  legacy.position = firstTarget(legacy.cv, "Contact");
  const draft = draftSchema.parse(structuredClone(legacy));
  assert.equal(draft.template, "classic");
  for (const id of templateIds) {
    const restored = draftSchema.parse(structuredClone({ ...draft, template: id }));
    assert.equal(restored.template, id);
    assert.deepEqual(restored.cv, legacy.cv);
    assert.deepEqual(restored.imported, legacy.imported);
  }
  assert.equal(draftSchema.safeParse({ ...draft, template: "unknown" }).success, false);
});

test("preserves invalid partial dates and rechecks them after leaving a current role", () => {
  const cv = emptyCV();
  const role = entry({ "Job title": "Designer", "Start date": "Apr 2021", "End date": "2024-" });
  cv.Experience.push(role);
  const draft = newDraft("example.pdf", new Blob(["x"]), 1, cv);
  const restored = draftSchema.parse(structuredClone(draft));
  assert.equal(restored.cv.Experience[0]?.values["End date"], "2024-");
  assert.equal(issues(restored.cv)[0]?.field, "End date");
  role.current = true;
  assert.equal(visibleValue(role, "End date"), "Present");
  assert.deepEqual(issues(cv), []);
  role.current = false;
  assert.equal(issues(cv)[0]?.kind, "date");
  role.values["End date"] = "03/2021";
  assert.equal(issues(cv)[0]?.message, "End date must be April 2021 or later.");
  role.values["End date"] = "2021";
  assert.deepEqual(issues(cv), []);
  assert.equal(parseDate("13/2024"), null);
  assert.deepEqual(parseDate("2024-05"), parseDate("May 2024"));
});

test("keeps review evidence and edits attached to the correct role after reordering", () => {
  const cv = emptyCV();
  const first = entry({ Company: "Studio" });
  const second = entry({ Company: "Studio" });
  second.source = { page: 1, text: "2021 to 2024", match: "to 2024" };
  cv.Experience = [first, second];
  const imported = structuredClone(cv);
  assert.equal(issues(cv)[0]?.id, second.id);
  second.values["End date"] = "2024";
  cv.Experience.reverse();
  const changes = changesSinceImport(imported, cv);
  assert.equal(changes.length, 2);
  assert.equal(changes.find((c) => c.field === "End date")?.id, second.id);
  const item = {
    id: "source",
    text: "2024",
    page: 1,
    decision: { section: "Experience", id: second.id, field: "End date" },
  } as const;
  assert.equal(isPending(item, cv), false);
  cv.Experience.shift();
  assert.equal(isPending(item, cv), true);
  cv.Experience.unshift(second);
  assert.equal(isPending(item, cv), false);
});

test("keeps unplaced lines, blocks invalid email and ignores blank rows", () => {
  const { cv, pending } = parsePages([lines("Lan Tran\nlan@example,com.vn\nAwards\nCity prize")]);
  assert.ok(pending.some((item) => item.text === "City prize"));
  assert.equal(issues(cv)[0]?.kind, "email");
  const blank = emptyCV();
  blank.Skills.push(entry({ Skill: "  " }));
  assert.equal(issues(blank)[0]?.kind, "empty");
  assert.deepEqual(changesSinceImport(emptyCV(), blank), []);
});

test("rejects draft values and positions outside the section's editable fields", () => {
  const cv = emptyCV();
  const role = entry({ Company: "Studio" });
  cv.Experience.push(role);
  const draft = newDraft("cv.pdf", new Blob(["x"]), 1, cv);
  const corrupt = structuredClone(cv);
  corrupt.Contact = [{ id: draft.position.id, values: { Name: "Lan" } }];
  assert.equal(draftSchema.safeParse({ ...draft, cv: corrupt }).success, false);
  assert.equal(draftSchema.safeParse({ ...draft, imported: corrupt }).success, false);
  for (const position of [
    { ...draft.position, id: "missing" },
    { ...draft.position, id: role.id },
    { ...draft.position, field: "Company" },
    { ...draft.position, id: "" },
    { ...firstTarget(cv, "Experience"), id: "" },
    { ...firstTarget(cv, "Projects"), id: role.id },
    { ...firstTarget(cv, "Projects"), field: "Description" },
  ]) {
    assert.equal(draftSchema.safeParse({ ...draft, position }).success, false);
  }
});

test("restores an empty section and reopens a source assigned to a deleted manual row", () => {
  const draft = newDraft("cv.pdf", new Blob(["x"]), 1, emptyCV());
  draft.cv.Projects.push(entry({ "Project name": "Bus map" }));
  const decision = firstTarget(draft.cv, "Projects");
  draft.pending.push({ id: "source", page: 1, text: "Bus map", decision });
  draft.cv.Projects = [];
  draft.position = firstTarget(draft.cv, "Projects");
  const restored = draftSchema.parse(structuredClone(draft));
  assert.deepEqual(restored.position, { section: "Projects", id: "", field: "Project name" });
  const source = restored.pending[0];
  assert.ok(source);
  assert.deepEqual(source.decision, decision);
  assert.equal(isPending(source, restored.cv), true);
});

test("distinguishes roles at one company by title, date and a stable number after reordering", () => {
  const cv = emptyCV();
  const values = { Company: "Studio", "Job title": "Designer", "Start date": "2021" };
  const second = entry(values);
  cv.Experience = [
    entry(values),
    second,
    entry({ ...values, "Start date": "2023" }),
    entry({ Company: "Studio", "Job title": "Engineer" }),
    entry({ Company: "Studio", "Start date": "2020" }),
  ];
  const imported = structuredClone(cv);
  const names = cv.Experience.map((_, i) => rowLabel(cv.Experience, "Experience", i));
  assert.equal(new Set(names).size, 5);
  assert.match(names[0] ?? "", /Designer.*2021/);
  assert.match(names[2] ?? "", /Designer.*2023/);
  assert.match(names[3] ?? "", /Engineer/);
  assert.match(names[4] ?? "", /2020/);
  cv.Experience.reverse();
  second.values = { ...values, Description: "Made a map." };
  const changes = changesSinceImport(imported, cv);
  assert.equal(changes[0]?.before, names.join(" → "));
  assert.equal(changes[0]?.after, names.toReversed().join(" → "));
  assert.equal(changes[1]?.label, `Description · ${names[1]}`);
  assert.equal(changes[1]?.id, second.id);
});

test("identifies imported jobs without companies when their order changes", () => {
  const { cv } = parsePages([
    lines("Lan Tran\nExperience\nEngineer | 2021 to 2023\nDesigner | 2019 to 2021"),
  ]);
  const edited = structuredClone(cv);
  edited.Experience.reverse();
  const [order] = changesSinceImport(cv, edited);
  assert.match(order?.before ?? "", /Engineer.*2021.*2023 → Designer.*2019.*2021/);
  assert.match(order?.after ?? "", /Designer.*2019.*2021 → Engineer.*2021.*2023/);
});

test("uses stable labels for roles with identical titles and dates but no company", () => {
  const cv = emptyCV();
  const values = { "Job title": "Designer", "Start date": "2021" };
  cv.Experience = [entry(values), entry(values), entry({ Description: "Built a map." })];
  const names = cv.Experience.map((_, i) => rowLabel(cv.Experience, "Experience", i));
  assert.equal(new Set(names).size, 3);
  const edited = structuredClone(cv);
  edited.Experience.reverse();
  const [order] = changesSinceImport(cv, edited);
  assert.equal(order?.before, names.join(" → "));
  assert.equal(order?.after, names.toReversed().join(" → "));
});

test("keeps move buttons distinct for an empty card and a description-only job", () => {
  const rows = [entry(), entry({ Description: "Built products." }), entry({ Company: "Studio" })];
  const labels = rows.map((_, i) => rowLabel(rows, "Experience", i));
  assert.equal(new Set(labels).size, rows.length);
  assert.equal(rowLabel(rows.slice(1), "Experience", 0), labels[1]);
});

test("shows each version's names when renaming and reordering jobs together", () => {
  const cv = emptyCV();
  const alpha = entry({ Company: "Alpha" });
  const beta = entry({ Company: "Beta" });
  cv.Experience = [alpha, beta];
  const imported = structuredClone(cv);
  alpha.values.Company = "Gamma";
  cv.Experience.reverse();
  const [order, rename] = changesSinceImport(imported, cv);
  assert.equal(order?.before, "Alpha → Beta");
  assert.equal(order?.after, "Beta → Gamma");
  assert.equal(order?.id, beta.id);
  assert.equal(rename?.id, alpha.id);
});

test("disambiguates shared jobs using all rows in each version of the order", () => {
  const cv = emptyCV();
  const alpha = entry({ Company: "Alpha", "Job title": "Engineer" });
  const beta = entry({ Company: "Beta", "Job title": "Designer" });
  cv.Experience = [entry({ Company: "Alpha" }), alpha, beta];
  const imported = structuredClone(cv);
  cv.Experience = [alpha, beta, entry({ Company: "Beta" })];
  assert.ok(!changesSinceImport(imported, cv).some((change) => change.label === "Experience order"));
  cv.Experience.reverse();
  const [order] = changesSinceImport(imported, cv);
  assert.equal(order?.before, "Alpha · Engineer → Beta");
  assert.equal(order?.after, "Beta · Designer → Alpha");
});

test("keeps original IDs and distinguishes deleted roles from editable cleared roles", () => {
  const cv = emptyCV();
  const deleted = entry({ Company: "Studio", "Job title": "Designer" });
  const cleared = entry({ Company: "Studio", "Job title": "Engineer" });
  cv.Experience = [deleted, cleared];
  const imported = structuredClone(cv);
  cv.Experience = [cleared];
  cleared.values = {};
  const changes = changesSinceImport(imported, cv);
  assert.equal(changes.length, 2);
  assert.equal(changes.find((c) => c.id === deleted.id)?.removed, true);
  const editable = changes.find((c) => c.id === cleared.id);
  assert.ok(editable);
  assert.ok(!editable.removed);
  assert.match(editable.label, /Studio.*Engineer/);
  assert.equal(editable.after, "");
});

test("anchors highlights to the original line, avoiding guesses for old drafts", () => {
  const page = lines("Developer | Acme | Apr 2021\nDeveloper | Beta | Apr 2021");
  const source = { page: 1, text: "Apr 2021", match: "Apr 2021" };
  const cv = emptyCV();
  cv.Experience = [{ ...entry({ Company: "Beta" }), source: { ...source, lineIndex: 1 } }];
  const draft = newDraft("roles.pdf", new Blob(["example"]), 1, cv);
  const restored = draft.cv.Experience[0]?.source;
  assert.ok(restored);
  assert.equal(sourceLineIndex(page, restored), 1);
  assert.equal(sourceLineIndex(page, source), -1);
  assert.equal(sourceLineIndex(page.slice(1), source), 0);
  assert.equal(sourceLineIndex(page, { ...source, lineIndex: 4 }), -1);
});

test("server import checks an absent end date even when it cannot highlight a source", async (t) => {
  const page = lines("Apr 2021\nApr 2021\nEngineer | May 2024\nLead | 2022\nLead 2022\nIntern | 2017");
  const cv = emptyCV();
  cv.Experience = [
    { ...entry({ "Start date": "Jan 2018" }), importedDate: true },
    { ...entry({ "Start date": "Apr 2021" }), source: { page: 1, text: "Apr 2021", match: "Apr 2021" } },
    {
      ...entry({ "Job title": "Engineer", "Start date": "May 2024" }),
      source: { page: 1, text: "Engineer May 2024", match: "May 2024" },
    },
    { ...entry({ "Start date": "2022" }), source: { page: 1, text: "Lead 2022", match: "2022" } },
  ];
  cv.Experience.push({
    ...entry({ "Start date": "2017", "End date": "2018" }),
    source: { page: 1, text: "Intern | 2017", match: "2017" },
  });
  const response = { id: crypto.randomUUID(), pages: 1, cv, pending: [] };
  t.mock.method(globalThis, "fetch", async () => Response.json(response, { status: 201 }));
  const draft = await requestAnalysis(
    new File(["%PDF-1.7"], "test.pdf"),
    [page],
    new AbortController().signal,
  );
  assert.equal(draft.id, response.id);
  const [absent, repeated, unique, ambiguous] = draft.cv.Experience;
  assert.ok(absent && repeated?.source && unique?.source && ambiguous?.source);
  draft.cv.Experience.push(entry({ "Start date": "Sep 2025" }));
  assert.equal(issues(draft.cv).filter((issue) => issue.kind === "check").length, 4);
  absent.acceptedBlank = true;
  assert.equal(
    issues(draft.cv).some((issue) => issue.id === absent.id),
    false,
  );
  assert.equal(sourceLineIndex(page, repeated.source), -1);
  assert.equal(sourceLineIndex(page, unique.source), 2);
  assert.equal(sourceLineIndex(page, ambiguous.source), -1);
  assert.equal(draft.cv.Experience[4]?.source?.lineIndex, 5);
});

test("date evidence keeps only the matching column and ignores ambiguous matches", async (t) => {
  const page = lines("QA | Coast | 2025 | Apply to hr@example.org\n2024 | 2024");
  const cv = emptyCV();
  cv.Experience = ["QA | Coast | 2025", "2024"].map((text) => ({
    ...entry({ "Job title": "QA", "Start date": text.slice(-4) }),
    source: { page: 1, text, match: text.slice(-4) },
  }));
  const response = { id: crypto.randomUUID(), pages: 1, cv, pending: [] };
  t.mock.method(globalThis, "fetch", async () => Response.json(response));
  const draft = await requestAnalysis(
    new File(["%PDF"], "mixed.pdf"),
    [page],
    new AbortController().signal,
  );
  assert.deepEqual(draft.cv.Experience[0]?.source, {
    page: 1,
    text: "QA | Coast | 2025",
    match: "2025",
    lineIndex: 0,
  });
  assert.equal(draft.cv.Experience[1]?.source?.lineIndex, null);
});

test("a failed, incomplete or cancelled analysis cannot replace a browser draft", async (t) => {
  const file = new File(["%PDF-1.7"], "test.pdf");
  const controller = new AbortController();
  const post = () => requestAnalysis(file, [lines("Lan")], controller.signal);
  const responses = [
    Response.json({ error: "database_unavailable" }, { status: 503 }),
    Response.json({ pages: 1, cv: {} }, { status: 201 }),
    Response.json({ id: crypto.randomUUID(), pages: 2, cv: emptyCV(), pending: [] }, { status: 201 }),
  ];
  t.mock.method(globalThis, "fetch", async () => {
    const response = responses.shift();
    if (response) return response;
    controller.abort();
    return Response.json({ id: crypto.randomUUID(), pages: 1, cv: emptyCV(), pending: [] });
  });
  await assert.rejects(post(), { code: "database_unavailable", retryable: true });
  await assert.rejects(post(), { code: "invalid_analysis", retryable: false });
  await assert.rejects(post(), { code: "invalid_analysis", retryable: false });
  await assert.rejects(post(), { name: "AbortError" });
});

test("non-CV responses ask for another file and never offer a retry", async (t) => {
  const responses = [
    new Response('{"type":"error","error":"job_description"}\n', {
      headers: { "Content-Type": "application/x-ndjson" },
    }),
    Response.json({ error: "not_cv" }, { status: 422 }),
  ];
  t.mock.method(globalThis, "fetch", async () => responses.shift());
  for (const expected of [/job posting/i, /identify a CV/i]) {
    await assert.rejects(
      requestAnalysis(new File(["%PDF"], "file.pdf"), [lines("HR")], new AbortController().signal),
      (e) => e instanceof AnalysisFailure && !e.retryable && expected.test(e.message),
    );
  }
});

test("Review uses the server decision even when PDF.js text differs from the extraction", async (t) => {
  const cv = emptyCV();
  cv.Experience.push(entry({ "Job title": "Recruitment specialist" }));
  const pending = ["Job Description", "Job requirements"].map((text) => ({
    id: crypto.randomUUID(),
    text,
    page: 1,
  }));
  const result = { id: crypto.randomUUID(), pages: 1, cv, pending };
  t.mock.method(globalThis, "fetch", async () => Response.json(result, { status: 201 }));
  const draft = await requestAnalysis(
    new File(["%PDF"], "resume.pdf"),
    [lines("Alice\nRecruitment | specialist\nJob Description\nJob requirements")],
    new AbortController().signal,
  );
  assert.equal(draft.step, "Review");
  assert.deepEqual(draft.cv, cv);
  assert.deepEqual(draft.pending, pending);
});

test("a headline and education details remain editable and linked after restoring a draft", async (t) => {
  const cv = emptyCV();
  cv.Contact = [entry({ "Full name": "Alex Tran", "Role title": "Software Engineer (AI Training)" })];
  cv.Education = [
    entry({
      School: "Saigon University",
      Degree: "Information Technology",
      "Year or period": "Mar 2027",
      Description: "GPA 7.64/10 · Coursework completed",
    }),
  ];
  const result = { id: crypto.randomUUID(), pages: 1, cv, pending: [] };
  t.mock.method(globalThis, "fetch", async () => Response.json(result));
  const draft = await requestAnalysis(
    new File(["%PDF"], "resume.pdf"),
    [lines("Alex Tran\nSoftware Engineer (AI Training)\nSaigon University")],
    new AbortController().signal,
  );
  const headline = { ...firstTarget(draft.cv, "Contact"), field: "Role title" };
  const details = { ...firstTarget(draft.cv, "Education"), field: "Description" };
  draft.position = headline;
  draft.pending = [{ id: "gpa", page: 1, text: "GPA 7.64/10", decision: details }];
  const restored = draftSchema.parse(structuredClone(draft));
  assert.equal(restored.cv.Contact[0]?.values["Role title"], "Software Engineer (AI Training)");
  assert.equal(restored.position.field, "Role title");
  const school = restored.cv.Education[0];
  const source = restored.pending[0];
  assert.ok(school && source);
  assert.equal(school.values.Description, "GPA 7.64/10 · Coursework completed");
  assert.equal(isPending(source, restored.cv), false);
  school.values.Description = "";
  assert.equal(isPending(source, restored.cv), true);
  assert.equal(changesSinceImport(restored.imported, restored.cv)[0]?.field, "Description");
});

test("Review accepts an analysis with data only in detected custom sections", async (t) => {
  const cv = emptyCV();
  cv.layout = [
    { id: "custom:1", title: "Diễn thuyết", hidden: false, rows: [entry({ Title: "Tech Day" })] },
    { id: "custom:2", title: "Awards", hidden: false, rows: [entry({ Description: "First prize" })] },
    ...layoutOf(cv)
      .slice(1)
      .map((item) => ({ ...item, hidden: true })),
  ];
  const result = { id: crypto.randomUUID(), pages: 1, cv, pending: [] };
  t.mock.method(globalThis, "fetch", async () => Response.json(result));
  const draft = await requestAnalysis(
    new File(["%PDF"], "talks.pdf"),
    [lines("Diễn thuyết\nTech Day\nAwards\nFirst prize")],
    new AbortController().signal,
  );
  assert.equal(draft.step, "Review");
  assert.deepEqual(draft.cv.layout, cv.layout);
  assert.deepEqual(issues(draft.cv), []);
});

test("invalid page references, duplicate or decided items and empty results cannot replace a draft", async (t) => {
  const cv = emptyCV();
  cv.Skills = [entry({ Skill: "JavaScript" })];
  const hidden = layoutOf(cv)
    .slice(1)
    .map((item) => ({ ...item, hidden: true }));
  const item = { id: crypto.randomUUID(), page: 1, text: "Awards" };
  const result = { id: crypto.randomUUID(), pages: 1, cv, pending: [] };
  const responses = [
    { ...result, pending: [item, item] },
    { ...result, pending: [{ ...item, decision: "skip" }] },
    { ...result, pending: [{ ...item, page: 2 }] },
    { ...result, cv: emptyCV() },
    { ...result, cv: { ...cv, layout: hidden } },
  ];
  const file = new File(["%PDF"], "file.pdf");
  const signal = new AbortController().signal;
  t.mock.method(globalThis, "fetch", async () => Response.json(responses.shift(), { status: 201 }));
  while (responses.length) {
    await assert.rejects(requestAnalysis(file, [lines("JavaScript")], signal), {
      code: "invalid_analysis",
      retryable: false,
    });
  }
});

test("streamed stages and Vietnamese text survive split UTF-8 characters and batched events", async (t) => {
  const cv = emptyCV();
  cv.Contact = [entry({ "Full name": "Trần Hà Lan" })];
  cv.Skills = [entry({ Skill: "Figma" })];
  const data = { id: crypto.randomUUID(), pages: 1, cv, pending: [] };
  const wire = [
    { type: "stage", stage: "extract" },
    { type: "stage", stage: "connect" },
    { type: "stage", stage: "analyze" },
    { type: "stage", stage: "save" },
    { type: "result", data },
  ]
    .map((event) => JSON.stringify(event))
    .join("\n");
  const bytes = new TextEncoder().encode(`${wire}\n`);
  const split = bytes.findIndex((byte) => byte > 127) + 1;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.slice(0, 10));
      controller.enqueue(bytes.slice(10, split));
      controller.enqueue(bytes.slice(split));
      controller.close();
    },
  });
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8" } }),
  );
  const stages: string[] = [];
  const draft = await requestAnalysis(
    new File(["%PDF"], "draft.pdf"),
    [lines("Trần Hà Lan\nFigma")],
    new AbortController().signal,
    (stage) => stages.push(stage),
  );
  assert.deepEqual(stages, ["extract", "connect", "analyze", "save"]);
  assert.deepEqual(draft.cv.Contact, cv.Contact);
});

test("a truncated stream or an in-stream error offers retry instead of opening Review", async (t) => {
  const report = '{"type":"stage","stage":"analyze"}\n';
  const events = [report, `${report}{"type":"error","error":"timeout"}\n`];
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(events.shift(), { headers: { "Content-Type": "application/x-ndjson" } }),
  );
  const request = () =>
    requestAnalysis(new File(["%PDF"], "draft.pdf"), [lines("Lan")], new AbortController().signal);
  await assert.rejects(request(), (e) => e instanceof AnalysisFailure && e.retryable);
  await assert.rejects(request(), /Analysis took too long/);
});

test("rejects malformed email domains and accepts a tagged address", () => {
  const cv = emptyCV();
  for (const Email of ["x@foo..com", "x@foo.com.", "a@-abc.com", "user@abc-.org", "name@example"]) {
    cv.Contact = [entry({ Email })];
    assert.equal(issues(cv)[0]?.kind, "email", Email);
  }
  cv.Contact = [entry({ Email: " lan+work@example.com.vn " })];
  assert.deepEqual(issues(cv), []);
});

test("keeps changed line breaks visible when shortening a description", () => {
  const cv = emptyCV();
  cv.Experience = [entry({ Description: "First sentence.\nSecond sentence." })];
  const edited = structuredClone(cv);
  const role = edited.Experience[0];
  assert.ok(role);
  role.values.Description = "First sentence. Second sentence.";
  const diff = changesSinceImport(cv, edited)[0];
  assert.equal(diff?.before, "First sentence.\nSecond sentence.");
  assert.equal(diff?.after, "First sentence. Second sentence.");
  role.values.Description = "First sentence.\nUpdated.";
  assert.equal(changesSinceImport(cv, edited)[0]?.before, "Second sentence.");
  assert.equal(changesSinceImport(cv, edited)[0]?.after, "Updated.");
});
