import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createApp } from "../../src/app.ts";
import { createAnalyzer } from "../../src/modules/analysis/analyze.ts";
import type { Analysis } from "../../src/modules/analysis/format.ts";

const samples = [
  {
    file: "designer-en.pdf",
    name: "Alex Morgan",
    email: "alex@example.com",
    heading: "Summary",
    summary: "Product designer for transport apps.",
    school: "Design College",
    period: "2020",
    schoolLine: 10,
    skills: ["Figma", "Sketch"],
    project: "Transit Map",
    projectLine: 15,
    description: "Mapped bus routes.",
    experience: [
      {
        role: "Designer",
        roleBeforeStart: true,
        dateLine: 6,
        employerLine: 7,
        company: "Map Studio",
        location: "Apr 2021 - May 2024",
        start: "Apr 2021",
        end: "May 2024",
        description: "",
        descriptionLines: [8],
      },
    ],
  },
  {
    file: "student-vi.pdf",
    name: "Nguyễn Minh An",
    email: "an@example.com",
    heading: "Tóm tắt",
    summary: "Sinh viên công nghệ thông tin.",
    school: "Đại học Mẫu",
    period: "2022 - 2026",
    schoolLine: 6,
    skills: ["TypeScript", "React"],
    project: "Bản đồ số",
    projectLine: 11,
    description: "Hiển thị tuyến xe buýt.",
    experience: [],
  },
];

function modelResponse(sample: (typeof samples)[number]) {
  return JSON.stringify({
    documentType: "cv",
    contact: {
      name: sample.name,
      email: sample.email,
      roleTitle: "",
      roleLines: [],
      phone: "",
      website: "",
      location: "",
      additionalDetails: "",
    },
    summary: "",
    experience: sample.experience,
    education: [
      {
        school: sample.school,
        period: sample.period,
        degree: "",
        description: "",
        coveredLines: [sample.schoolLine],
      },
    ],
    skills: [{ group: "", items: sample.skills }],
    projects: [
      {
        name: sample.project,
        subtitle: "",
        period: "",
        link: "",
        description: "",
        descriptionLines: [sample.projectLine],
      },
    ],
    sections: [],
    unplaced: [sample.schoolLine, sample.projectLine],
  });
}

async function extractText(input: Buffer) {
  return execFileSync("pdftotext", ["-layout", "-enc", "UTF-8", "-", "-"], { input, encoding: "utf8" });
}

test("a silent omission of populated sections gets one more read before saving", async () => {
  const sample = samples[0];
  assert.ok(sample);
  const pdf = await readFile(new URL(`../fixtures/${sample.file}`, import.meta.url));
  const complete = modelResponse(sample);
  const incomplete = JSON.stringify({
    ...JSON.parse(complete),
    experience: [],
    education: [],
    projects: [],
    unplaced: [],
  });
  const signal = new AbortController().signal;
  let calls = 0;
  const recover = createAnalyzer(extractText, async () => {
    calls++;
    return calls === 1 ? incomplete : complete;
  });
  const result = await recover(pdf, signal, () => {});
  assert.equal(result.cv.Experience[0]?.values.Company, "Map Studio");
  assert.equal(result.cv.Education[0]?.values.School, sample.school);
  assert.equal(result.cv.Projects[0]?.values.Description, sample.description);
  assert.deepEqual(result.pending, []);
  assert.equal(calls, 2);

  calls = 0;
  const missing = createAnalyzer(extractText, async () => {
    calls++;
    return incomplete;
  });
  await assert.rejects(missing(pdf, signal, () => {}), { message: "invalid_analysis" });
  assert.equal(calls, 2);

  calls = 0;
  const ready = createAnalyzer(extractText, async () => {
    calls++;
    return complete;
  });
  await ready(pdf, signal, () => {});
  assert.equal(calls, 1);
});

test("malformed model output gets one retry while a non-CV classification is final", async () => {
  const sample = samples[0];
  assert.ok(sample);
  const pdf = await readFile(new URL(`../fixtures/${sample.file}`, import.meta.url));
  const complete = modelResponse(sample);
  const signal = new AbortController().signal;
  let calls = 0;
  const recover = createAnalyzer(extractText, async () => (++calls === 1 ? "" : complete));
  const result = await recover(pdf, signal, () => {});
  assert.equal(result.cv.Education[0]?.values.School, sample.school);
  assert.equal(calls, 2);

  calls = 0;
  const reject = createAnalyzer(extractText, async () => {
    calls++;
    return JSON.stringify({ ...JSON.parse(complete), documentType: "job_description" });
  });
  await assert.rejects(reject(pdf, signal, () => {}), { message: "job_description" });
  assert.equal(calls, 1);
});

const databaseUrl = process.env.TEST_DATABASE_URL;

test("upload and persist PDF CVs", { skip: databaseUrl ? false : "Set TEST_DATABASE_URL" }, async (t) => {
  process.env.DATABASE_URL = databaseUrl;
  const { pool, checkDatabase } = await import("../../src/db/pool.ts");
  const { saveAnalysis } = await import("../../src/modules/analysis/analysis.repository.ts");
  t.after(() => pool.end());

  for (const sample of samples) {
    await t.test(sample.file, async (t) => {
      const pdf = await readFile(new URL(`../fixtures/${sample.file}`, import.meta.url));
      let modelInput = "";
      const analyzePdf = createAnalyzer(extractText, async (input) => {
        modelInput = input;
        return modelResponse(sample);
      });
      const app = createApp({ checkDatabase, analyzePdf, saveAnalysis });
      const server = app.listen(0, "127.0.0.1");
      t.after(() => server.close());
      await once(server, "listening");
      const address = server.address();
      assert.ok(address && typeof address === "object");
      const response = await fetch(`http://127.0.0.1:${address.port}/api/analyses`, {
        method: "POST",
        headers: { "Content-Type": "application/pdf" },
        body: new Uint8Array(pdf),
      });
      assert.equal(response.status, 201);
      const { id, ...analysis } = (await response.json()) as Analysis & { id: string };
      t.after(async () => {
        await pool.query("DELETE FROM cv_analyses WHERE id = $1", [id]);
      });

      assert.ok(modelInput.includes(sample.name));
      assert.ok(modelInput.includes(sample.summary));
      assert.equal(analysis.pages, 1);
      assert.deepEqual(analysis.pending, []);
      const { cv } = analysis;
      assert.equal(cv.Contact[0]?.values.Email, sample.email);
      assert.equal(cv.Summary[0]?.values.Summary, sample.summary);
      assert.deepEqual(cv.layout[0], { id: "Summary", title: sample.heading, hidden: false });
      assert.equal(cv.Education[0]?.values.School, sample.school);
      assert.deepEqual(cv.Skills.map((row) => row.values.Skill), sample.skills);
      assert.equal(cv.Projects[0]?.values.Description, sample.description);
      assert.equal(cv.Experience.length, sample.experience.length);
      if (sample.experience.length) {
        assert.equal(cv.Experience[0]?.values["Job title"], "Product Designer");
        assert.equal(cv.Experience[0]?.values.Location, "");
        assert.equal(cv.Experience[0]?.values["Start date"], "Apr 2021");
        assert.equal(cv.Experience[0]?.values["End date"], "May 2024");
        assert.equal(cv.Experience[0]?.values.Description, "Improved the city route planner.");
      }

      const saved = await pool.query("SELECT result, pdf_bytes FROM cv_analyses WHERE id = $1", [id]);
      assert.deepEqual(saved.rows, [{ result: analysis, pdf_bytes: pdf.length }]);
    });
  }
});
