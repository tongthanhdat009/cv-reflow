import { emptyCV, entry, newDraft } from "./model.ts";

const summary =
  "Product designer working on public transport and wayfinding. I turn field research into tools for commuters.";
const description = "Tested a bus route planner with 24 daily commuters. Reworked the journey search.";
const studio = "Designed ticket screens and a shared library of 32 components.";

export async function sampleDraft() {
  const cv = emptyCV();
  cv.Contact = [
    entry({
      "Full name": "Trần Hà Lan",
      Location: "Đà Nẵng, Vietnam",
      Email: "lan@example.com",
      Phone: "090 123 4567",
    }),
  ];
  cv.Summary = [entry({ Summary: summary })];
  const first = entry({
    "Job title": "Product Designer",
    Company: "Đường Mây",
    "Start date": "Apr 2021",
    "End date": "May 2024",
    Description: description,
  });
  cv.Experience = [
    first,
    entry({
      "Job title": "UI Designer",
      Company: "Nếp Studio",
      "Start date": "Feb 2019",
      "End date": "Mar 2021",
      Description: studio,
    }),
  ];
  cv.Education = [
    entry({ School: "University of Đà Nẵng", Degree: "BA in Graphic Design", "Year or period": "2018" }),
  ];
  cv.Skills = ["Figma", "Prototyping", "User research", "Usability testing"].map((Skill) =>
    entry({ Skill }),
  );
  cv.Projects = [
    entry({
      "Project name": "Đà Nẵng by bus",
      Description: "Mapped accessible bus stops for visitors to the city.",
    }),
  ];
  const { buildPdf } = await import("../pdf/write.ts");
  const { file, pages } = await buildPdf(cv, true);
  first.values["End date"] = "";
  first.source = { page: 1, text: "Apr 2021 to May 2024", match: "to May 2024" };
  return newDraft("Lan-Tran.pdf", file, pages, cv);
}
