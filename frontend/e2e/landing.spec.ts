import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "no-preference" });
test.describe.configure({ timeout: 45000 });

test("cycle through the featured CVs and scroll the company logos", async ({ page }) => {
  await page.goto("/");
  const sage = page.getByRole("button", { name: "Show Sage in front" });
  await sage.scrollIntoViewIfNeeded();
  await expect(sage).toHaveAttribute("aria-pressed", "true");
  for (const title of ["Studio", "Atlas", "Sage"]) {
    const slide = page.getByRole("button", { name: `Show ${title} in front` });
    await expect(slide).toHaveAttribute("aria-pressed", "true", { timeout: 9000 });
  }

  const companies = page.getByRole("region", { name: "Our users have been hired at" });
  await companies.scrollIntoViewIfNeeded();
  const logos = companies.getByRole("img");
  await expect(companies.getByText("Sample placements")).toBeHidden();
  await expect(companies.getByRole("button")).toHaveCount(0);
  await expect(logos).toHaveCount(8);
  await expect
    .poll(() =>
      logos.evaluateAll((images) =>
        images.every((image) => image instanceof HTMLImageElement && image.naturalWidth > 0),
      ),
    )
    .toBe(true);
  const logoX = () => logos.first().evaluate((image) => image.getBoundingClientRect().x);
  const start = await logoX();
  await expect.poll(logoX).toBeLessThan(start - 3);
  if (!test.info().project.use.isMobile) {
    const rowCenter = await logos.first().evaluate((image) => {
      const rect = image.getBoundingClientRect();
      return { x: window.innerWidth / 2, y: rect.top + rect.height / 2 };
    });
    await page.mouse.move(rowCenter.x, rowCenter.y);
    await expect
      .poll(() =>
        companies.evaluate((element) =>
          element.getAnimations({ subtree: true }).some((motion) => motion.playState === "paused"),
        ),
      )
      .toBe(true);
    await page.mouse.move(0, 0);
    const resumed = await logoX();
    await expect.poll(logoX).toBeLessThan(resumed - 3);
  }
});

test("cycle through the workflow and collapse the selected step", async ({ page }) => {
  await page.goto("/");
  const workflow = page.getByRole("region", { name: "How it works" });
  await workflow.evaluate((element) => element.scrollIntoView({ block: "end" }));
  const scan = workflow.locator('[data-motion="scan"]');
  const scanY = () => scan.evaluate((line) => line.getBoundingClientRect().y);
  const start = await scanY();
  await expect.poll(scanY).toBeGreaterThan(start + 4);
  for (const title of [
    "Check the details",
    "Arrange your sections",
    "Download your CV",
    "Upload your PDF",
  ]) {
    const step = workflow.getByRole("button", { name: title });
    await expect(step).toHaveAttribute("aria-expanded", "true", { timeout: 9000 });
  }
  const arrange = workflow.getByRole("button", { name: "Arrange your sections" });
  await arrange.click();
  await expect(arrange).toHaveAttribute("aria-expanded", "true");
  await arrange.click();
  await expect(arrange).toHaveAttribute("aria-expanded", "false");
});

test("rotate testimonials and navigate them with the controls and arrow keys", async ({ page }) => {
  await page.goto("/");
  const stories = page.getByRole("region", { name: "What People Say" });
  await stories.scrollIntoViewIfNeeded();
  const mobile = test.info().project.use.isMobile;
  const cards = stories.getByRole("figure");
  const allCards = stories.getByRole("figure", { includeHidden: true });
  const first = allCards.filter({ hasText: "Maya Chen" });
  const second = allCards.filter({ hasText: mobile ? "Daniel Brooks" : "Noah Reed" });
  const third = allCards.filter({ hasText: mobile ? "Lena Nguyen" : "Grace Ellis" });
  await expect(cards).toHaveCount(mobile ? 1 : 3);
  await expect(allCards).toHaveCount(9);
  await expect(stories.getByText("Sample testimonials")).toBeHidden();
  await expect(first).toBeInViewport();
  await expect(second).toBeInViewport({ ratio: 0.99, timeout: 9000 });
  await expect(first).not.toBeInViewport();
  const next = stories.getByRole("button", { name: "Next testimonials" });
  await next.click();
  await expect(third).toBeInViewport({ ratio: 0.99 });
  await next.press("ArrowLeft");
  await expect(second).toBeInViewport({ ratio: 0.99 });
  await stories.getByRole("button", { name: /Show testimonial page 1 of/ }).click();
  await expect(first).toBeInViewport({ ratio: 0.99 });
  await cards.locator("img").evaluateAll((images) =>
    Promise.all(images.map((img) => (img as HTMLImageElement).decode())),
  );
  await expect(
    page.getByRole("heading", { name: "Take Control of Your Next Career Move" }),
  ).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Frequently asked questions" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
});
