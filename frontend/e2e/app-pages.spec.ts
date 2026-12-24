import { expect, test } from "@playwright/test";

import { API, APP_PAGES, mockApi, signIn, THREAD } from "./app-api";
import { open, sideways, violations, SHOTS } from "./checks";
import { THEMES, WIDTHS } from "./pages";

const PHONE = WIDTHS[0];
const WIDE = WIDTHS[2];

for (const p of APP_PAGES) {
  for (const theme of THEMES) {
    for (const size of [PHONE, WIDE]) {
      test(`${p.name} at ${size.width} px, ${theme}`, async ({ page }) => {
        await mockApi(page);
        await signIn(page);
        await open(page, p.path, size, theme);
        await expect(page.getByText(p.ready).first()).toBeVisible();
        expect(await sideways(page), "the page should not scroll sideways").toBeLessThanOrEqual(0);
        // the rail stays put and only the part beside it scrolls
        expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `${SHOTS}/app-${p.name}-${size.width}-${theme}.png` });
        expect(await violations(page)).toEqual([]);
      });
    }
  }
}

for (const size of [PHONE, WIDE]) {
  test(`chat evidence open at ${size.width} px`, async ({ page }) => {
    await mockApi(page);
    await signIn(page);
    await open(page, `/dashboard?thread=${THREAD}`, size);
    await page.getByRole("button", { name: /^Evidence 2, page/ }).first().click();
    await expect(page.getByText(/matched on this page/).first()).toBeVisible();
    await expect(page.locator(".react-pdf__Page canvas").first()).toBeVisible({ timeout: 20_000 });
    await expect(page.locator(".document-page [data-evidence-box]").first()).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/app-chat-evidence-${size.width}.png` });
    expect(await violations(page)).toEqual([]);
  });

  test(`choosing a model at ${size.width} px`, async ({ page }) => {
    await mockApi(page);
    await signIn(page);
    await open(page, "/dashboard", size);
    await page.getByRole("button", { name: /Change the model/ }).click();
    await page.getByRole("button", { name: /More models/ }).click();
    await expect(page.getByText("Needs an API key on the server")).toBeInViewport();
    await page.screenshot({ path: `${SHOTS}/app-models-${size.width}.png` });
    expect(await violations(page)).toEqual([]);
  });
}

test("a new chat starts with a report and its questions", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  await open(page, "/dashboard", WIDE);
  await page.locator("main").getByRole("button", { name: "sample-annual-report.pdf", exact: true }).click();
  await expect(page.getByRole("button", { name: "What was the profit for the year in 2025?" })).toBeVisible();
  await expect(page.getByLabel("Your question")).toBeVisible();
});

// A report's fields and pages are another page: the X at its top right, and the
// browser's Back, have to find the same conversation again.
for (const size of [PHONE, WIDE]) {
  test(`the X on a report's fields goes back to the conversation at ${size.width} px`, async ({ page }) => {
    await mockApi(page);
    await signIn(page);
    await open(page, "/dashboard", size);
    await page.locator("main").getByRole("button", { name: "sample-annual-report.pdf", exact: true }).click();
    await page.getByLabel("Your question").fill("What was revenue in 2025, and how much did it grow?");
    await page.keyboard.press("Enter");
    const answer = page.getByText("It grew from").first();
    await expect(answer).toBeVisible();
    // the model, time and cost are on the Usage page, not under the answer
    await expect(page.getByText(/^Details/)).toHaveCount(0);
    await expect(page.getByText("gpt-4o-mini")).toHaveCount(0);

    for (const way of ["X", "Back"]) {
      await page.getByRole("link", { name: "Fields and pages" }).click();
      await expect(page.getByText("Profit for the year").first()).toBeVisible();
      const close = page.getByRole("link", { name: "Close and go back to the chat" });
      await expect(close).toBeInViewport();
      if (way === "X") await page.screenshot({ path: `${SHOTS}/app-fields-close-${size.width}.png` });
      if (way === "X") await close.click();
      else await page.goBack();
      await expect(answer).toBeVisible();
      await expect(page).toHaveURL(/\/dashboard\?thread=/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("sample-annual-report.pdf");
      await expect(page.getByLabel("Your question")).toBeEnabled();
    }
  });
}

test("the X goes back to a report nobody has asked about yet", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  await open(page, "/dashboard", WIDE);
  await page.locator("main").getByRole("button", { name: "sample-annual-report.pdf", exact: true }).click();
  for (const link of ["Fields and pages", "Read the fields", "See how each page was read"]) {
    await page.getByRole("link", { name: link }).click();
    await page.getByRole("link", { name: "Close and go back to the chat" }).click();
    await expect(page.getByRole("button", { name: "What was the profit for the year in 2025?" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("sample-annual-report.pdf");
  }
});

test("the X goes back to Review when the report was opened from there", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  await open(page, "/review", WIDE);
  await page.getByRole("link", { name: "See page 2" }).click();
  await page.getByRole("link", { name: "Close and go back to Review" }).click();
  await expect(page).toHaveURL(/\/review$/);
});

test("signing in opens the chat", async ({ page }) => {
  await mockApi(page);
  await open(page, "/login", WIDE);
  await expect(page.getByRole("alert").filter({ hasText: "answering" })).toBeHidden();
  await page.getByLabel("Email address").fill("analyst@docmind.test");
  await page.getByLabel("Password", { exact: true }).fill("not-a-real-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("What do you want to know?")).toBeVisible();
});

test("the sign-in page only sends you to pages of this site", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  await open(page, "/login?redirect=//example.com/", WIDE);
  await expect(page).toHaveURL(/\/dashboard$/);
});

// With nothing listening on the API's port a request fails with the browser's
// own "Failed to fetch", which tells nobody what to do.
test("the sign-in page says when the server is off, and notices when it is back", async ({ page }) => {
  await page.route(`${API}/**`, (route) => route.abort("connectionrefused"));
  await open(page, "/login", PHONE);
  const notice = page.getByRole("alert").filter({ hasText: "DocMind's server isn't answering" });
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("uv run python run_dev.py");
  await page.getByLabel("Email address").fill("analyst@docmind.test");
  await page.getByLabel("Password", { exact: true }).fill("not-a-real-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Failed to fetch")).toHaveCount(0);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `${SHOTS}/login-server-off.png` });
  expect(await violations(page)).toEqual([]);

  await page.unrouteAll();
  await mockApi(page);
  await expect(notice).toBeHidden({ timeout: 10_000 });
});

test("a signed-in visitor waits for the server instead of signing in again", async ({ page }) => {
  await page.route(`${API}/**`, (route) => route.abort("connectionrefused"));
  await signIn(page);
  await open(page, "/dashboard", PHONE);
  await expect(page.getByRole("heading", { name: "DocMind's server isn't answering" })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.unrouteAll();
  await mockApi(page);
  await expect(page.getByText("What do you want to know?")).toBeVisible({ timeout: 10_000 });
});
