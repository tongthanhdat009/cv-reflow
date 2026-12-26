import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

export async function checkScreen(page: Page, screen: string) {
  await testLayout(page, screen);
  const scan = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  const failures = scan.violations.flatMap(({ nodes }) =>
    nodes.map((node) => `${node.target.join(" ")}: ${node.failureSummary}`),
  );
  for (const { nodes } of scan.passes) {
    for (const node of nodes) {
      const ratio = node.any[0]?.data?.contrastRatio;
      if (typeof ratio === "number" && ratio < 4.5)
        failures.push(`${node.target.join(" ")}: ${ratio}:1`);
    }
  }
  if (scan.incomplete.length) {
    await test.info().attach(`${screen} contrast for manual review`, {
      contentType: "application/json",
      body: JSON.stringify(scan.incomplete),
    });
  }
  expect.soft(failures, `${screen} text contrast`).toEqual([]);
}

async function testLayout(page: Page, screen: string) {
  const layout = await page.evaluate(async () => {
    await document.fonts.ready;
    const root = document.querySelector("dialog[open]") ?? document;
    const small: string[] = [];
    const controls = root.querySelectorAll<HTMLElement>(
      "button, input, select, textarea, summary, a[href], [role=button], [contenteditable=true]",
    );
    for (const control of controls) {
      if (control.closest("[inert]") || !control.checkVisibility({ visibilityProperty: true }))
        continue;
      const target = control.matches("input[type=checkbox],input[type=radio]")
        ? (control.closest("label") ?? control)
        : control;
      const { width, height } = target.getBoundingClientRect();
      if (width >= 44 && height >= 44) continue;
      const name =
        control.ariaLabel || control.textContent?.trim() || control.outerHTML.slice(0, 80);
      small.push(`${name} (${width} × ${height})`);
    }
    const html = document.documentElement;
    return { small, overflow: html.scrollWidth - html.clientWidth };
  });
  expect.soft(layout.overflow, `${screen} horizontal overflow`).toBe(0);
  expect.soft(layout.small, `${screen} targets under 44px`).toEqual([]);
}
