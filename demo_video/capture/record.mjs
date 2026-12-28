// Record the film's shots from the running app:  node record.mjs home refinery upload ask fields pages
import fs from "node:fs";
import path from "node:path";
import { API, HERE, open, OUT, SITE, sleep, token } from "./lib.mjs";
import { Recorder } from "./recorder.mjs";

const REPORT = path.join(HERE, "../../data/data/CBE ANNUAL REPORT 2023-24.pdf");
const Q1 = "What was profit before tax in 2023/24, and how much did it grow?";
const Q2 = "How many branches does the bank have in Kenya?";

async function documents() {
  const t = await token();
  const res = await fetch(`${API}/documents`, { headers: { Authorization: `Bearer ${t}` } });
  return (await res.json()).documents;
}
const find = async (start) => (await documents()).find((d) => d.file_name.startsWith(start));

const box = (page) => page.getByLabel("Your question");
const chat = (page) => page.getByLabel("Conversation");
const answered = (page, n) =>
  page.waitForFunction((k) => document.querySelectorAll('[aria-label="Copy the answer"]').length >= k && !document.querySelector(".animate-beat"), n, { timeout: 60000 });

const SHOTS = {
  /** The homepage: the title over the moving sky, then the pointer goes to the question box. */
  async home({ page }) {
    await page.goto(SITE);
    await sleep(3500);
    const r = new Recorder(page, "home");
    await r.start();
    await sleep(4200);
    await r.moveOn(page.locator("textarea, input[type=text]").first(), { dx: 0.4 });
    await sleep(2600);
    return r.stop();
  },

  /** The homepage's 3D scene: loose pages go into the ring and come out in order. */
  async refinery({ page }) {
    await page.goto(SITE);
    await sleep(3000);
    const [from, to] = await page.evaluate(() => {
      const s = document.getElementById("refinery");
      const top = s.getBoundingClientRect().top + scrollY;
      return [top + (s.offsetHeight - innerHeight) * 0.4, top + (s.offsetHeight - innerHeight) * 0.98];
    });
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), from);
    await sleep(3500);
    const r = new Recorder(page, "refinery");
    await r.start();
    await page.evaluate(
      ([a, b]) =>
        new Promise((done) => {
          const began = performance.now();
          const step = (now) => {
            const u = Math.min(1, (now - began) / 11000);
            scrollTo({ top: a + (b - a) * u, behavior: "instant" });
            if (u < 1) requestAnimationFrame(step);
            else done();
          };
          requestAnimationFrame(step);
        }),
      [from, to],
    );
    await sleep(2000);
    return r.stop();
  },

  /** A 161-page report is handed over, and can be asked about while it is still being read. */
  async upload({ page }) {
    await page.goto(`${SITE}/dashboard`);
    await page.getByText("What do you want to know?").waitFor();
    await sleep(2500);
    const r = new Recorder(page, "upload");
    const drop = page.getByRole("button", { name: /Upload a PDF.*Drag/s }).first();
    await r.box("drop", drop);
    await r.start();
    await sleep(900);
    const chooser = page.waitForEvent("filechooser");
    await r.click(drop, "upload");
    await sleep(350);
    await (await chooser).setFiles(REPORT);
    await page.getByRole("progressbar").first().waitFor();
    r.mark("progress");
    await r.box("panel", page.locator("section[aria-label^=Reading]"));
    await r.moveTo(980, 640, 900);
    await page.getByText("You can already ask about it").waitFor({ timeout: 150000 });
    r.mark("searchable");
    await sleep(400);
    await r.box("panelReady", page.locator("section[aria-label^=Reading]"));
    await sleep(3600);
    return r.stop();
  },

  /** The question, the answer, and the page behind two of its figures; then a question the report cannot answer. */
  async ask({ page }) {
    const doc = await find("CBE ANNUAL REPORT 2023");
    await page.goto(`${SITE}/dashboard?report=${doc.document_id}`);
    await page.getByText("Ask it something.").waitFor();
    await sleep(3000);
    const r = new Recorder(page, "ask");
    await r.start();
    await sleep(700);
    await r.box("composer", box(page));
    await r.click(box(page), "focus", { dx: 0.3 });
    await sleep(250);
    r.mark("typing");
    await r.type(Q1);
    r.mark("typed");
    await r.click(page.getByRole("button", { name: "Send" }), "send");
    await r.moveTo(1130, 600, 800);
    await page.waitForFunction(() => /DocMind|Writing/.test(document.querySelector('[aria-label="Conversation"]').innerText) && document.querySelectorAll('[aria-label="Conversation"] .font-display.text-lead').length > 0, null, { timeout: 60000 });
    r.mark("streaming");
    await answered(page, 1);
    r.mark("answered");
    await sleep(700);
    const marks = chat(page).getByRole("button", { name: /^Evidence \d, page/ });
    await r.box("answer", chat(page).locator(".font-display.text-lead").first());
    await r.box("mark1", marks.first());
    await sleep(2200);
    await r.click(marks.first(), "evidence1");
    await page.locator("[data-evidence-box]").first().waitFor();
    await sleep(900);
    r.mark("boxed1");
    await r.box("box1", page.locator("[data-evidence-box]").first());
    await sleep(3800);
    const second = chat(page).getByRole("button", { name: /^Evidence 2, page/ }).first();
    if (await second.count()) {
      await r.click(second, "evidence2");
      await sleep(2200);
      r.mark("boxed2");
      const b = page.locator("[data-evidence-box]").first();
      if (await b.count()) await r.box("box2", b);
      await sleep(3600);
    }
    await r.click(page.getByRole("button", { name: "Close the evidence" }), "closed");
    await sleep(1100);
    await r.click(box(page), "focus2", { dx: 0.3 });
    await sleep(200);
    r.mark("typing2");
    await r.type(Q2);
    r.mark("typed2");
    await r.click(page.getByRole("button", { name: "Send" }), "send2");
    await r.moveTo(1240, 560, 800);
    await answered(page, 2);
    r.mark("answered2");
    await sleep(500);
    await r.box("answer2", chat(page).locator(".font-display.text-lead").last());
    await sleep(4500);
    console.log(await chat(page).innerText());
    return r.stop();
  },

  /** A scanned invoice: its fields, a doubtful one corrected by a person, and the Excel file. */
  async fields({ page }) {
    const doc = await find("Entoto");
    await page.goto(`${SITE}/documents/${doc.document_id}?schema=invoice`);
    const read = page.getByRole("button", { name: /^Read (the fields|again)$/ });
    await read.waitFor();
    await sleep(3000);
    const r = new Recorder(page, "fields");
    await r.start();
    await sleep(900);
    await r.click(read, "read");
    await sleep(800);
    r.mark("reading");
    await r.moveTo(1180, 640, 900);
    await page.getByRole("button", { name: "Excel" }).waitFor({ timeout: 120000 });
    r.mark("table");
    await sleep(600);
    await r.box("table", page.locator("table").first());
    await sleep(1700);
    const lastRow = page.locator("tr", { hasText: "Line items" }).first();
    r.mark("down");
    await lastRow.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "smooth" }));
    await sleep(1100);
    r.mark("total");
    await r.box("total", page.locator("tr", { hasText: /^Total/ }).first());
    await sleep(1500);
    r.mark("up");
    await page.locator("table").first().evaluate((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollTop > 0) p.scrollTo({ top: 0, behavior: "smooth" });
    });
    await sleep(1200);
    r.mark("back");
    const row = page.locator("tr", { hasText: "Needs review" }).first();
    if (await row.count()) {
      await r.box("doubt", row);
      await r.click(row.locator("button").first(), "doubt");
      await sleep(1900);
      const b = page.locator("[data-evidence-box]").first();
      if (await b.count()) await r.box("printed", b);
      await r.click(row.getByRole("button", { name: /^Correct/ }), "correct");
      const input = page.locator("input[id^=fix-]");
      await input.waitFor();
      await page.keyboard.press("Control+A");
      await sleep(350);
      await r.type("SI-710998", 70);
      await sleep(350);
      await r.click(page.getByRole("button", { name: "Save" }), "save");
      await sleep(1700);
    }
    const download = page.waitForEvent("download");
    await r.click(page.getByRole("button", { name: "Excel" }), "excel");
    const file = await download;
    await file.saveAs(path.join(OUT, "invoice.xlsx"));
    await sleep(1600);
    console.log(await page.locator("table").first().innerText());
    return r.stop();
  },

  /** How each page of the scanned 2010/11 report was read. */
  async pages({ page }) {
    const doc = await find(process.env.PAGES_OF || "CBE ANNUAL REPORT 2023");
    await page.goto(`${SITE}/documents/${doc.document_id}?tab=pages`);
    await page.getByRole("cell", { name: "text layer" }).or(page.getByRole("cell", { name: "docling" })).first().waitFor();
    await sleep(3000);
    const r = new Recorder(page, "pages");
    await r.box("ledger", page.locator("table").first().locator("xpath=.."));
    await r.start();
    await sleep(1000);
    await r.moveOn(page.locator("tbody tr").nth(6), { dx: 0.4 });
    const list = page.locator("table").first().locator("xpath=..");
    await list.evaluate(
      (el) =>
        new Promise((done) => {
          const began = performance.now();
          const step = (now) => {
            const u = Math.min(1, (now - began) / 6500);
            el.scrollTop = 1500 * (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2);
            if (u < 1) requestAnimationFrame(step);
            else done();
          };
          requestAnimationFrame(step);
        }),
    );
    await sleep(1200);
    return r.stop();
  },
};

const wanted = process.argv.slice(2);
for (const name of wanted) {
  const { browser, page, context } = await open({ signedIn: !["home", "refinery"].includes(name) });
  try {
    await SHOTS[name]({ page, context });
  } catch (e) {
    await page.screenshot({ path: path.join(OUT, `${name}-failed.png`) }).catch(() => {});
    console.error(name, "FAILED", e.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}
fs.existsSync(OUT);
