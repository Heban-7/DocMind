// Walk through the app once and save pictures of each screen, to plan the shots.
import fs from "node:fs";
import { open, OUT, SITE, sleep } from "./lib.mjs";

fs.mkdirSync(`${OUT}/look`, { recursive: true });
const { browser, page } = await open();
const shot = (n) => page.screenshot({ path: `${OUT}/look/${n}.jpg`, quality: 80, type: "jpeg" });
const steps = process.argv.slice(2);
try {
  await page.goto(`${SITE}/dashboard`);
  await sleep(2500);
  await shot("1-dashboard");
  if (steps.includes("chat")) {
    await page.locator("button.suggestion", { hasText: "ANNUAL REPORT 2023" }).first().click();
    await sleep(2000);
    await shot("2-report");
    await page.locator("textarea").fill("What was profit before tax in 2023/24, and how much did it grow?");
    await page.keyboard.press("Enter");
    await sleep(9000);
    await shot("3-answer");
    console.log(await page.evaluate(() => document.querySelector("[aria-label=Conversation]")?.innerText));
    const marks = page.locator("[aria-label=Conversation] button", { hasText: /^\d+$/ });
    console.log("marks", await marks.count());
    if (await marks.count()) {
      await marks.first().click();
      await sleep(4000);
      await shot("4-evidence");
    }
  }
} finally {
  await browser.close();
}
