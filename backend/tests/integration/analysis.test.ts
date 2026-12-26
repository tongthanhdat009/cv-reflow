import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { test, type TestContext } from "node:test";
import { createApp } from "../../src/app.ts";
import type { AnalysisDependencies } from "../../src/modules/analysis/analysis.routes.ts";
import { AnalysisError } from "../../src/modules/analysis/analyze.ts";
import { parseAnalysis, promptFor, sourcePages } from "../../src/modules/analysis/format.ts";

const pdf = "%PDF-1.7\nsynthetic";
const pages = sourcePages("Lan\nDesigner     Apr 2024\fAwards\f\f");
const blankEntry = { title: "", subtitle: "", period: "", link: "", description: "" };
const blankProject = {
  name: "",
  subtitle: "",
  period: "",
  link: "",
  description: "",
  descriptionLines: [],
};
const model = {
  documentType: "cv",
  contact: {
    name: "Lan",
    roleTitle: "",
    roleLines: [],
    email: "",
    phone: "",
    location: "",
    website: "",
    additionalDetails: "",
  },
  summary: "",
  experience: [
    {
      role: "Designer",
      roleBeforeStart: false,
      employerLine: 0,
      company: "",
      location: "",
      start: "Apr 2024",
      end: "",
      description: "",
      descriptionLines: [],
      dateLine: 2,
    },
  ],
  education: [],
  skills: [],
  projects: [],
  sections: [{ kind: "Experience", title: "Work Experience", entries: [] }],
  unplaced: [3],
};
const analysis = parseAnalysis(JSON.stringify(model), pages);

async function api(t: TestContext, overrides: Partial<AnalysisDependencies> = {}) {
  const app = createApp({
    checkDatabase: async () => {},
    analyzePdf: async (bytes) => {
      assert.equal(bytes.toString(), pdf);
      return analysis;
    },
    saveAnalysis: async () => "saved",
    ...overrides,
  });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return (body = pdf, type = "application/pdf", signal?: AbortSignal, accept = "*/*") =>
    fetch(`http://127.0.0.1:${address.port}/api/analyses`, {
      method: "POST",
      body,
      signal,
      headers: { "Content-Type": type, Accept: accept },
    });
}

test("a vacancy or unrelated file cannot become an applicant or overwrite a draft", async (t) => {
  for (const [documentType, error] of [
    ["job_description", "job_description"],
    ["other", "not_cv"],
  ]) {
    let writes = 0;
    const post = await api(t, {
      analyzePdf: async () => parseAnalysis(JSON.stringify({ ...model, documentType }), pages),
      saveAnalysis: async () => {
        writes++;
        return "unexpected";
      },
    });
    const response = await post();
    assert.equal(response.status, 422);
    assert.deepEqual(await response.json(), { error });
    const stream = await post(pdf, "application/pdf", undefined, "application/x-ndjson");
    const events = (await stream.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert.deepEqual(events, [
      { type: "stage", stage: "extract" },
      { type: "error", error },
    ]);
    assert.equal(writes, 0);
  }
});

test("model input preserves page boundaries and assigns global line numbers", () => {
  assert.deepEqual(JSON.parse(promptFor(pages)), [
    {
      page: 1,
      lines: [
        [1, "Lan"],
        [2, "Designer Apr 2024"],
      ],
    },
    { page: 2, lines: [[3, "Awards"]] },
    { page: 3, lines: [] },
  ]);
});

test("an empty extraction, contact details or dates alone cannot reach storage", async (t) => {
  const base = { ...model, experience: [], unplaced: [] };
  const job = { ...model.experience[0], role: "", start: "2025", dateLine: 1 };
  const period = { school: "", degree: "", period: "2025", description: "", coveredLines: [] };
  const cases = [
    { ...base, contact: { ...base.contact, name: "" } },
    { ...base, unplaced: [1, 2] },
    { ...base, contact: { ...base.contact, roleTitle: "Designer", roleLines: [2] } },
    { ...base, skills: [{ group: "Languages", items: ["  "] }] },
    { ...base, experience: [job] },
    { ...base, education: [period] },
    { ...base, sections: [{ kind: "Custom", title: "Awards", entries: [] }] },
    {
      ...base,
      sections: [{ kind: "Custom", title: "Awards", entries: [{ ...blankEntry, period: "2025" }] }],
    },
  ];
  let writes = 0;
  for (const output of cases) {
    const post = await api(t, {
      analyzePdf: async () => parseAnalysis(JSON.stringify(output), pages),
      saveAnalysis: async () => {
        writes++;
        return "unexpected";
      },
    });
    const response = await post();
    assert.equal(response.status, 422);
    assert.deepEqual(await response.json(), { error: "not_cv" });
  }
  assert.equal(writes, 0);
});

test("a headline and fully placed education keep all their facts without duplicate review items", () => {
  const roleTitle = "Software Engineer (AI Training)";
  const study =
    "Saigon University, Information Technology | GPA 7.64/10 Coursework completed, graduation expected Mar 2027";
  const source = [["Lan", roleTitle, "Education", study], [study, "Notes"], []];
  const output = {
    ...model,
    contact: { ...model.contact, roleTitle, roleLines: [2] },
    experience: [{ ...model.experience[0], dateLine: 0 }],
    education: [
      {
        school: "Saigon University",
        degree: "Information Technology",
        period: "graduation expected Mar 2027",
        description: "GPA 7.64/10 · Coursework completed",
        coveredLines: [4],
      },
    ],
    unplaced: [2, 4, 4, 5, 6, 6],
  };
  const { cv, pending } = parseAnalysis(JSON.stringify(output), source);
  assert.equal(cv.Contact[0]?.values["Role title"], roleTitle);
  assert.equal(cv.Experience[0]?.values["Job title"], "Designer");
  assert.deepEqual(cv.Education[0]?.values, {
    School: "Saigon University",
    Degree: "Information Technology",
    "Year or period": "graduation expected Mar 2027",
    Description: "GPA 7.64/10 · Coursework completed",
  });
  assert.deepEqual(
    pending.map(({ page, text }) => [page, text]),
    [
      [2, study],
      [2, "Notes"],
      [3, ""],
    ],
  );
});

test("review omits the imported name, visible headings and complete education lines without citations", () => {
  const source = sourcePages(
    [
      "Nguyễn Minh An",
      "Work Experience",
      "Designer Apr 2024",
      "Education",
      "Bachelor of Science in Computer Science Sep 2017 - May 2021",
      "University of Science, Ho Chi Minh City",
      "Skills",
      "React",
      "Projects",
      "Shiftboard",
      "Certifications",
      "Meta Front-End Developer Professional Certificate",
    ].join("\n"),
  );
  const output = {
    ...model,
    contact: { ...model.contact, name: "Nguyễn Minh An" },
    experience: [{ ...model.experience[0], dateLine: 3 }],
    education: [
      {
        school: "University of Science",
        degree: "Bachelor of Science in Computer Science",
        period: "Sep 2017 - May 2021",
        description: "Ho Chi Minh City",
        coveredLines: [],
      },
    ],
    skills: [{ group: "", items: ["React"] }],
    projects: [{ ...blankProject, name: "Shiftboard" }],
    sections: [
      ...model.sections,
      {
        kind: "Custom",
        title: "Certifications",
        entries: [{ ...blankEntry, title: "Meta Front-End Developer Professional Certificate" }],
      },
    ],
    unplaced: [1, 2, 4, 5, 6, 7, 9, 11],
  };
  const { cv, pending } = parseAnalysis(JSON.stringify(output), source);
  assert.deepEqual(pending.map((item) => item.text), []);
  assert.equal(cv.Contact[0]?.values["Full name"], "Nguyễn Minh An");
  assert.equal(cv.Education[0]?.values.Description, "Ho Chi Minh City");
  assert.equal(cv.layout.filter((section) => !section.hidden).length, 5);

  const extras = ["University of Science, Ho Chi Minh City | GPA 3.8", "Languages", "English"];
  const withExtras = { ...output, unplaced: [...output.unplaced, 13, 14, 15] };
  const review = parseAnalysis(JSON.stringify(withExtras), [source.flat().concat(extras)]);
  assert.deepEqual(review.pending.map((item) => item.text), extras);
});

test("partial and empty mappings cannot hide pending text, and invalid coverage IDs fail", () => {
  const source = [["Lan", "Designer Apr 2024", "School | unclassified fragment", "More information"]];
  const school = { school: "School", degree: "", period: "", description: "", coveredLines: [] };
  const output = {
    ...model,
    contact: { ...model.contact, roleLines: [1] },
    education: [school, { ...school, school: "", coveredLines: [4] }],
    unplaced: [1, 2, 3, 4],
  };
  const { pending } = parseAnalysis(JSON.stringify(output), source);
  assert.deepEqual(
    pending.map((item) => item.text),
    source[0],
  );
  for (const id of [0, -1, 5, 1.5]) {
    assert.throws(() =>
      parseAnalysis(
        JSON.stringify({
          ...output,
          contact: { ...output.contact, roleTitle: "Role", roleLines: [id] },
        }),
        source,
      ),
    );
    assert.throws(() =>
      parseAnalysis(
        JSON.stringify({ ...output, education: [{ ...school, coveredLines: [id] }] }),
        source,
      ),
    );
  }
});

test("the model can select a complete title before a date and cite verbatim project and job bullets", () => {
  const lines = [
    "Design Consultant (Part-time Research) Jun 2024 – Present",
    "North Studio Berlin",
    "• Measured results.",
    "Map / Designer 2024",
    "• Delivered an app.",
  ];
  const job = {
    ...model.experience[0],
    role: "Research",
    roleBeforeStart: true,
    employerLine: 2,
    company: "Studio",
    location: "Berlin",
    start: "Jun 2024",
    end: "Present",
    description: "• Measured results.",
    descriptionLines: [3, 3],
    dateLine: 1,
  };
  const result = {
    ...model,
    summary: "Profile",
    experience: [job],
    projects: [
      { ...blankProject, name: "Map", subtitle: "Designer", period: "2024", descriptionLines: [5] },
    ],
    unplaced: [3, 5],
  };
  const { cv, pending } = parseAnalysis(JSON.stringify(result), [lines]);
  assert.equal(cv.layout[0]?.id, "Summary");
  assert.equal(cv.Experience[0]?.values["Job title"], "Design Consultant (Part-time Research)");
  assert.equal(cv.Experience[0]?.values.Location, "Berlin");
  assert.equal(cv.Experience[0]?.values.Company, "North Studio");
  assert.equal(cv.Experience[0]?.values.Description, lines[2]);
  assert.equal(cv.Projects[0]?.values.Description, lines[4]);
  assert.equal(cv.Projects[0]?.values.Subtitle, "Designer");
  assert.equal(cv.Projects[0]?.values["Year or period"], "2024");
  assert.deepEqual(pending, []);
  job.roleBeforeStart = false;
  assert.equal(
    parseAnalysis(JSON.stringify(result), [lines]).cv.Experience[0]?.values["Job title"],
    "Research",
  );
  job.descriptionLines.push(6);
  assert.throws(() => parseAnalysis(JSON.stringify(result), [lines]));
});

test("inline employers appear once while job titles keep their qualifiers", () => {
  const job = model.experience[0];
  const experience = [
    { ...job, role: "Frontend Developer", company: "Lotus Studio", roleBeforeStart: true },
    { ...job, role: "Web Developer, River Labs", company: "River Labs", dateLine: 3 },
    { ...job, role: "Lead", company: "Studio", roleBeforeStart: true, dateLine: 4 },
    { ...job, role: "Developer", company: "Lotus Studio", roleBeforeStart: true, dateLine: 5 },
  ];
  const lines = [
    "Lan",
    "Frontend Developer, Lotus Studio Apr 2024",
    "Web Developer, River Labs Apr 2024",
    "Lead, Design Studio Apr 2024",
    "Developer | Lotus Studio | Apr 2024",
  ];
  const { cv } = parseAnalysis(JSON.stringify({ ...model, experience, unplaced: [] }), [lines]);
  assert.deepEqual(
    cv.Experience.map(({ values }) => [values["Job title"], values.Company]),
    [
      ["Frontend Developer", "Lotus Studio"],
      ["Web Developer", "River Labs"],
      ["Lead, Design Studio", "Studio"],
      ["Developer", "Lotus Studio"],
    ],
  );
});

test("a missing job title is recovered only from a matching inline employer", () => {
  const job = {
    ...model.experience[0],
    role: "",
    roleBeforeStart: false,
    company: "Lotus Studio",
    start: "Apr 2024",
    end: "",
  };
  const experience = [job, { ...job, dateLine: 3 }];
  const lines = ["Lan", "Developer | Lotus Studio | Apr 2024", "Lotus Studio | Apr 2024"];
  const { cv } = parseAnalysis(JSON.stringify({ ...model, experience, unplaced: [] }), [lines]);
  assert.deepEqual(
    cv.Experience.map(({ values }) => [values["Job title"], values.Company]),
    [
      ["Developer", "Lotus Studio"],
      ["", "Lotus Studio"],
    ],
  );
});

test("an employment qualifier stays with the dated title and a cited project link keeps its line", () => {
  const job = {
    ...model.experience[0],
    role: "Designer",
    company: "Freelance North Studio",
    location: "Berlin",
    start: "Apr 2024",
    end: "Present",
  };
  const project = {
    ...blankProject,
    name: "Map",
    link: "https://example.org",
    descriptionLines: [5, 7],
  };
  const lines = [
    "Lan",
    "Designer — Freelance Apr 2024 — Present",
    "North Studio Berlin",
    "Map",
    "• UI kit",
    "• Demo: https://example.org",
    "• Wrote the docs.",
  ];
  const data = { ...model, experience: [job], projects: [project], unplaced: [] };
  const { cv } = parseAnalysis(JSON.stringify(data), [lines]);
  assert.equal(cv.Experience[0]?.values["Job title"], "Designer — Freelance");
  assert.equal(cv.Experience[0]?.values.Company, "North Studio");
  assert.equal(cv.Projects[0]?.values.Description, lines.slice(4).join("\n"));
  lines[2] = "Freelance North Studio Berlin";
  lines[5] = "• Unrelated item";
  const next = parseAnalysis(JSON.stringify(data), [lines]);
  assert.equal(next.cv.Experience[0]?.values.Company, job.company);
  assert.equal(next.cv.Projects[0]?.values.Description, "• UI kit\n• Wrote the docs.");
});

test("placed project headings do not reappear as unplaced text, but extra facts remain", () => {
  const project = { ...blankProject, name: "Data Bridge", period: "2026 (in progress)" };
  const second = { ...blankProject, name: "Atlas", subtitle: "Developer", period: "2025" };
  const source = [
    "Data Bridge 2026 (in progress)",
    "Atlas / Developer 2025",
    "Atlas / Developer 2025 — team of four",
    "Data Bridge 2024",
  ];
  const result = { ...model, experience: [], projects: [project, second], unplaced: [1, 2, 3, 4] };
  const { pending } = parseAnalysis(JSON.stringify(result), [source]);
  assert.deepEqual(
    pending.map(({ text }) => text),
    source.slice(2),
  );
});

test("a repeated two-line work layout keeps a shared title prefix and the full employer", () => {
  const job = model.experience[0];
  const experience = [
    { ...job, role: "Designer", company: "Lab" },
    { ...job, dateLine: 4, employerLine: 5, company: "Studio", location: "Berlin" },
  ];
  const source = [
    "Lan",
    "Lab Designer Apr 2024",
    "North Lab Berlin",
    "Designer Apr 2024",
    "Studio Berlin",
  ];
  const data = { ...model, experience, unplaced: [] };
  const { cv } = parseAnalysis(JSON.stringify(data), [source]);
  assert.equal(cv.Experience[0]?.values["Job title"], "Lab Designer");
  assert.equal(cv.Experience[0]?.values.Company, "North Lab");
  assert.equal(cv.Experience[0]?.values.Location, "Berlin");
  source[2] = "North Lab Hamburg";
  const other = parseAnalysis(JSON.stringify(data), [source]);
  assert.equal(other.cv.Experience[0]?.values.Location, "");
});

test("a role can repeat the end of its employer name on a separate dated line", () => {
  const job = {
    ...model.experience[0],
    role: "Consultant (Part-time)",
    company: "North Lab",
    start: "Apr 2024",
    end: "Present",
    location: "Berlin",
    employerLine: 3,
  };
  function readTitle(prefix: string, employerLine = 3) {
    const source = [["Lan", `${prefix} ${job.role} Apr 2024 – Present`, "North Lab Berlin"]];
    const data = { ...model, experience: [{ ...job, employerLine }], unplaced: [] };
    return parseAnalysis(JSON.stringify(data), source).cv.Experience[0]?.values["Job title"];
  }
  assert.equal(readTitle("Lab"), "Lab Consultant (Part-time)");
  assert.equal(readTitle("North Lab |"), job.role);
  assert.equal(readTitle("North Lab"), job.role);
  assert.equal(readTitle("Lab", 0), job.role);
});

test("a missing summary is restored from its own section, in order, without duplicate review items", () => {
  const input = sourcePages("Lan\nSkills\nFigma\nTóm tắt:\nNhà thiết kế\nsản phẩm.\nChứng chỉ\nUX");
  const output = {
    ...model,
    experience: [],
    skills: [{ group: "", items: ["Figma"] }],
    sections: [
      { kind: "Skills", title: "Skills", entries: [] },
      { kind: "Custom", title: "Chứng chỉ", entries: [{ ...blankEntry, title: "UX" }] },
    ],
    unplaced: [4, 5, 6],
  };
  const { cv, pending } = parseAnalysis(JSON.stringify(output), input);
  assert.equal(cv.Summary[0]?.values.Summary, "Nhà thiết kế sản phẩm.");
  assert.deepEqual(cv.layout.filter((item) => !item.hidden).map((item) => item.title), [
    "Skills", "Tóm tắt", "Chứng chỉ",
  ]);
  assert.deepEqual(pending, []);
});

test("a short summary cited as a headline belongs under its printed heading only", () => {
  const input = [["Lan", "Profile", "UX designer.", "Experience"]];
  for (const summary of ["", "UX designer", "UX designer."]) {
    for (const roleTitle of ["UX designer", "UX designer."]) {
      const contact = { ...model.contact, roleTitle, roleLines: [3] };
      const output = JSON.stringify({ ...model, contact, summary, unplaced: [3] });
      const { cv, pending } = parseAnalysis(output, input);
      assert.equal(cv.Contact[0]?.values["Role title"], "");
      assert.equal(cv.Summary[0]?.values.Summary, "UX designer.");
      assert.deepEqual(pending, []);
    }
  }
});

test("a conflicting headline citation sends the paragraph to review", () => {
  const contact = { ...model.contact, roleTitle: "Designer", roleLines: [2, 4] };
  const output = JSON.stringify({ ...model, contact, unplaced: [] });
  const input = [["Lan", "Designer", "Profile", "I build accessible apps.", "Experience"]];
  const { cv, pending } = parseAnalysis(output, input);
  assert.equal(cv.Contact[0]?.values["Role title"], "Designer");
  assert.deepEqual(pending.map((line) => line.text), ["I build accessible apps."]);
});

test("keep a separate headline when the summary introduces the same role", () => {
  const contact = { ...model.contact, roleTitle: "UX designer", roleLines: [2] };
  const output = JSON.stringify({ ...model, contact, unplaced: [] });
  const input = [["Lan", "UX designer", "Profile", "UX designer.", "Experience"]];
  const { cv } = parseAnalysis(output, input);
  assert.equal(cv.Contact[0]?.values["Role title"], "UX designer");
  assert.equal(cv.Summary[0]?.values.Summary, "UX designer.");
});

test("employment dates do not repeat as a location and real locations survive", () => {
  const input = [["Lan", "Designer Apr 2024 - May 2025", "Studio"]];
  for (const location of ["Apr 2024 - May 2025", "Apr 2024 – May 2025", "Apr 2024 to May 2025", "Berlin"]) {
    const experience = [{ ...model.experience[0], company: "Studio", end: "May 2025", location }];
    const output = JSON.stringify({ ...model, experience, unplaced: [] });
    const { cv } = parseAnalysis(output, input);
    assert.equal(cv.Experience[0]?.values.Location, location === "Berlin" ? "Berlin" : "");
  }
});

test("summary recovery respects translated headings and preserves unrelated review items", () => {
  const output = {
    ...model,
    experience: [],
    skills: [{ group: "", items: ["Figma"] }],
    sections: [{ kind: "Skills", title: "Skills", entries: [] }],
    unplaced: [4, 5],
  };
  const input = sourcePages("Lan\nSummary\nUX designer.\nLanguages\nEnglish\nSkills\nFigma");
  const { cv, pending } = parseAnalysis(JSON.stringify(output), input);
  assert.equal(cv.Summary[0]?.values.Summary, "UX designer.");
  assert.deepEqual(pending.map((line) => line.text), ["Languages", "English"]);

  const sections = [...output.sections, { kind: "Education", title: "Education", entries: [] }];
  const translated = parseAnalysis(
    JSON.stringify({ ...output, sections, unplaced: [] }),
    sourcePages("Lan\nSkills\nFigma\nSummary\nUX designer.\nHọc vấn\nState University"),
  );
  assert.deepEqual(translated.cv.layout.slice(0, 3).map((s) => s.id), ["Skills", "Summary", "Education"]);
});

test("an uncertain summary needs review and an absent summary stays hidden", () => {
  const output = JSON.stringify({ ...model, unplaced: [] });
  const uncertain = parseAnalysis(output, [["Lan", "Summary", "UX designer.", "Design Studio 2024"]]);
  assert.equal(uncertain.cv.Summary[0]?.values.Summary, "");
  assert.deepEqual(uncertain.pending.map((line) => line.text), ["UX designer.", "Design Studio 2024"]);
  const absent = parseAnalysis(output, [["Lan", "Designer Apr 2024"]]);
  assert.equal(absent.cv.layout.find((item) => item.id === "Summary")?.hidden, true);
  assert.deepEqual(absent.pending, []);
});

test("an unlabeled summary keeps its body out of the heading and a real heading is preserved", () => {
  const opening = "Final-year student with a focus on product design.";
  const summary = `${opening} Available for internships.`;
  for (const title of [opening, summary, "Professional Profile"]) {
    const sections = [{ kind: "Summary", title, entries: [] }, ...model.sections];
    const { cv } = parseAnalysis(JSON.stringify({ ...model, summary, sections }), pages);
    assert.equal(cv.layout[0]?.title, title === "Professional Profile" ? title : "Summary");
    assert.equal(cv.Summary[0]?.values.Summary, summary);
  }
});

test("model order and headings survive import, including custom entries and omitted standard data", () => {
  const certificate = {
    title: "UX Design",
    subtitle: "College X",
    period: "2025",
    link: "https://example.org/123",
    description: "With distinction",
  };
  const output = {
    ...model,
    skills: [{ group: "Tools", items: [" Figma "] }],
    projects: [{ ...blankProject, name: " " }],
    sections: [
      { kind: "Custom", title: "Certifications", entries: [certificate, blankEntry] },
      ...model.sections,
      { kind: "Custom", title: "Awards", entries: [{ ...blankEntry, title: "Best designer" }] },
      { kind: "Experience", title: "Employment history", entries: [] },
      { kind: "Projects", title: "Portfolio", entries: [] },
    ],
    unplaced: [],
  };
  const { cv } = parseAnalysis(JSON.stringify(output), pages);
  assert.deepEqual(
    cv.layout.map(({ id, title, hidden }) => [id.startsWith("custom:") ? "Custom" : id, title, hidden]),
    [
      ["Custom", "Certifications", false],
      ["Experience", "Work Experience", false],
      ["Custom", "Awards", false],
      ["Projects", "Portfolio", true],
      ["Summary", "Summary", true],
      ["Education", "Education", true],
      ["Skills", "Skills", false],
    ],
  );
  const [certifications, , awards] = cv.layout;
  assert.ok(certifications && "rows" in certifications && awards && "rows" in awards);
  assert.notEqual(certifications.id, awards.id);
  assert.deepEqual(
    certifications.rows.map((row) => row.values),
    [
      {
        Title: "UX Design",
        Subtitle: "College X",
        "Year or period": "2025",
        Link: "https://example.org/123",
        Description: "With distinction",
      },
    ],
  );
  assert.equal(awards.rows[0]?.values.Title, "Best designer");
  assert.notEqual(certifications.rows[0]?.id, awards.rows[0]?.id);
  assert.equal(cv.Skills[0]?.values.Skill, "Figma");
  assert.equal(cv.Skills[0]?.values.Group, "Tools");
  assert.deepEqual(cv.Projects, []);
});

test("a custom-only CV keeps distinct editable sections even when heading names collide", () => {
  const entries = [{ ...blankEntry, description: "Top 10 finalist" }];
  const titles = ["Giải\nthưởng", "GIẢI THƯỞNG".normalize("NFD"), "Contact", "", "A".repeat(80)];
  const output = {
    ...model,
    experience: [],
    sections: titles.map((title) => ({ kind: "Custom", title, entries })),
    unplaced: [],
  };
  const { cv } = parseAnalysis(JSON.stringify(output), [["Top 10 finalist"]]);
  const visible = cv.layout.filter((item) => !item.hidden);
  assert.deepEqual(
    visible.map((item) => item.title),
    ["Giải thưởng", "GIẢI THƯỞNG (2)", "Contact (2)", "Custom", "A".repeat(60)],
  );
  assert.equal(cv.layout.length, titles.length + 5);
  assert.ok(
    visible.every((item) => "rows" in item && item.rows[0]?.values.Description === "Top 10 finalist"),
  );
});

test("the parser keeps model output across PDF line breaks and different spellings", () => {
  const input = [["Lan", "UX de-", "signer", "Designed mobile flows", "JS", "Node JS", "Awards"]];
  const output = {
    ...model,
    summary: "Designed mobile user flows",
    experience: [{ ...model.experience[0], role: "UX designer", start: "", dateLine: 0 }],
    skills: [{ group: "", items: ["JavaScript", "Node.js"] }],
    unplaced: [7],
  };
  const { cv, pending } = parseAnalysis(JSON.stringify(output), input);
  assert.equal(cv.Summary[0]?.values.Summary, output.summary);
  assert.equal(cv.Experience[0]?.values["Job title"], "UX designer");
  assert.deepEqual(
    cv.Skills.map((row) => row.values.Skill),
    ["JavaScript", "Node.js"],
  );
  assert.deepEqual(
    pending.map((line) => line.text),
    ["Awards"],
  );
});

test("a personal HR address and a qualifications heading are valid on a CV", () => {
  for (const email of ["alice.hr@example.com", "alice@example.com"]) {
    const resume = ["Alice", email, "Qualifications", "Experience", "Designer 2020 - Present"];
    const output = {
      ...model,
      contact: { ...model.contact, name: "Alice", email },
      experience: [{ ...model.experience[0], start: "2020", end: "Present", dateLine: 5 }],
      unplaced: [],
    };
    const ad = ["Job requirements", "JavaScript", "How to apply"];
    for (const pages of [[resume], [resume, ad], [[...resume, ...ad]]]) {
      const { cv } = parseAnalysis(JSON.stringify(output), pages);
      assert.equal(cv.Contact[0]?.values.Email, email);
      assert.equal(cv.Experience[0]?.values["Job title"], "Designer");
      assert.equal(cv.Experience[0]?.current, true);
    }
  }
});

test("an anonymous student extraction is accepted in either page order", () => {
  const ad = ["QA Engineer", "Job requirements", "JavaScript", "Send your resume to hr@example.org"];
  const student = ["Học vấn", "Đại học Sài Gòn", "09/2022 - 06/2026", "Dự án", "Campus Map"];
  const output = JSON.stringify({
    ...model,
    contact: { ...model.contact, name: "" },
    experience: [],
    unplaced: [],
    education: [
      {
        school: "Đại học Sài Gòn",
        degree: "",
        period: "09/2022 - 06/2026",
        description: "",
        coveredLines: [],
      },
    ],
    projects: [{ ...blankProject, name: "Campus Map" }],
  });
  for (const pages of [
    [ad, student],
    [student, ad],
  ]) {
    const { cv } = parseAnalysis(output, pages);
    assert.equal(cv.Projects[0]?.values["Project name"], "Campus Map");
    assert.equal(cv.Education[0]?.values.School, "Đại học Sài Gòn");
    assert.equal(cv.Education[0]?.values["Year or period"], "09/2022 - 06/2026");
  }
});

test("a CV following a job ad retains its header, inline fields and current employment", () => {
  const vacancy = ["Job Description", "How to apply", "Email hr@example.org"];
  const resume = [
    "Lan Nguyen",
    "Designer",
    "lan@example.org",
    "Education: College X",
    "Skills: Figma",
    "Designer 2021 – Hiện tại",
  ];
  const output = {
    ...model,
    contact: { ...model.contact, name: "Lan Nguyen", email: "lan@example.org" },
    experience: [{ ...model.experience[0], start: "2021", end: "Present", dateLine: 9 }],
    skills: [{ group: "", items: ["Figma"] }],
    unplaced: [],
  };
  for (const pages of [[vacancy, resume], [[...vacancy, ...resume]]]) {
    const { cv } = parseAnalysis(JSON.stringify(output), pages);
    assert.equal(cv.Contact[0]?.values["Full name"], "Lan Nguyen");
    assert.equal(cv.Experience[0]?.current, true);
    assert.equal(cv.Experience[0]?.source?.page, pages.length);
  }
});

test("POST /api/analyses returns the saved CV with date evidence and unmatched pages", async (t) => {
  const post = await api(t, {
    saveAnalysis: async (result, bytes) => {
      assert.equal(bytes, pdf.length);
      assert.equal(result.pages, 3);
      assert.deepEqual(result.cv.Experience[0]?.source, {
        page: 1,
        text: "Designer Apr 2024",
        match: "Apr 2024",
      });
      assert.deepEqual(
        result.pending.map(({ page, text }) => [page, text]),
        [
          [2, "Awards"],
          [3, ""],
        ],
      );
      return "stored";
    },
  });
  const response = await post();
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { id: "stored", ...analysis });
});

test("the browser receives progress before analysis finishes and the saved result last", {
  timeout: 4000,
}, async (t) => {
  const release = new EventEmitter();
  const post = await api(t, {
    analyzePdf: async (_pdf, _signal, report) => {
      report("connect");
      report("analyze");
      await once(release, "finish");
      return analysis;
    },
  });
  const response = await post(pdf, "application/pdf", undefined, "application/x-ndjson");
  assert.match(response.headers.get("content-type") ?? "", /^application\/x-ndjson/);
  assert.ok(response.body);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  while (!text.includes('"stage":"analyze"')) {
    const { value, done } = await reader.read();
    assert.ok(!done);
    text += decoder.decode(value, { stream: true });
  }
  assert.ok(!text.includes("result"));
  release.emit("finish");
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  assert.deepEqual(
    text
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line)),
    [
      { type: "stage", stage: "extract" },
      { type: "stage", stage: "connect" },
      { type: "stage", stage: "analyze" },
      { type: "stage", stage: "save" },
      { type: "result", data: { id: "saved", ...analysis } },
    ],
  );
});

test("a storage failure closes the progress stream with only a public error", async (t) => {
  const post = await api(t, {
    saveAnalysis: async () => {
      throw new Error("sensitive details");
    },
  });
  const response = await post(pdf, "application/pdf", undefined, "application/x-ndjson");
  assert.deepEqual(
    (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line)),
    [
      { type: "stage", stage: "extract" },
      { type: "stage", stage: "save" },
      { type: "error", error: "database_unavailable" },
    ],
  );
});

test("wrong MIME type, missing signature and oversized PDFs never start analysis", async (t) => {
  let calls = 0;
  const post = await api(t, {
    analyzePdf: async () => {
      calls++;
      return analysis;
    },
  });
  assert.equal((await post(pdf, "text/plain")).status, 415);
  assert.equal((await post("broken")).status, 422);
  assert.equal((await post(pdf + "X".repeat(5_000_000))).status, 413);
  assert.equal(calls, 0);
});

test("analysis failure cannot store a draft and storage failure cannot report success", async (t) => {
  let writes = 0;
  const post = await api(t, {
    analyzePdf: async () => {
      throw new AnalysisError(504, "timeout");
    },
    saveAnalysis: async () => {
      writes++;
      return "saved";
    },
  });
  assert.equal((await post()).status, 504);
  assert.equal(writes, 0);
  const saveFailure = await api(t, {
    saveAnalysis: async () => {
      throw new Error("private details");
    },
  });
  const response = await saveFailure();
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "database_unavailable" });
});

test("a disconnected browser aborts processing before storage", { timeout: 4000 }, async (t) => {
  const events = new EventEmitter();
  let writes = 0;
  const post = await api(t, {
    analyzePdf: async (_bytes, signal) => {
      events.emit("started");
      await once(signal, "abort");
      events.emit("stopped");
      return analysis;
    },
    saveAnalysis: async () => {
      writes++;
      return "saved";
    },
  });
  const controller = new AbortController();
  const request = post(pdf, "application/pdf", controller.signal);
  await once(events, "started");
  const stopped = once(events, "stopped");
  controller.abort();
  await assert.rejects(request, { name: "AbortError" });
  await stopped;
  assert.equal(writes, 0);
});

test("Codex responses must match the contract and reference real source lines", () => {
  assert.throws(() => parseAnalysis("invalid JSON", pages));
  assert.throws(() => parseAnalysis(JSON.stringify({ ...model, documentType: "unknown" }), pages));
  assert.throws(() => parseAnalysis(JSON.stringify({ ...model, summary: "bad\0data" }), pages));
  const custom = { kind: "Custom", title: "Awards", entries: [blankEntry] };
  for (const sections of [
    undefined,
    [{ ...custom, kind: "Contact" }],
    [{ ...custom, kind: "custom" }],
    [{ ...custom, title: "bad\0title" }],
    [{ ...custom, entries: [{ ...blankEntry, link: "bad\0link" }] }],
    [{ ...custom, entries: [{ title: "Award" }] }],
    [{ ...custom, entries: [{ ...blankEntry, extra: "unknown" }] }],
    [{ ...custom, hidden: true }],
  ]) {
    assert.throws(() => parseAnalysis(JSON.stringify({ ...model, sections }), pages));
  }
  assert.throws(() => parseAnalysis(JSON.stringify(model), [["Lan", "Designer", "bad\0source"]]));
  assert.throws(() => parseAnalysis("{}", pages));
  assert.throws(() => parseAnalysis(JSON.stringify({ ...model, unplaced: [44] }), pages));
  const experience = [{ ...model.experience[0], dateLine: 44 }];
  assert.throws(() => parseAnalysis(JSON.stringify({ ...model, experience }), pages));
  const fenced = ["```json", JSON.stringify(model), "```"].join("\n");
  assert.equal(parseAnalysis(fenced, pages).cv.Contact[0]?.values["Full name"], "Lan");
});

test("a missing or unrelated date reference never highlights an arbitrary line", () => {
  for (const dateLine of [0, 1]) {
    const experience = [{ ...model.experience[0], dateLine }];
    const { cv } = parseAnalysis(JSON.stringify({ ...model, experience }), pages);
    assert.equal(cv.Experience[0]?.source, undefined);
    assert.equal(cv.Experience[0]?.importedDate, true);
    assert.equal(cv.Experience[0]?.values["Start date"], "Apr 2024");
  }
});

test("a year inside a phone number or identifier is not date evidence", () => {
  const experience = [{ ...model.experience[0], start: "2024", dateLine: 1 }];
  const output = JSON.stringify({ ...model, experience, unplaced: [] });
  for (const text of ["Tel +1 2024551234", "Tel +1 (415) 555-2024", "REF2024", "12024", "2024 2024"]) {
    const { cv } = parseAnalysis(output, [[text, "Designer"]]);
    assert.equal(cv.Experience[0]?.source, undefined);
    assert.equal(cv.Experience[0]?.importedDate, true);
  }
  assert.equal(parseAnalysis(output, [["Designer (2024)"]]).cv.Experience[0]?.source?.match, "2024");
  assert.equal(
    parseAnalysis(output, [["2020-2024", "Designer"]]).cv.Experience[0]?.source?.match,
    "2024",
  );
});
