import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyCV, entry } from "../src/cv/model.ts";
import type { Line } from "../src/cv/parse.ts";
import { descriptionLinks, restoreLinks, type SourceLinks } from "../src/pdf/links.ts";

function line(text: string): Line {
  return { text, page: 1, x: 0, right: 500, y: 20, height: 12 };
}

test("project links follow their descriptions across role-first titles and repeated imports", () => {
  const cv = emptyCV();
  const profile = line("GitHub");
  const degree = line("example.org/degree");
  const report = line("• Test report: Test report");
  const demo = line("• Live: Customer | Admin | example.org/code");
  const first = entry({ "Project name": "Store (QA)", Description: report.text });
  const second = entry({
    "Project name": "Dashboard",
    Description: demo.text,
    Link: "example.org/code",
  });
  cv.Projects = [first, second];
  const lines = [
    profile,
    line("PROJECTS"),
    line("QA / Store | 2024"),
    report,
    line("Dashboard / Developer | 2025"),
    demo,
    line("Education"),
    degree,
  ];
  const website = "https://github.com/example";
  const reportUrl = "https://example.org/report";
  const urls = ["https://example.org/shop", "https://example.org/admin", "https://example.org/code"];
  const links: SourceLinks = new Map([
    [profile, [{ text: "GitHub", uri: website }]],
    [report, [{ text: "Test report", uri: reportUrl }]],
    [demo, [...urls, "https://example.org/code"]],
    [degree, ["https://example.org/degree"]],
  ]);
  restoreLinks(cv, [lines], links);
  restoreLinks(cv, [lines], links);
  assert.equal(cv.Contact[0]?.values.Website, website);
  assert.equal(first.values.Link, reportUrl);
  assert.deepEqual(descriptionLinks(first), {
    inline: [{ start: report.text.lastIndexOf("Test report"), end: report.text.length, uri: reportUrl }],
    remaining: "",
  });
  assert.equal(second.values.Link, urls.join(" "));
  assert.deepEqual(second.linkLabels?.map(({ text }) => text), [
    "Customer",
    "Admin",
    "example.org/code",
  ]);
  assert.equal(descriptionLinks(second).remaining, "");
});

test("a project URL after an unrecognized title stays out of Contact and the previous project", () => {
  const cv = emptyCV();
  const title = line("Developer / Store Plus | 2025");
  const live = line("• Live: example.org/plus");
  const first = entry({ "Project name": "Store" });
  const second = entry({ "Project name": "Store Plus" });
  cv.Projects = [first, second];
  const unknown = line("example.org/other");
  const lines = [line("PROJECTS"), unknown, line("Store"), title, live];
  const url = "https://example.org/plus";
  restoreLinks(
    cv,
    [lines],
    new Map([
      [live, [url]],
      [unknown, ["https://example.org/other"]],
    ]),
  );
  assert.equal(cv.Contact[0]?.values.Website, undefined);
  assert.equal(first.values.Link, undefined);
  assert.equal(second.values.Link, url);
});

test("inline work links follow a unique description when the date source is ambiguous", () => {
  const cv = emptyCV();
  const body = line("• Created a dashboard for Mini App.");
  const job = entry({ "Job title": "Developer", Description: body.text });
  cv.Experience = [job];
  const uri = "https://example.org/app";
  restoreLinks(cv, [[line("Experience"), body]], new Map([[body, [{ text: "Mini App", uri }]]]));
  assert.deepEqual(job.linkLabels, [{ text: "Mini App", uri }]);
  assert.equal(descriptionLinks(job).remaining, "");
});

test("identical GitHub captions in the header and a project keep their own URLs", () => {
  const cv = emptyCV();
  cv.Contact = [entry({ Website: "GitHub" })];
  const profile = line("GitHub");
  const repo = line("GitHub");
  const project = entry({ "Project name": "App", Description: "GitHub" });
  cv.Projects = [project];
  const website = "https://github.com/example";
  const uri = `${website}/app`;
  const links: SourceLinks = new Map([
    [profile, [{ text: "GitHub", uri: website }]],
    [repo, [{ text: "GitHub", uri }]],
  ]);
  restoreLinks(cv, [[profile, line("Projects"), line("App"), repo]], links);
  assert.equal(cv.Contact[0]?.values.Website, website);
  assert.equal(project.values.Link, uri);
  assert.deepEqual(project.linkLabels, [{ text: "GitHub", uri }]);
});
