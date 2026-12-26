import assert from "node:assert/strict";
import { test } from "node:test";
import { issues } from "../src/cv/model.ts";
import { parsePages, readingLines } from "../src/cv/parse.ts";

function lines(...texts: string[]) {
  return texts.map((text, index) => ({
    text,
    page: 1,
    x: 51,
    y: 60 + index * 15.4,
    height: 11,
    right: 51 + text.length * 6.25,
  }));
}

test("reimports spaced Mono headings without folding unplaced entries into Projects", () => {
  for (const heading of [
    "A W A R D S",
    "P U B L I C A T I O N S",
    "G I Ả I T H Ư Ở N G",
    "C E R T I F I C A T I O N S",
    "V O L U N T E E R I N G",
    "C H Ứ N G C H Ỉ",
  ]) {
    const { cv, pending } = parsePages([
      lines("P R O J E C T S", "Porch archive", "A B C", heading, "City Prize", "K Ỹ N Ă N G", "Revit"),
    ]);
    assert.deepEqual(
      pending.map((item) => item.text),
      [heading, "City Prize"],
    );
    assert.deepEqual(
      cv.Projects.map((row) => row.values),
      [{ "Project name": "Porch archive", Description: "A B C" }],
    );
    assert.equal(cv.Skills[0]?.values.Skill, "Revit");
  }
});

test("keeps education links for review without treating URL years as school dates", () => {
  const { cv, pending } = parsePages([
    lines(
      "Education",
      "Đại học Đà Nẵng | https://school.example/2022-2023 | 2018",
      "BA in Design",
      "https://example.org/degree-",
    ),
  ]);
  assert.deepEqual(
    cv.Education.map((row) => row.values),
    [{ School: "Đại học Đà Nẵng", Degree: "BA in Design", "Year or period": "2018" }],
  );
  assert.deepEqual(
    pending.map(({ page, text }) => [page, text]),
    [
      [1, "https://school.example/2022-2023"],
      [1, "https://example.org/degree-"],
    ],
  );
});

test("imports literal project links and preserves descriptions and the next title", () => {
  const { cv } = parsePages([
    lines(
      "Projects",
      "Map | https://example.com/map-",
      "Shows routes.",
      "Transit",
      "https://example.com/transit?region=vn-",
      "Timetables",
    ),
  ]);
  assert.deepEqual(
    cv.Projects.map((row) => row.values),
    [
      { "Project name": "Map", Link: "https://example.com/map-", Description: "Shows routes." },
      {
        "Project name": "Transit",
        Link: "https://example.com/transit?region=vn-",
        Description: "Timetables",
      },
    ],
  );
});

test("reassembles full-width URL fragments without consuming adjacent project text", () => {
  const link = `https://example.com/${"abc".repeat(90)}`;
  const input = lines(
    "Projects",
    "City Transit",
    link.slice(0, 79),
    link.slice(79, 156),
    link.slice(156, 233),
    link.slice(233),
    "Stops and times.",
    "Schedules",
    "https://example.com/schedules",
  );
  const { cv } = parsePages([input]);
  assert.deepEqual(
    cv.Projects.map((row) => row.values),
    [
      { "Project name": "City Transit", Link: link, Description: "Stops and times." },
      { "Project name": "Schedules", Link: "https://example.com/schedules" },
    ],
  );
});

test("keeps a two-letter URL continuation in both the website and project link", () => {
  const prefix = `https://example.org/${"q".repeat(53)}abcd`;
  const { cv } = parsePages([
    lines("Lan", prefix, "ef", "Projects", "Transit", prefix, "ef", "Travel."),
  ]);
  assert.deepEqual(cv.Contact[0]?.values, { "Full name": "Lan", Website: `${prefix}ef` });
  assert.deepEqual(cv.Projects[0]?.values, {
    "Project name": "Transit",
    Link: `${prefix}ef`,
    Description: "Travel.",
  });
});

test("does not join prose or a new title to a link that fills the line", () => {
  const link = `https://example.com/${"p".repeat(55)}`;
  const { cv } = parsePages([
    lines("Projects", "Map", link, "Real-time", "Trip-planner", link, "Real-time-stop-tracker", link),
  ]);
  assert.deepEqual(
    cv.Projects.map((row) => row.values),
    [
      { "Project name": "Map", Link: link, Description: "Real-time" },
      { "Project name": "Trip-planner", Link: link },
      { "Project name": "Real-time-stop-tracker", Link: link },
    ],
  );
});

test("reads wrapped links in one piece without modifying physical lines or swallowing project text", () => {
  const prefix = `https://example.org/${"ABC123".repeat(9)}`;
  const middle = "ABC123".repeat(12);
  const input = lines(
    "Projects",
    "Map",
    prefix,
    middle,
    "EF",
    "Local stops.",
    "Bus",
    prefix,
    "Schedules",
    "https://example.org/bus",
  );
  const original = structuredClone(input);
  const link = `${prefix}${middle}EF`;
  assert.deepEqual(
    readingLines(input).map((line) => line.text),
    ["Projects", "Map", link, "Local stops.", "Bus", prefix, "Schedules", "https://example.org/bus"],
  );
  assert.deepEqual(input, original);
  const { cv } = parsePages([input]);
  assert.equal(cv.Projects[0]?.values.Link, link);
});

test("keeps punctuation and bullets in untagged descriptions", () => {
  const { cv } = parsePages([
    lines(
      "Experience",
      "Designer",
      "Atlas",
      "Built tools,",
      "- Led trials",
      "Projects",
      "Map",
      "Routes:",
      "• Da Nang",
    ),
  ]);
  assert.equal(cv.Experience[0]?.values.Description, "Built tools,\n- Led trials");
  assert.equal(cv.Projects[0]?.values.Description, "Routes:\n• Da Nang");
});

test("keeps a dated role's description when the company was omitted", () => {
  const { cv } = parsePages([
    lines(
      "Experience",
      "Engineer | 2020 to 2024",
      "Built products.",
      "Grew traffic from 2022 to 2023",
      "Designer | 2018 to 2019",
      "Đường Mây Co., Ltd.",
      "Thiết kế bản đồ.",
    ),
  ]);
  assert.deepEqual(
    cv.Experience.map((row) => row.values),
    [
      {
        "Job title": "Engineer",
        "Start date": "2020",
        "End date": "2024",
        Description: "Built products.\nGrew traffic from 2022 to 2023",
      },
      {
        "Job title": "Designer",
        "Start date": "2018",
        "End date": "2019",
        Company: "Đường Mây Co., Ltd.",
        Description: "Thiết kế bản đồ.",
      },
    ],
  );
});

test("keeps ranges at either end of an achievement and recognizes the next role", () => {
  const growth = "Grew traffic 50% from 2022 to 2023";
  const sales = "2021-2022 sales improved.";
  const { cv } = parsePages([
    lines(
      "Experience",
      "Engineer | 2020 to 2024",
      "Alpha",
      growth,
      sales,
      "2019 to 2020 | Designer | Beta",
    ),
  ]);
  assert.equal(cv.Experience.length, 2);
  assert.equal(cv.Experience[0]?.values.Description, `${growth}\n${sales}`);
  assert.equal(cv.Experience[1]?.values.Company, "Beta");
  assert.equal(cv.Experience[1]?.values["End date"], "2020");
});

test("treats a right-aligned start date as a missing end date for review", () => {
  const { cv } = parsePages([lines("Experience", "Engineer | Apr 2021", "Đường Mây")]);
  const role = cv.Experience[0];
  assert.deepEqual(role?.values, {
    "Job title": "Engineer",
    Company: "Đường Mây",
    "Start date": "Apr 2021",
  });
  assert.equal(role?.source?.page, 1);
  assert.equal(role?.source?.match, "Apr 2021");
  assert.equal(issues(cv)[0]?.kind, "check");
});

test("keeps date ranges inside descriptions and identifies repeated dates by page and line", () => {
  const description = "Company improved 2020-2021 sales.";
  const jobs = lines(
    "Experience",
    "Engineer | Apr 2021",
    "Acme",
    description,
    "Doctor | Apr 2021",
    "Beta",
  );
  const { cv } = parsePages([lines("Lan"), jobs.map((line) => ({ ...line, page: 2 }))]);
  assert.deepEqual(
    cv.Experience.map((role) => [role.values.Company, role.source?.page, role.source?.lineIndex]),
    [
      ["Acme", 2, 1],
      ["Beta", 2, 4],
    ],
  );
  assert.equal(cv.Experience[0]?.values.Description, description);
});

test("groups repeated title, company and time lines even at identical font size and spacing", () => {
  const { cv } = parsePages([
    lines(
      "Kinh nghiệm",
      "Engineer",
      "Đường Mây",
      "Apr 2021 to Present",
      "Built bus maps.",
      "Product Designer",
      "Nếp Studio",
      "2019 to 2021",
      "Designed timetables.",
      "Education",
      "2018",
      "University of Đà Nẵng",
    ),
  ]);
  assert.deepEqual(
    cv.Experience.map((row) => row.values),
    [
      {
        "Job title": "Engineer",
        Company: "Đường Mây",
        "Start date": "Apr 2021",
        Description: "Built bus maps.",
      },
      {
        "Job title": "Product Designer",
        Company: "Nếp Studio",
        "Start date": "2019",
        "End date": "2021",
        Description: "Designed timetables.",
      },
    ],
  );
  assert.ok(cv.Experience[0]?.current);
});

test("keeps a description before a combined role and company with a separate date", () => {
  const { cv } = parsePages([
    lines(
      "Experience",
      "Engineer",
      "Đường Mây",
      "Apr 2021 to Present",
      "Delivered in 2024",
      "Designer | Nếp Studio",
      "2019 to 2021",
    ),
  ]);
  assert.equal(cv.Experience[0]?.values.Description, "Delivered in 2024");
  assert.equal(cv.Experience[1]?.values["Job title"], "Designer");
  assert.equal(cv.Experience[1]?.values.Company, "Nếp Studio");
});
