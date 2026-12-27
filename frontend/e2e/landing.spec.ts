import { expect, test } from "@playwright/test";

test("scroll the company logos and let readers take over the comparison", async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const companies = page.getByRole("region", { name: "Where will you apply next?" });
  const logos = companies.getByRole("img");
  await expect(logos).toHaveCount(8);
  await expect(logos.nth(1)).toBeInViewport({ ratio: 0.85 });
  await expect.poll(() => logos.evaluateAll((items) =>
    items.every((item) => item instanceof HTMLImageElement && item.naturalWidth > 0),
  )).toBe(true);
  const logoX = () => logos.first().evaluate((image) => image.getBoundingClientRect().x);
  const firstPosition = await logoX();
  await expect.poll(logoX).toBeLessThan(firstPosition - 3);

  const slider = page.getByRole("slider", { name: "Compare Classic and Signal layouts" });
  await slider.scrollIntoViewIfNeeded();
  const split = async () => Number(await slider.inputValue());
  await expect.poll(split).not.toBe(await split());
  if (isMobile) {
    await slider.tap({ position: { x: 48, y: 50 } });
  } else {
    await slider.hover();
    const paused = await split();
    await page.evaluate(() => new Promise<void>((resolve) => {
      let frames = 0;
      function check() {
        if (++frames === 12) resolve();
        else requestAnimationFrame(check);
      }
      requestAnimationFrame(check);
    }));
    expect(await split()).toBe(paused);
    const bounds = await slider.boundingBox();
    if (!bounds) throw new Error("Missing comparison slider");
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width * 0.25, bounds.y + bounds.height / 2, { steps: 6 });
    await page.mouse.up();
    expect(Math.abs((await split()) - 25)).toBeLessThan(4);
    await page.mouse.move(0, 0);
  }
  await expect.poll(split).not.toBe(await split());
});

test("compare layouts by keyboard and retrieve the sample PDF", async ({ page }) => {
  await page.goto("/");
  const comparison = page.getByRole("slider", { name: "Compare Classic and Signal layouts" });
  await comparison.press("Home");
  await expect(comparison).toHaveAttribute("aria-valuetext", "0% Classic, 100% Signal");
  await comparison.press("End");
  await expect(comparison).toHaveAttribute("aria-valuetext", "100% Classic, 0% Signal");
  const sample = page.getByRole("link", { name: "View sample PDF" });
  const url = await sample.getAttribute("href");
  if (!url) throw new Error("Missing sample PDF link");
  const pdf = await page.request.get(url);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("recover after choosing the wrong file at the bottom of the landing page", async ({ page }) => {
  await page.goto("/");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("contentinfo").getByRole("button", { name: "Upload a PDF" }).click(),
  ]);
  await chooser.setFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("Hello") });
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Choose a PDF file");
  await expect(alert).toBeInViewport({ ratio: 1 });
  const retry = page.getByRole("button", { name: "Choose another PDF" });
  await expect(retry).toBeFocused();
  await expect(retry).toBeInViewport();
});

test("navigate from the header to the gallery by keyboard", async ({ page, isMobile }) => {
  await page.goto("/");
  const firstLink = page.getByRole("navigation", { name: "Main" }).getByRole("button", {
    name: "Templates",
  });
  if (isMobile) {
    const menu = page.getByRole("button", { name: "Open menu" });
    await menu.press("Enter");
    await expect(firstLink).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await page.keyboard.press("Enter");
  } else {
    await firstLink.focus();
  }
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "CV templates" })).toBeFocused();
});

test("preview templates and return to the original card", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Browse templates" }).click();
  const classic = page.getByRole("button", { name: /Preview Classic template/ });
  await classic.click();
  const dialog = page.getByRole("dialog", { name: "Template preview" });
  await dialog.getByRole("button", { name: "Previous template" }).click();
  await expect(dialog.getByRole("heading", { name: "Quill" })).toBeVisible();
  await dialog.getByRole("button", { name: "Next template" }).click();
  await expect(dialog.getByRole("img", { name: /Classic example CV/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(classic).toBeFocused();
});

test("follow the sample from review to PDF export", async ({ page }) => {
  await page.goto("/");
  const guide = page.getByRole("region", { name: "How it works" });
  await expect(guide.getByText("Apr 2021 – May 2024")).toBeVisible();
  await guide.getByRole("button", { name: /Edit your CV/ }).click();
  await expect(guide.getByText("Product Designer")).toBeVisible();
  await guide.getByRole("button", { name: /Download your PDF/ }).click();
  await expect(guide.getByText("Lan-Tran-CV.pdf")).toBeVisible();
});

test("filter the gallery, preview a template and return to the privacy answer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Browse templates" }).click();
  const gallery = page.getByRole("region", { name: "CV templates" });
  const creative = gallery.getByRole("button", { name: "Creative" });
  await creative.click();
  await expect(creative).toHaveAttribute("aria-pressed", "true");
  await expect(gallery.getByRole("button", { name: /Preview Classic template/ })).toHaveCount(0);
  const studio = gallery.getByRole("button", { name: /Preview Studio template/ });
  await studio.click();
  await expect(page.getByRole("heading", { name: "Studio" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(studio).toBeFocused();
  await page.getByRole("contentinfo").getByRole("button", { name: "File privacy" }).click();
  await expect(page.getByText("What happens to my file?")).toBeFocused();
  await expect(page.getByText(/Our server reads your PDF/)).toBeVisible();
  await page.getByRole("button", { name: "Back to top" }).click();
  await expect(page.getByRole("button", { name: "Choose PDF", exact: true })).toBeFocused();
});

test("rotate the gallery when motion is enabled", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const templates = page.getByRole("region", { name: "CV templates" });
  await templates.scrollIntoViewIfNeeded();
  const second = templates.getByRole("button", { name: /Show template page 2 of/ });
  await expect(second).toHaveAttribute("aria-current", "page", { timeout: 9000 });
  await templates.getByRole("button", { name: /Show template page 1 of/ }).click();
  await expect(
    templates.getByRole("button", { name: /Preview Classic template/ }),
  ).toBeInViewport();
});
