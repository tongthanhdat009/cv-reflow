import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { CV } from "../src/cv/model";
import { checkScreen } from "./accessibility";

const cv: CV = {
  Contact: [{ id: "contact", values: { "Full name": "Nguyễn Minh An", Email: "an@example.com" } }],
  Summary: [{ id: "summary", values: { Summary: "Sinh viên công nghệ thông tin." } }],
  Experience: [],
  Education: [{ id: "school", values: { School: "Đại học Mẫu", "Year or period": "2022 - 2026" } }],
  Skills: [
    { id: "ts", values: { Skill: "TypeScript" } },
    { id: "react", values: { Skill: "React" } },
  ],
  Projects: [
    { id: "map", values: { "Project name": "Bản đồ số", Description: "Hiển thị tuyến xe buýt." } },
  ],
  layout: [
    { id: "Summary", title: "Tóm tắt", hidden: false },
    { id: "Experience", title: "Experience", hidden: true },
    { id: "Education", title: "Học vấn", hidden: false },
    { id: "Skills", title: "Kỹ năng", hidden: false },
    { id: "Projects", title: "Dự án", hidden: false },
  ],
};

async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 50; i++) {
    if (await target.evaluate((element) => element === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

async function openSampleDate(page: Page) {
  await page
    .getByRole("region", { name: "How it works" })
    .getByRole("button", { name: "Try a sample CV" })
    .click();
  await page.getByRole("button", { name: "Check date" }).click();
}

test("upload, review, edit, restore and download a Vietnamese CV", async ({ page }) => {
  const file = resolve("../backend/tests/fixtures/student-vi.pdf");
  const pdf = await readFile(file);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.route("**/api/analyses", async (route) => {
    const request = route.request();
    expect(request.method()).toBe("POST");
    expect(request.headers()["content-type"]).toBe("application/pdf");
    expect(request.headers().accept).toBe("application/x-ndjson");
    expect(request.postDataBuffer()?.equals(pdf)).toBe(true);
    const data = { id: crypto.randomUUID(), cv, pages: 1, pending: [] };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: [
        { type: "stage", stage: "analyze" },
        { type: "result", data },
      ]
        .map((event) => `${JSON.stringify(event)}\n`)
        .join(""),
    });
  });
  await page.goto("/");
  await expect(button("Choose PDF")).toBeVisible();
  const companies = page.getByRole("region", { name: "Our users have been hired at" });
  await expect(companies.getByRole("img")).toHaveCount(8);
  await expect(companies).toBeVisible();
  await expect(companies.getByRole("img", { name: "Airbnb" })).toBeVisible();
  await checkScreen(page, "Upload");
  await tabTo(page, button("Choose PDF"));
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 5000 }),
    button("Choose PDF").press("Enter"),
  ]);
  await chooser.setFiles(file);
  await expect(page.getByRole("heading", { name: "Review your CV" })).toBeFocused();
  await expect(page.getByRole("button", { name: /Học vấn.*Đại học Mẫu/ })).toBeVisible();
  await checkScreen(page, "Review");
  await tabTo(page, button("Continue to edit"));
  await page.keyboard.press("Enter");
  const editor = page.getByRole("textbox", { name: "CV document" });
  await expect(editor).toContainText("Nguyễn Minh An");
  const sections = page.getByRole("navigation", { name: "CV sections" });
  await expect(sections.getByRole("button", { name: /^Tóm tắt/ })).toBeInViewport();
  await expect(sections.getByRole("button", { name: /^Học vấn/ })).toBeInViewport();
  await expect(sections.getByRole("button", { name: /^Experience/ })).toHaveCount(0);
  await checkScreen(page, "Write");
  await tabTo(page, button("Fields"));
  await page.keyboard.press("Enter");
  const fullName = page.getByRole("textbox", { name: "Full name" });
  await expect(fullName).toBeFocused();
  const sectionEditor = page.getByRole("region", { name: "Section editor" });
  const navBox = await sections.boundingBox();
  const editorBox = await sectionEditor.boundingBox();
  if (!navBox || !editorBox) throw new Error("Section list and editor must both be visible");
  if (test.info().project.use.isMobile) {
    expect(navBox.y + navBox.height).toBeLessThanOrEqual(editorBox.y);
  } else {
    expect(navBox.x + navBox.width).toBeLessThanOrEqual(editorBox.x);
  }
  await page.keyboard.press("Tab");
  const role = page.getByRole("textbox", { name: "Role title" });
  await expect(role).toBeFocused();
  await page.keyboard.insertText("Kỹ sư phần mềm");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  if (!test.info().project.use.isMobile)
    await expect(button("Choose a field on page 1")).toBeEnabled();
  await checkScreen(page, "Fields");
  await page.reload();
  await expect(editor).toContainText("Kỹ sư phần mềm");
  await page.getByRole("link", { name: "CV Reflow home" }).click();
  await page.getByRole("main").getByRole("button", { name: "Resume draft" }).click();
  await expect(editor).toContainText("Kỹ sư phần mềm");
  await tabTo(page, button("Preview PDF"));
  await page.keyboard.press("Enter");
  await expect(button("Download PDF")).toBeEnabled();
  await checkScreen(page, "Export");
  await tabTo(page, button("Download PDF"));
  const download = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  const output = await download;
  expect(output.suggestedFilename()).toBe("student-vi-CV.pdf");
  const task = getDocument({ data: new Uint8Array(await readFile(await output.path())) });
  try {
    const document = await task.promise;
    const firstPage = await document.getPage(1);
    const { items } = await firstPage.getTextContent();
    const text = items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .normalize("NFC");
    expect(text).toContain("Nguyễn Minh An");
    expect(text).toContain("Kỹ sư phần mềm");
    expect(text).toContain("Đại học Mẫu");
    expect(text).toContain("Hiển thị tuyến xe buýt.");
  } finally {
    await task.destroy();
  }
});

test("reach editor controls and return from dialogs by keyboard", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await openSampleDate(page);
  await button("Write").click();
  const editor = page.getByRole("textbox", { name: "CV document" });
  await expect(editor).toBeVisible();
  await tabTo(page, button("Manage sections"));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Manage sections" })).toBeVisible();
  await checkScreen(page, "Sections");
  await page.keyboard.press("Escape");
  await expect(button("Manage sections")).toBeFocused();
  if (test.info().project.use.isMobile) {
    const alignment = page.getByRole("combobox", { name: "Text alignment" });
    await tabTo(page, alignment);
    await page.keyboard.press("ArrowDown");
    await expect(alignment).toHaveValue("center");
    await expect(alignment).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(alignment).toHaveValue("right");
    await expect(alignment).toBeFocused();
    await editor.focus();
    await page.keyboard.press("Control+a");
    await expect(alignment).toHaveValue("mixed");
    await alignment.selectOption("left");
    await expect(alignment).toHaveValue("left");
    await editor.focus();
    await page.keyboard.press("Control+Home");
  }
  await tabTo(page, button("Bold"));
  await page.keyboard.press("Space");
  await expect(editor).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button("Edit contact details")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Email", exact: true })).toBeFocused();
  if (test.info().project.use.isMobile) {
    const sections = page.getByRole("navigation", { name: "CV sections" });
    const experience = sections.getByRole("button", { name: /^Experience/ });
    await sections.getByRole("button", { name: "Summary" }).focus();
    await page.keyboard.press("Tab");
    await expect(experience).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(experience).toHaveAttribute("aria-pressed", "true");
    await expect(button("Edit Job title in document")).toBeFocused();
    const education = sections.getByRole("button", { name: /^Education/ });
    await education.tap();
    await expect(education).toHaveAttribute("aria-pressed", "true");
    await expect(button("Edit School in document")).toBeFocused();
  }
});

test("navigate templates and the date picker by keyboard", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  const classic = button("Preview Classic template for Product Designer");
  await tabTo(page, classic);
  await page.keyboard.press("ArrowRight");
  const atlas = button("Preview Atlas template for Software Engineer");
  await expect(atlas).toBeFocused();
  await expect(atlas).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Template preview" })).toBeVisible();
  await checkScreen(page, "Template");
  await page.keyboard.press("Escape");
  await expect(atlas).toBeFocused();
  await openSampleDate(page);
  const endDate = page.getByRole("textbox", { name: "End date", exact: true });
  await expect(endDate).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button("Choose end date")).toBeFocused();
  await page.keyboard.press("Enter");
  const calendar = page.getByRole("group", { name: "End date calendar" });
  await expect(calendar).toBeVisible();
  await checkScreen(page, "Calendar");
  await page.keyboard.press("Escape");
  await expect(button("Choose end date")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(endDate).toBeFocused();
  await page.keyboard.insertText("May 2024");
  await page.keyboard.press("Tab");
  await expect(button("Preview PDF")).toBeEnabled();
  await button("Layout").click();
  await checkScreen(page, "Layout");
  if (test.info().project.use.isMobile) await button("Page").click();
  const sheet = button("Choose a field on page 1");
  await expect(sheet).toBeEnabled();
  await sheet.press("Enter");
  await expect(page.getByRole("dialog", { name: "Choose a field" })).toBeVisible();
  await checkScreen(page, "Pick field");
  await tabTo(page, button("Edit Contact · Email"));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Email", exact: true })).toBeFocused();
  const name = page.getByTitle("Edit Contact · Full name", { exact: true });
  if (test.info().project.use.isMobile) {
    await button("Page").click();
    await name.tap();
    await button("Edit Contact · Full name").tap();
  } else {
    await name.click({ position: { x: 12, y: 2 } });
    await expect(page.getByRole("textbox", { name: "Full name" })).toBeFocused();
    const bottom = await name.evaluate((element) => element.getBoundingClientRect().height - 1);
    await name.click({ position: { x: 12, y: bottom } });
    const choices = page.getByRole("dialog", { name: "Choose a field" });
    await expect(choices.getByRole("button", { name: "Edit Contact · Location" })).toBeVisible();
    await button("Edit Contact · Full name").click();
  }
  await expect(page.getByRole("textbox", { name: "Full name" })).toBeFocused();
});
