import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { PUBLIC_PAGES, THEMES, WCAG_TAGS, WIDTHS } from "./pages";

const SHOTS = "e2e-screenshots";

async function open(page: Page, path: string, theme: string, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: theme === "dark" ? "dark" : "light", reducedMotion: "reduce" });
  await page.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

/** One line per rule broken, with the first few elements that break it. */
async function violations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return result.violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes.length} element(s), e.g. ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(" "))
        .join(" | ")}`,
  );
}

for (const p of PUBLIC_PAGES) {
  for (const theme of THEMES) {
    for (const size of WIDTHS) {
      test(`${p.name} at ${size.width} px, ${theme}`, async ({ page }) => {
        await open(page, p.path, theme, size);

        const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(sideways, "the page should not scroll sideways").toBeLessThanOrEqual(0);

        // for a person to look at; there are no pixel baselines to compare against
        await page.screenshot({ path: `${SHOTS}/${p.name}-${size.width}-${theme}.png`, fullPage: true });

        expect(await violations(page)).toEqual([]);
      });
    }
  }
}

// The evidence for a mark opens docked beside the answer on a wide screen and
// over it on a phone: check both states as well.
for (const size of [WIDTHS[0], WIDTHS[2]]) {
  for (const theme of THEMES) {
    test(`demo evidence open at ${size.width} px, ${theme}`, async ({ page }) => {
      await open(page, "/demo", theme, size);
      await page
        .locator("main")
        .getByRole("button", { name: /^Evidence 2, page/ })
        .first()
        .click();
      await expect(page.getByText(/matched on this page/).first()).toBeVisible();
      // the page is drawn, with its box on it
      await expect(page.locator(".react-pdf__Page canvas").first()).toBeVisible({ timeout: 20_000 });
      await expect(page.locator(".document-page [data-evidence-box]").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `${SHOTS}/demo-evidence-${size.width}-${theme}.png` });
      expect(await violations(page)).toEqual([]);
    });
  }
}

test("landing marks switch the page shown", async ({ page }) => {
  await open(page, "/", "light", WIDTHS[2]);
  const figure = page.locator("figure").first();
  await expect(figure.getByText("Evidence 1, page 1 of 4")).toBeVisible();
  await figure.getByRole("button", { name: /^Evidence 2, page 2/ }).click();
  await expect(figure.getByText("Evidence 2, page 2 of 4")).toBeVisible();
  await expect(figure.getByRole("button", { name: /^Evidence 2, page 2/ })).toHaveAttribute("aria-pressed", "true");
});
