// Shared by the recording scripts: a signed-in Chrome at 1440x810, drawn at twice that size.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(HERE, "../../frontend/package.json"));
export const { chromium } = require("@playwright/test");
export const PRIVATE = path.join(HERE, "../private");
export const OUT = path.join(HERE, "out");
export const SITE = "http://localhost:3000";
export const API = "http://127.0.0.1:8000";
export const VIEW = { width: 1600, height: 900 };

export async function token() {
  const { email, password } = JSON.parse(fs.readFileSync(path.join(PRIVATE, "account.json"), "utf8"));
  const res = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return (await res.json()).access_token;
}

export async function open({ signedIn = true, headless = true, scale = 2 } = {}) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless,
    args: ["--hide-scrollbars", "--enable-gpu", "--ignore-gpu-blocklist", `--force-device-scale-factor=${scale}`],
  });
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: scale, locale: "en-GB" });
  if (signedIn) {
    const t = await token();
    await context.addInitScript(([k, v]) => localStorage.setItem(k, v), ["docmind_access_token", t]);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  return { browser, context, page };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
