import { expect, test, type Page } from "@playwright/test";

import { API, DOC, fields, mockApi, reply, report, schema, signIn, streamed } from "./app-api";
import { open, sideways, violations, SHOTS } from "./checks";
import { WIDTHS } from "./pages";

/**
 * What happens between two states: an answer still being written, a report
 * still being read, a server that fails for a moment.
 */
const PHONE = WIDTHS[0];
const WIDE = WIDTHS[2];
const PDF = "public/demo/sample-annual-report.pdf";

const chooseReport = (page: Page) => page.locator("main").getByRole("button", { name: "sample-annual-report.pdf", exact: true }).click();
const ask = async (page: Page, question: string) => {
  await page.getByLabel("Your question").fill(question);
  await page.keyboard.press("Enter");
};

/** The report's status, changed by the test as the reading goes on. */
async function readingReport(page: Page) {
  const now = { ...report, status: "processing", stage: "reading", pages_done: 1, progress: 0.2, searchable: false } as Record<string, unknown>;
  const state = { now, off: false };
  await page.route(`${API}/documents/${DOC}`, (route) => (state.off ? route.abort("connectionrefused") : reply(route, state.now)));
  await page.route(`${API}/documents`, (route) => reply(route, { documents: [state.now] }));
  await page.route(`${API}/upload`, (route) => reply(route, state.now, 202));
  return state;
}

test("a new chat can be used while the last answer is still being written", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  let finish = () => {};
  const slow = new Promise<void>((done) => (finish = done));
  await page.route(`${API}/chat/stream`, async (route) => {
    if (/slow/.test(route.request().postData() || "")) {
      await slow;
      return streamed(route, "The slow answer.", null);
    }
    return streamed(route, "The quick answer.", null);
  });
  await open(page, "/dashboard", WIDE);
  await chooseReport(page);
  await ask(page, "A slow question?");
  await expect(page.getByText("A slow question?")).toBeVisible();
  const first = page.url();

  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.getByText("What do you want to know?")).toBeVisible();
  await chooseReport(page);
  await ask(page, "A quick question?");
  await expect(page.getByText("The quick answer.")).toBeVisible();

  finish();
  await page.waitForTimeout(500);
  await expect(page.getByText("The slow answer.")).toHaveCount(0); // it belongs to the other chat
  expect(first).toMatch(/\?thread=/);
});

test("an answer is still there after a look at another page", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  let finish = () => {};
  const slow = new Promise<void>((done) => (finish = done));
  await page.route(`${API}/chat/stream`, async (route) => {
    await slow;
    return streamed(route, "The slow answer.", null);
  });
  // the server saves a question together with its answer: until then its history is empty
  await page.route(`${API}/history/**`, (route) => reply(route, { thread_id: "t", document_id: DOC, document_info: report, messages: [] }));
  await open(page, "/dashboard", WIDE);
  await chooseReport(page);
  await ask(page, "A slow question?");
  await page.getByRole("link", { name: "Fields and pages" }).click();
  await expect(page.getByText("Profit for the year").first()).toBeVisible();
  finish();
  await page.getByRole("link", { name: "Close and go back to the chat" }).click();
  await expect(page.getByText("A slow question?")).toBeVisible();
  await expect(page.getByText("The slow answer.")).toBeVisible();
});

test("the same error is shown again after it was dismissed", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  await page.route(`${API}/chat/stream`, (route) => reply(route, { detail: "The monthly budget is used up." }, 402));
  await open(page, "/dashboard", WIDE);
  await chooseReport(page);
  const error = page.getByRole("alert").filter({ hasText: "The monthly budget is used up." });
  await ask(page, "What was revenue?");
  await expect(error).toBeVisible();
  await page.getByRole("button", { name: "Dismiss the error" }).click();
  await expect(error).toBeHidden();
  await ask(page, "What was profit?");
  await expect(error).toBeVisible();
});

for (const size of [PHONE, WIDE]) {
  test(`a report being read says so, and can be asked once its first pages are in, at ${size.width} px`, async ({ page }) => {
    await mockApi(page, { noReports: true });
    await signIn(page);
    await open(page, "/dashboard", size);
    await expect(page.getByText("Hand over the first report.")).toBeVisible();
    const state = await readingReport(page);
    await page.locator("main input[type=file]").first().setInputFiles(PDF);
    await expect(page.getByText("First look: page 1 of 4").first()).toBeVisible();

    await ask(page, "What was revenue?");
    await expect(page.getByText(/is still being read, so there is nothing to search in it yet/)).toBeVisible();
    await expect(page.getByText(/You have not uploaded a document yet/)).toHaveCount(0);

    state.now = { ...state.now, pages_done: 3, progress: 0.7, searchable: true };
    await expect(page.getByText(/You can already ask about it/)).toBeVisible();
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${SHOTS}/app-reading-${size.width}.png` });
    expect(await violations(page)).toEqual([]);
    await ask(page, "And now?");
    await expect(page.getByText("It grew from").first()).toBeVisible();

    state.now = { ...report };
    await expect(page.getByText(/You can already ask about it/)).toBeHidden();
    await expect(page.getByRole("link", { name: "Fields and pages" })).toBeVisible();
  });
}

test("a server that stops answering for a moment does not end an upload", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  const state = await readingReport(page);
  await open(page, "/dashboard", WIDE);
  await page.locator("main input[type=file]").first().setInputFiles(PDF);
  await expect(page.getByText("First look: page 1 of 4").first()).toBeVisible();
  state.off = true;
  await expect(page.getByText(/isn't answering. Trying again/).first()).toBeVisible();
  await expect(page.getByText("Failed", { exact: true })).toHaveCount(0);
  state.off = false;
  state.now = { ...report };
  await expect(page.getByRole("button", { name: "What was the profit for the year in 2025?" })).toBeVisible();
});

test("reloading the page while a report is read keeps its progress", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  const state = await readingReport(page);
  await open(page, "/dashboard", WIDE);
  await page.locator("main input[type=file]").first().setInputFiles(PDF);
  await expect(page.getByText("First look: page 1 of 4").first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("First look: page 1 of 4").first()).toBeVisible();
  await expect(page.getByText("reading", { exact: true })).toBeVisible(); // in the library
  state.now = { ...report };
  await expect(page.getByRole("button", { name: "What was the profit for the year in 2025?" })).toBeVisible();
  await expect(page.getByText("reading", { exact: true })).toBeHidden({ timeout: 10_000 });
});

test("a report's fields can be read as soon as it is ready, without a reload", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  const state = await readingReport(page);
  await page.route(`${API}/documents/${DOC}/fields*`, (route) => reply(route, { detail: "No fields yet." }, 404));
  await open(page, `/documents/${DOC}`, WIDE);
  const read = page.getByRole("button", { name: "Read the fields" });
  await expect(read).toBeDisabled();
  await expect(page.getByText(/4 pages · \d+% read/)).toBeVisible();
  state.now = { ...report };
  await expect(read).toBeEnabled();
  await expect(page.getByText("4 pages · ready")).toBeVisible();
});

test("an error of the server does not sign anybody out", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  let broken = true;
  await page.route(`${API}/api/auth/me`, (route) => (broken ? reply(route, { detail: "Internal Server Error" }, 500) : route.fallback()));
  await open(page, "/dashboard", WIDE);
  await expect(page.getByRole("heading", { name: "DocMind's server isn't answering" })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
  broken = false;
  await expect(page.getByText("What do you want to know?")).toBeVisible({ timeout: 10_000 });
});

test("a list of reports that cannot be loaded is not an empty library", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  let broken = true;
  await page.route(`${API}/documents`, (route) => (broken ? reply(route, { detail: "Internal Server Error" }, 500) : route.fallback()));
  await open(page, "/dashboard", WIDE);
  await page.waitForTimeout(500);
  await expect(page.getByText(/No reports yet/)).toHaveCount(0);
  broken = false;
  await expect(page.getByText("What do you want to know?")).toBeVisible({ timeout: 10_000 });
});

test("the same field of two schemas is reviewed separately", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  const other = { ...schema, name: "bank_ratios", label: "Bank ratios" };
  const waiting = [schema, other].map((s) => ({ ...fields[2], document_id: DOC, file_name: report.file_name, schema: s.name }));
  await page.route(`${API}/schemas`, (route) => reply(route, { schemas: [schema, other] }));
  await page.route(`${API}/review`, (route) => reply(route, { fields: waiting }));
  await page.route(`${API}/documents/${DOC}/fields/net_income`, (route) => reply(route, { ...fields[2], status: "confirmed" }));
  await open(page, "/review", WIDE);
  await expect(page.getByRole("heading", { name: /Financial statement summary/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Bank ratios/ })).toBeVisible();
  await expect(page.getByText("2 values to check.")).toBeVisible();
  await page.getByRole("button", { name: /^Confirm/ }).first().click();
  await expect(page.getByText("1 value to check.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Confirm/ })).toHaveCount(1);
});

for (const size of [PHONE, WIDE]) {
  test(`deleting a report asks first, then it is gone from the library at ${size.width} px`, async ({ page }) => {
    await mockApi(page);
    await signIn(page);
    const state = { deleted: false, failing: true };
    await page.route(`${API}/documents`, (route) => reply(route, { documents: state.deleted ? [] : [report] }));
    await page.route(`${API}/threads`, (route) => reply(route, { threads: [] }));
    await page.route(`${API}/documents/${DOC}`, (route) => {
      if (route.request().method() !== "DELETE") return reply(route, report);
      if (state.failing) return reply(route, { detail: "The database is not answering." }, 503);
      state.deleted = true;
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } });
    });
    await open(page, `/documents/${DOC}`, size);
    await page.getByRole("button", { name: "Delete report" }).click();
    const dialog = page.getByRole("dialog", { name: "Delete this report?" });
    await expect(dialog).toContainText("sample-annual-report.pdf");
    await page.screenshot({ path: `${SHOTS}/app-delete-report-${size.width}.png` });
    expect(await violations(page)).toEqual([]);

    // the safe choice comes first, and nothing is sent until the red one is pressed
    await expect(dialog.getByRole("button", { name: "Keep it" })).toBeFocused();
    await dialog.getByRole("button", { name: "Keep it" }).click();
    await expect(dialog).toBeHidden();
    expect(state.deleted).toBe(false);

    await page.getByRole("button", { name: "Delete report" }).click();
    await dialog.getByRole("button", { name: "Delete report" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("The database is not answering.");
    state.failing = false;
    await dialog.getByRole("button", { name: "Delete report" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("link", { name: "sample-annual-report.pdf" })).toHaveCount(0);
    if (size === WIDE) await expect(page.getByText("No reports yet")).toBeVisible();
  });
}

test("a file over the size limit is refused before it is sent", async ({ page }) => {
  await mockApi(page);
  await signIn(page);
  let sent = 0;
  await page.route(`${API}/upload`, (route) => {
    sent += 1;
    return reply(route, report, 202);
  });
  await open(page, "/dashboard", WIDE);
  // a File says it is large without the test sending 51 MB to the browser
  await page.evaluate(() => {
    const size = Object.getOwnPropertyDescriptor(Blob.prototype, "size")!;
    Object.defineProperty(Blob.prototype, "size", { get() { return this instanceof File ? 51 * 1024 * 1024 : size.get!.call(this); } });
  });
  await page.locator('input[type="file"]').first().setInputFiles(PDF);
  await expect(page.getByText("sample-annual-report.pdf is 51 MB. The largest PDF DocMind takes is 50 MB.").first()).toBeVisible();
  expect(sent).toBe(0);
});
