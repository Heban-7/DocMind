import { expect, test, type Request } from "@playwright/test";

import { PUBLIC_PAGES } from "./pages";

// What a first visit may download, compressed as served: the whole page, and
// any one image. A stand-in for a Lighthouse run, which needs more set-up.
const PAGE_BUDGET = 1024 * 1024;
const IMAGE_BUDGET = 300 * 1024;

const kb = (n: number) => `${Math.round(n / 1024)} KB`;

for (const p of PUBLIC_PAGES) {
  test(`${p.name} downloads under ${kb(PAGE_BUDGET)}`, async ({ page }) => {
    const pending: Promise<{ url: string; bytes: number; type: string }>[] = [];
    page.on("requestfinished", (req: Request) => {
      pending.push(
        (async () => {
          const sizes = await req.sizes();
          const response = await req.response();
          return {
            url: req.url(),
            bytes: sizes.responseBodySize + sizes.responseHeadersSize,
            type: response?.headers()["content-type"] ?? "",
          };
        })(),
      );
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(p.path);
    await page.waitForLoadState("networkidle");
    // bring every lazy image into view
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    await page.waitForLoadState("networkidle");

    const files = await Promise.all(pending);
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    const heaviest = [...files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 5)
      .map((f) => `${kb(f.bytes)} ${new URL(f.url).pathname}`);
    test.info().annotations.push({ type: "weight", description: `${kb(total)} in ${files.length} files; heaviest: ${heaviest.join(", ")}` });

    const bigImages = files.filter((f) => f.type.startsWith("image/") && f.bytes > IMAGE_BUDGET).map((f) => `${kb(f.bytes)} ${f.url}`);
    expect(bigImages, `no image over ${kb(IMAGE_BUDGET)}`).toEqual([]);
    expect(total, `${kb(total)}; heaviest: ${heaviest.join(", ")}`).toBeLessThanOrEqual(PAGE_BUDGET);
  });
}
