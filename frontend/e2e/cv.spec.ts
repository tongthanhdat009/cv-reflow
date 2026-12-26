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

function sectionTrigger(root: Page | Locator) {
  return root.getByRole("button", { name: /^Choose section/ });
}

async function expectNoSectionControls(page: Page) {
  await expect(page.getByRole("navigation", { name: "CV sections" })).toBeHidden();
  await expect(sectionTrigger(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Manage sections" })).toBeHidden();
}

async function setMobileKeyboard(page: Page, open: boolean) {
  await page.evaluate((open) => {
    const viewport = window.visualViewport;
    if (!viewport) throw new Error("Visual viewport required");
    if (open) Object.defineProperty(viewport, "height", { configurable: true, value: 360 });
    else Reflect.deleteProperty(viewport, "height");
    viewport.dispatchEvent(new Event("resize"));
  }, open);
}

test("upload, review, edit, restore and download a Vietnamese CV", async ({ page, isMobile }) => {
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
  const nav = page.getByRole("navigation", { name: "CV sections" });
  if (isMobile) await expectNoSectionControls(page);
  else await expect(nav).toBeVisible();
  await checkScreen(page, "Write");
  await tabTo(page, button("Fields"));
  await page.keyboard.press("Enter");
  const fullName = page.getByRole("textbox", { name: "Full name" });
  await expect(fullName).toBeFocused();
  const sectionEditor = page.getByRole("region", { name: "Section editor" });
  if (isMobile) {
    await expect(nav).toBeHidden();
    await expect(sectionTrigger(sectionEditor.getByRole("heading"))).toBeInViewport();
    await expect(button("Manage sections")).toBeHidden();
  } else {
    await expect(sectionTrigger(page)).toBeHidden();
    const navBox = await nav.boundingBox();
    const editorBox = await sectionEditor.boundingBox();
    if (!navBox || !editorBox) throw new Error("Section list and editor must both be visible");
    expect(navBox.x + navBox.width).toBeLessThanOrEqual(editorBox.x);
  }
  await page.keyboard.press("Tab");
  const role = page.getByRole("textbox", { name: "Role title" });
  await expect(role).toBeFocused();
  await page.keyboard.insertText("Kỹ sư phần mềm");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  if (!isMobile) await expect(button("Choose a field on page 1")).toBeEnabled();
  await checkScreen(page, "Fields");
  const sections = isMobile ? page.getByRole("dialog", { name: "CV sections" }) : nav;
  if (isMobile) await sectionTrigger(page).tap();
  await expect(sections.getByRole("button", { name: /^Tóm tắt/ })).toBeInViewport();
  await expect(sections.getByRole("button", { name: /^Học vấn/ })).toBeInViewport();
  await expect(sections.getByRole("button", { name: /^Experience/ })).toHaveCount(0);
  if (isMobile) {
    await page.keyboard.press("Escape");
    await expect(sections).toBeHidden();
    await expect(sectionTrigger(page)).toBeFocused();
  }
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

test("reach editor controls and return from dialogs by keyboard", async ({ page, isMobile }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  if (isMobile) await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openSampleDate(page);
  const editor = page.getByRole("textbox", { name: "CV document" });
  const picker = page.getByRole("dialog", { name: "CV sections" });
  if (isMobile) {
    await tabTo(page, sectionTrigger(page));
    await page.keyboard.press("Enter");
    await expect(picker).toBeVisible();
    await checkScreen(page, "CV sections");
    await tabTo(page, picker.getByRole("button", { name: "Manage sections" }));
  } else {
    await button("Write").click();
    await expect(editor).toBeVisible();
    await tabTo(page, button("Manage sections"));
  }
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Manage sections" })).toBeVisible();
  await expect(picker).toBeHidden();
  await checkScreen(page, "Sections");
  await page.keyboard.press("Escape");
  await expect(isMobile ? sectionTrigger(page) : button("Manage sections")).toBeFocused();
  if (isMobile) {
    await page.keyboard.press("Enter");
    await picker.getByRole("button", { name: "Summary" }).tap();
    await expect(button("Edit Summary in document")).toBeFocused();
    await button("Write").tap();
    await expect(editor.getByText(/Product designer working/)).toBeInViewport();
    const workspace = page.getByRole("region", { name: "Document workspace" });
    await expect.poll(async () => (await workspace.boundingBox())?.height).toBeGreaterThan(640 / 2);
    const more = button("More formatting");
    await tabTo(page, more);
    await page.keyboard.press("Enter");
    await expect(more).toHaveAttribute("aria-expanded", "true");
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
    await alignment.press("Escape");
    await expect(more).toBeFocused();
    await expect(alignment).toBeHidden();
    await editor.focus();
    await page.keyboard.press("Control+Home");
  }
  await tabTo(page, button("Bold"));
  await page.keyboard.press("Space");
  await expect(editor).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /^Edit contact details/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Email", exact: true })).toBeFocused();
  if (isMobile) {
    await sectionTrigger(page).tap();
    const experience = picker.getByRole("button", { name: /^Experience/ });
    await tabTo(page, picker.getByRole("button", { name: "Summary" }));
    await page.keyboard.press("Tab");
    await expect(experience).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(picker).toBeHidden();
    await expect(button("Edit Job title in document")).toBeFocused();
    await sectionTrigger(page).tap();
    await expect(experience).toHaveAttribute("aria-pressed", "true");
    await picker.getByRole("button", { name: /^Education/ }).tap();
    await expect(picker).toBeHidden();
    await expect(button("Edit School in document")).toBeFocused();
    await expect(sectionTrigger(page)).toHaveText("Education");
  }
});

test("manage sections from the Fields heading without losing entries", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Mobile section picker");
  await page.setViewportSize({ width: 452, height: 840 });
  await page.goto("/");
  await openSampleDate(page);
  const trigger = sectionTrigger(page);
  const picker = page.getByRole("dialog", { name: "CV sections" });
  const manager = page.getByRole("dialog", { name: "Manage sections" });
  const action = (name: string) => manager.getByRole("button", { name, exact: true });
  const manage = () => picker.getByRole("button", { name: "Manage sections" }).tap();
  const title = page.getByRole("textbox", { name: "Title", exact: true });

  await setMobileKeyboard(page, true);
  await page.getByRole("button", { name: "Hide keyboard" }).tap();
  await setMobileKeyboard(page, false);
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");
  await manage();
  await action("Add Certifications").tap();
  await action("Apply").tap();
  await expect(trigger).toHaveText("Certifications");
  await expect(title).toBeFocused();
  await title.fill("Aptis ESOL General");

  await trigger.tap();
  await manage();
  await action("Move Certifications up").tap();
  await manager.getByRole("textbox", { name: "Section name · Certifications" }).fill("Certificates");
  await action("Apply").tap();
  await expect(trigger).toHaveText("Certificates");
  await trigger.tap();
  await expect(picker.getByRole("button")).toContainText(["Certificates", "Projects"]);
  await manage();
  await action("Hide Certificates").tap();
  await action("Apply").tap();
  await expect(trigger).toHaveText("Contact");
  await trigger.tap();
  await expect(picker.getByRole("button", { name: "Certificates" })).toHaveCount(0);
  await manage();
  await action("Show Certificates").tap();
  await action("Apply").tap();
  await trigger.tap();
  await picker.getByRole("button", { name: "Certificates" }).tap();
  await expect(title).toHaveValue("Aptis ESOL General");

  await trigger.tap();
  await expect(picker).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 840 });
  await expect(picker).toBeHidden();
  const nav = page.getByRole("navigation", { name: "CV sections" });
  await expect(nav.getByRole("button", { name: /^Certificates/ })).toBeFocused();
});

test("keep the selected project visible and preview reachable with formatting open", async ({ page, isMobile }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await openSampleDate(page);
  await page.getByRole("textbox", { name: "End date", exact: true }).fill("May 2024");
  const sections = page.getByRole(isMobile ? "dialog" : "navigation", { name: "CV sections" });
  const editor = page.getByRole("textbox", { name: "CV document" });
  if (isMobile) {
    await button("Write").tap();
    await expect(editor).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole("button", { name: /^Edit dates.*May 2024/ })).toBeInViewport({ ratio: 1 });
    const summary = editor.getByText(/^Product designer working/);
    await summary.dblclick({ position: { x: 20, y: 10 } });
    await button("Bold").tap();
    await expect(editor.locator("strong").filter({ hasText: "Product" })).toBeVisible();
    await button("Fields").tap();
    await sectionTrigger(page).tap();
  }
  await sections.getByRole("button", { name: /^Projects/ }).click();
  const project = page.getByRole("textbox", { name: "Project name", exact: true });
  await expect(project).toBeFocused();
  const name = "Transit map";
  await project.fill(name);
  await button("Write").click();
  await expect(editor).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const title = editor.getByText(name, { exact: true });
  await expect(title).toBeInViewport({ ratio: 1 });
  if (isMobile) {
    await button("More formatting").tap();
    await expect(title).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 667, height: 375 });
    await expect(button("More formatting")).toHaveAttribute("aria-expanded", "true");
    const workspace = page.getByRole("region", { name: "Document workspace" });
    await expect.poll(async () => (await workspace.boundingBox())?.height).toBeGreaterThan(150);
    await expect(title).toBeInViewport({ ratio: 1 });
    await editor.focus();
    await page.keyboard.insertText("New ");
    await expect(editor.getByText("New Transit map")).toBeVisible();
    await expect(editor).toContainText("Product designer working");
    for (const tab of ["Write", "Fields", "Page", "Layout"]) await button(tab).tap({ trial: true });
    await button("Preview PDF").tap();
  } else {
    await button("Preview PDF").click();
  }
  await expect(button("Download PDF")).toBeEnabled();
  await expect(button("Download PDF")).toBeInViewport({ ratio: 1 });
});

test("keep a direct edit visible after dismissing the keyboard and rotating", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Touch keyboard on mobile");
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await openSampleDate(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Write").tap();
  await page.addStyleTag({ content: "html { font-size: 20px }" });
  await expect(button("More formatting")).toBeInViewport({ ratio: 1 });
  await button("More formatting").tap();
  await expect(page.getByRole("combobox", { name: "Selected text font" })).toBeVisible();
  await button("More formatting").tap();
  const editor = page.getByRole("textbox", { name: "CV document" });
  await editor.getByText(/^Mapped accessible/).dblclick({ position: { x: 20, y: 10 } });
  await setMobileKeyboard(page, true);
  await expect(button("Hide keyboard")).toBeInViewport({ ratio: 1 });
  await page.keyboard.insertText("Reviewed");
  await button("Hide keyboard").tap();
  await setMobileKeyboard(page, false);
  await expect(editor).not.toBeFocused();
  await page.setViewportSize({ width: 640, height: 360 });
  await expect(editor.getByText(/^Reviewed accessible/)).toBeInViewport({ ratio: 1 });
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
  if (test.info().project.use.isMobile) {
    await expectNoSectionControls(page);
    await button("Page").click();
    await expectNoSectionControls(page);
  }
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
