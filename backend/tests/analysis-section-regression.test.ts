import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAnalysis } from "../src/modules/analysis/format.ts";

const contact = {
  name: "Example",
  roleTitle: "Design Intern",
  roleLines: [2],
  email: "cv@example.org",
  phone: "",
  location: "Berlin, Germany",
  website: "",
  additionalDetails: "",
};
const opening = ["I design accessible interfaces", "and write user guides."];
const summary = opening.join(" ");
const skills = { kind: "Skills", title: "Skills", entries: [] };
const entry = { title: "", subtitle: "", period: "", link: "", description: "" };
const model = {
  documentType: "cv",
  contact,
  summary,
  experience: [],
  education: [],
  projects: [],
  skills: [{ group: "", items: ["Figma"] }],
  sections: [skills],
  unplaced: [],
};

test("a header paragraph precedes skills even if the model appends it or uses the role as its title", () => {
  const lines = [contact.name, contact.roleTitle, contact.email, ...opening, "Skills", "Figma"];
  for (const title of ["SUMMARY", "DESIGN INTERN", opening[0]]) {
    const sections = [skills, { kind: "Summary", title, entries: [] }];
    const { cv, pending } = parseAnalysis(
      JSON.stringify({ ...model, sections, unplaced: [4, 5] }),
      [lines],
    );
    assert.deepEqual(cv.layout.filter((item) => !item.hidden).map((item) => item.title), [
      "Summary",
      "Skills",
    ]);
    assert.equal(cv.Contact[0]?.values["Role title"], contact.roleTitle);
    assert.equal(cv.Summary[0]?.values.Summary, summary);
    assert.deepEqual(pending, []);
  }
});

test("a separately printed summary after skills keeps its heading and position", () => {
  const lines = [contact.name, contact.roleTitle, "Skills", "Figma", "Profile", ...opening];
  const sections = [skills, { kind: "Summary", title: "Profile", entries: [] }];
  const { cv } = parseAnalysis(JSON.stringify({ ...model, sections }), [lines]);
  assert.deepEqual(cv.layout.filter((item) => !item.hidden).map((item) => item.title), [
    "Skills",
    "Profile",
  ]);
});

test("a copy of contact details alone does not qualify as CV content", () => {
  const lines = [contact.name, contact.roleTitle, contact.email];
  const sections = [{ kind: "Custom", title: "Contact", entries: [
    { ...entry, description: lines.join(" | ") },
  ] }];
  const output = JSON.stringify({ ...model, sections, summary: "", skills: [] });
  assert.throws(() => parseAnalysis(output, [lines]), { message: "not_cv" });
});

test("custom contact and summary copies disappear only when all facts are already present", () => {
  const lines = [contact.name, contact.roleTitle, contact.email, ...opening, "Skills", "Figma"];
  const sections = [
    {
      kind: "Custom",
      title: "CONTACT",
      entries: [
        { ...entry, title: contact.name, subtitle: contact.roleTitle },
        { ...entry, title: "Email", description: contact.email },
      ],
    },
    { kind: "Custom", title: "SUMMARY", entries: [{ ...entry, description: opening.join("\n") }] },
    skills,
    { kind: "Summary", title: "Summary", entries: [] },
  ];
  const { cv } = parseAnalysis(JSON.stringify({ ...model, sections }), [lines]);
  assert.deepEqual(cv.layout.filter((item) => !item.hidden).map((item) => item.title), [
    "Summary",
    "Skills",
  ]);
  const distinct = [
    { kind: "Custom", title: "CONTACT", entries: [{ ...entry, description: "Second address" }] },
    { kind: "Custom", title: "SUMMARY", entries: [{ ...entry, description: `${summary} More.` }] },
  ];
  const result = parseAnalysis(
    JSON.stringify({ ...model, sections: [...sections, ...distinct] }),
    [lines],
  );
  assert.deepEqual(
    result.cv.layout.flatMap((item) =>
      "rows" in item ? item.rows.map((row) => row.values.Description) : [],
    ),
    ["Second address", `${summary} More.`],
  );
});

const job = {
  role: "• Tested user flows.",
  roleBeforeStart: false,
  company: "Studio Berlin, Germany",
  location: "",
  dateLine: 3,
  employerLine: 4,
  start: "Apr 2024",
  end: "Present",
  description: "Tested user flows. Documented findings.",
  descriptionLines: [5, 6],
};
const work = [
  contact.name,
  contact.roleTitle,
  "Designer (Contract) Apr 2024 – Present",
  "Studio Berlin, Germany",
  job.role,
  "• Documented findings.",
];

test("the dated title replaces a repeated bullet and employer evidence separates the city", () => {
  for (const [location, description] of [
    ["", job.description],
    ["Germany", work.slice(4).join(" ")],
    ["Berlin, Germany", work.slice(4).join("\n")],
  ]) {
    const experience = [{ ...job, location, description }];
    const { cv } = parseAnalysis(JSON.stringify({ ...model, experience }), [work]);
    const values = cv.Experience[0]?.values;
    assert.equal(values?.["Job title"], "Designer (Contract)");
    assert.equal(values?.Company, "Studio");
    assert.equal(values?.Location, "Berlin, Germany");
    assert.equal(values?.Description, work.slice(4).join("\n"));
  }
});

test("unrelated date evidence and extra description facts survive normalization", () => {
  const experience = [{ ...job, dateLine: 1, company: "Studio", description: "Additional task." }];
  const lines = [...work];
  lines[3] = "Studio";
  const { cv } = parseAnalysis(JSON.stringify({ ...model, experience }), [lines]);
  const values = cv.Experience[0]?.values;
  assert.equal(values?.["Job title"], job.role);
  assert.equal(values?.Company, "Studio");
  assert.equal(values?.Location, "");
  assert.equal(values?.Description, ["Additional task.", ...lines.slice(4)].join("\n"));
});

test("a company ending in the extracted name retains its prefix and separate location", () => {
  const lines = [...work];
  lines[3] = "Northern Studio Berlin, Germany";
  for (const employerLine of [0, 4]) {
    const experience = [{ ...job, employerLine, company: "Studio" }];
    const { cv } = parseAnalysis(JSON.stringify({ ...model, experience }), [lines]);
    assert.equal(cv.Experience[0]?.values.Company, "Northern Studio");
    assert.equal(cv.Experience[0]?.values.Location, "Berlin, Germany");
  }
});

test("punctuation added between cited bullets does not duplicate project descriptions", () => {
  const lines = [contact.name, "Portal", "• React, Node.js", "• Tested 1.2 million rows."];
  const project = {
    name: "Portal",
    subtitle: "",
    period: "",
    link: "",
    description: "React, Node.js. Tested 1.2 million rows.",
    descriptionLines: [3, 4],
  };
  for (const labels of ["", " GitHub | Presentation"]) {
    const source = [...lines];
    source[2] += labels;
    const { cv } = parseAnalysis(JSON.stringify({ ...model, projects: [project] }), [source]);
    assert.equal(cv.Projects[0]?.values.Description, source.slice(2).join("\n"));
  }
});
