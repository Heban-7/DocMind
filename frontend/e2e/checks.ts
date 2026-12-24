import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { WCAG_TAGS } from "./pages";

/** Where the screenshots go. */
export const SHOTS = "e2e-screenshots";

export async function open(page: Page, path: string, size: { width: number; height: number }, theme: "dark" | "light" = "dark") {
  await page.setViewportSize(size);
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.addInitScript((t) => window.localStorage.setItem("docmind-theme", t), theme);
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

/** How far the page can be scrolled sideways, in pixels. */
export const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** One line per rule broken, with the first few elements that break it. */
export async function violations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return result.violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes.length} element(s), e.g. ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(" "))
        .join(" | ")}`,
  );
}
