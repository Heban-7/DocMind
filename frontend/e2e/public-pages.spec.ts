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

// Asking on the homepage turns the first screen into the conversation, and
// the scene below it shows its captions one at a time: check those states too.
for (const size of [WIDTHS[0], WIDTHS[2]]) {
  test(`homepage conversation at ${size.width} px`, async ({ page }) => {
    await open(page, "/", "light", size);
    await page.getByRole("button", { name: "How much did revenue grow?" }).click();

    const conversation = page.getByRole("group", { name: "Conversation" });
    await expect(conversation.getByText("Every figure matches its page")).toBeVisible();
    await expect(conversation.getByRole("button", { name: "Evidence 1, page 1" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-hit]")).toHaveText(["Revenue (ETB thousands)", "412,650"]);

    await conversation.getByRole("button", { name: "Evidence 2, page 2" }).click();
    await expect(page.locator("[data-hit]")).toHaveText(["Revenue", "351,980"]);
    const cell = page.locator("[data-hit]", { hasText: "351,980" });
    await expect(cell).toBeInViewport();
    // on a wide screen a line runs from the mark to the cell, ending at its corner
    const end = page.locator("circle");
    if (size.width > 860) {
      await expect
        .poll(async () => {
          const [dot, box] = [await end.boundingBox(), await cell.boundingBox()];
          return dot && box ? Math.round(Math.hypot(dot.x + dot.width / 2 - box.x - box.width, dot.y + dot.height / 2 - box.y - box.height)) : null;
        })
        .toBeLessThanOrEqual(3);
    } else {
      await expect(end).toBeHidden();
    }
    await page.screenshot({ path: `${SHOTS}/landing-conversation-${size.width}.png` });
    expect(await violations(page)).toEqual([]);

    await conversation.getByRole("button", { name: "Start over" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test(`homepage refinery at ${size.width} px`, async ({ page }) => {
    await open(page, "/", "light", size);
    const scrollThrough = (share: number) =>
      page.evaluate((at) => {
        const ride = document.getElementById("refinery")!;
        window.scrollTo(0, ride.offsetTop + at * (ride.offsetHeight - window.innerHeight));
      }, share);

    for (const [share, caption] of [
      [0.3, "It goes through the refinery."],
      [0.55, "Pages arrive as they are."],
      [0.76, "Every page goes through."],
      [0.98, "Figures come out in order."],
    ] as const) {
      await scrollThrough(share);
      await expect(page.getByRole("heading", { name: caption })).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/landing-refinery-${share * 100}-${size.width}.png` });
      expect(await violations(page)).toEqual([]);
    }

    await scrollThrough(0.3);
    await page.getByRole("button", { name: "Feed it a page" }).click();
    await expect(page.getByText("Revenue 2025, page 1, matched")).toBeVisible();
  });
}

test("homepage sends a question it has no answer to towards an account", async ({ page }) => {
  await open(page, "/", "light", WIDTHS[2]);
  await page.getByLabel("Your question").fill("What will the weather be?");
  await page.getByLabel("Your question").press("Enter");
  const conversation = page.getByRole("group", { name: "Conversation" });
  await expect(conversation.getByText("4 saved answers")).toBeVisible();
  await expect(conversation.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/login?mode=register");
});

// With motion on, the counting number and the swapping card texts must not push
// anything around, and a page that scrolls under a still mouse must not count
// as pointing at a bar.
test("homepage results stay still while they scroll past the mouse", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  const bars = page.getByRole("button", { name: /% right$/ });
  await expect(bars).toHaveCount(6);
  await bars.first().evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top - 1000, behavior: "instant" }));
  await page.mouse.move(1000, 420);
  await page.evaluate(() => {
    const panel = document.querySelector("[data-edge]")!;
    const seen = new Set<string>();
    Object.assign(window, { seen });
    const look = () => {
      const r = panel.getBoundingClientRect();
      seen.add([r.left, r.top + window.scrollY, r.width, r.height, document.body.scrollHeight].map(Math.round).join(" "));
      requestAnimationFrame(look);
    };
    look();
  });
  for (let i = 0; i < 24; i++) {
    await page.mouse.wheel(0, 45);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])).toHaveLength(1);
  await expect(bars.last()).toHaveAttribute("aria-pressed", "true");
});
