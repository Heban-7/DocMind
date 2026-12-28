// The two moving scenes of the homepage, drawn frame by frame with the page's own clock held still,
// so they are perfectly smooth however long a frame takes:  node render_page.mjs home 11 | refinery 13 | sky 16
import fs from "node:fs";
import path from "node:path";
import { open, OUT, SITE, sleep, VIEW } from "./lib.mjs";

const [name, seconds] = [process.argv[2], +process.argv[3]];
const FPS = 30;
const dir = path.join(OUT, name);
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const { browser, page } = await open({ signedIn: false });
await page.clock.install();
await page.goto(SITE);
await page.clock.runFor(1500);
await sleep(3500); // the 3D code loads
for (let i = 0; i < 60; i++) await page.clock.runFor(33);
let range = [0, 0];
if (name === "refinery") {
  range = await page.evaluate(() => {
    const s = document.getElementById("refinery");
    const top = s.getBoundingClientRect().top + scrollY;
    return [top + (s.offsetHeight - innerHeight) * 0.42, top + (s.offsetHeight - innerHeight) * 0.99];
  });
  await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), range[0]);
  for (let i = 0; i < 90; i++) await page.clock.runFor(33);
}
// only the moving sky, for words of the film's own
if (name === "sky") await page.addStyleTag({ content: "body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }" });
const frames = [];
const began = Date.now();
const cdp = await page.context().newCDPSession(page);
for (let i = 0; i < seconds * FPS; i++) {
  if (name === "refinery") {
    const u = i / (seconds * FPS);
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), range[0] + (range[1] - range[0]) * u);
  }
  await page.clock.runFor(1000 / FPS);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 88 });
  const file = `${String(i).padStart(5, "0")}.jpg`;
  fs.writeFileSync(path.join(dir, file), Buffer.from(data, "base64"));
  frames.push([Math.round((i * 1000) / FPS), file]);
  if (i === 30) console.log("ms per frame", (Date.now() - began) / 30);
}
fs.writeFileSync(path.join(dir, "clip.json"), JSON.stringify({ name, view: VIEW, frames, cursor: [[0, 0, 0]], marks: { end: seconds * 1000 }, boxes: {} }));
await browser.close();
console.log(name, frames.length, "frames in", ((Date.now() - began) / 1000).toFixed(0), "s");
