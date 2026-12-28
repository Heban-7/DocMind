// Records the page as sharp stills with their times, plus where the mouse was and named moments.
// The film picks a still for each of its frames, so waiting can be cut and the mouse is drawn smoothly.
import fs from "node:fs";
import path from "node:path";
import { OUT, sleep, VIEW } from "./lib.mjs";

const ease = (u) => u * u * u * (u * (6 * u - 15) + 10);

export class Recorder {
  constructor(page, name) {
    this.page = page;
    this.name = name;
    this.dir = path.join(OUT, name);
    fs.rmSync(this.dir, { recursive: true, force: true });
    fs.mkdirSync(this.dir, { recursive: true });
    this.frames = [];
    this.cursor = [];
    this.marks = {};
    this.boxes = {};
    this.x = VIEW.width * 0.62;
    this.y = VIEW.height * 0.62;
  }

  async start({ quality = 88, fps = 30 } = {}) {
    await this.page.mouse.move(this.x, this.y);
    this.t0 = Date.now();
    await this.page.screencast.start({
      size: { width: VIEW.width * 2, height: VIEW.height * 2 },
      quality,
      fps,
      onFrame: ({ data, timestamp }) => {
        const file = `${String(this.frames.length).padStart(5, "0")}.jpg`;
        this.frames.push([Math.round(timestamp - this.t0), file]);
        fs.writeFileSync(path.join(this.dir, file), data);
      },
    });
    this.point();
  }

  now() {
    return Date.now() - this.t0;
  }

  point() {
    this.cursor.push([this.now(), Math.round(this.x * 10) / 10, Math.round(this.y * 10) / 10]);
  }

  mark(name) {
    this.marks[name] = this.now();
  }

  /** Where an element is, for the camera to look at. */
  async box(name, locator) {
    const b = await locator.boundingBox();
    if (b) this.boxes[name] = [b.x, b.y, b.width, b.height].map((v) => Math.round(v));
    return b;
  }

  async moveTo(x, y, ms) {
    const fromX = this.x;
    const fromY = this.y;
    const far = Math.hypot(x - fromX, y - fromY);
    const total = ms ?? Math.min(1100, 380 + far * 0.75);
    const began = Date.now();
    for (;;) {
      const u = Math.min(1, (Date.now() - began) / total);
      const e = ease(u);
      // a slight arc, as a hand makes
      const bend = Math.sin(Math.PI * e) * Math.min(26, far * 0.05);
      this.x = fromX + (x - fromX) * e;
      this.y = fromY + (y - fromY) * e - bend;
      this.point();
      await this.page.mouse.move(this.x, this.y);
      if (u >= 1) break;
      await sleep(12);
    }
  }

  async moveOn(locator, { dx = 0.5, dy = 0.5, ms } = {}) {
    await locator.scrollIntoViewIfNeeded();
    const b = await locator.boundingBox();
    await this.moveTo(b.x + b.width * dx, b.y + b.height * dy, ms);
  }

  async click(locator, name, opts) {
    await this.moveOn(locator, opts);
    await sleep(140);
    this.mark(name);
    await this.page.mouse.down();
    await sleep(70);
    await this.page.mouse.up();
    this.point();
  }

  /** Typing at a brisk, slightly uneven human pace. */
  async type(text, perKey = 34) {
    for (const ch of text) {
      await this.page.keyboard.type(ch);
      await sleep(perKey * (0.6 + Math.random() * 0.8) + (ch === " " ? 14 : 0));
    }
  }

  async stop() {
    this.mark("end");
    this.point();
    await this.page.screencast.stop();
    const data = { name: this.name, view: VIEW, frames: this.frames, cursor: this.cursor, marks: this.marks, boxes: this.boxes };
    fs.writeFileSync(path.join(this.dir, "clip.json"), JSON.stringify(data));
    const gaps = this.frames.slice(1).map((f, i) => f[0] - this.frames[i][0]).sort((a, b) => a - b);
    console.log(this.name, "stills", this.frames.length, "first at", this.frames[0]?.[0], "median gap", gaps[gaps.length >> 1], "ms; marks", JSON.stringify(this.marks));
    return data;
  }
}
