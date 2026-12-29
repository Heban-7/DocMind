// Render the film, or stills to check it:
//   node render.mjs                    the whole film -> ../out/docmind-demo.mp4
//   node render.mjs stills 2.5 14 ...  single frames at those seconds -> ../out/stills
//   node render.mjs poster             the picture shown before it plays -> ../out/docmind-demo-cover.jpg
//   node render.mjs part 30 45         a stretch of the film -> ../out/part.mp4
import { bundle } from "@remotion/bundler";
import { ensureBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOP = path.join(HERE, "..");
const OUT = path.join(TOP, "out");
fs.mkdirSync(path.join(OUT, "stills"), { recursive: true });
const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/opt/pw-browsers/chromium"].find((p) => fs.existsSync(p));

// the recordings are large: the film reads them from here instead of copying them into its bundle
const OPEN = ["capture/out/", "voice/out/", "film/public/"];
const TYPES = { ".jpg": "image/jpeg", ".wav": "audio/wav", ".json": "application/json", ".png": "image/png" };
const server = http
  .createServer((req, res) => {
    const rel = path.posix.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).slice(1);
    const file = path.join(TOP, rel);
    if (!OPEN.some((o) => rel.startsWith(o)) || !fs.existsSync(file)) return res.writeHead(404).end();
    const size = fs.statSync(file).size;
    const head = { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream", "Access-Control-Allow-Origin": "*", "Accept-Ranges": "bytes", "Cache-Control": "max-age=3600" };
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "");
    if (m) {
      const a = +m[1];
      const b = m[2] ? +m[2] : size - 1;
      res.writeHead(206, { ...head, "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": b - a + 1 });
      fs.createReadStream(file, { start: a, end: b }).pipe(res);
    } else {
      res.writeHead(200, { ...head, "Content-Length": size });
      fs.createReadStream(file).pipe(res);
    }
  })
  .listen(4100, "127.0.0.1");

const read = (p) => JSON.parse(fs.readFileSync(path.join(TOP, p), "utf8"));
const script = read("script.json");
const clips = {};
for (const d of fs.readdirSync(path.join(TOP, "capture/out"))) {
  const f = path.join(TOP, "capture/out", d, "clip.json");
  if (fs.existsSync(f)) clips[d] = JSON.parse(fs.readFileSync(f, "utf8"));
}
const only = process.env.SCENES?.split(",");
const inputProps = {
  order: script.scenes.map((s) => s.id).filter((id) => !only || only.includes(id)),
  timing: read(process.env.TIMING ?? "voice/out/timing.json"),
  clips,
  music: fs.existsSync(path.join(TOP, "film/public/music.wav")) && process.env.MUSIC !== "0",
};

const [mode, ...rest] = process.argv.slice(2);
try {
  const began = Date.now();
  const built = path.join(HERE, "out", "bundle");
  const newest = Math.max(...fs.readdirSync(path.join(HERE, "src")).map((n) => fs.statSync(path.join(HERE, "src", n)).mtimeMs));
  const fresh = fs.existsSync(path.join(built, "index.html")) && fs.statSync(path.join(built, "index.html")).mtimeMs > newest;
  const serveUrl = fresh ? built : await bundle({ entryPoint: path.join(HERE, "src/index.ts"), publicDir: path.join(HERE, "empty"), outDir: built });
  const common = { serveUrl, inputProps, browserExecutable: CHROME, chromiumOptions: { gl: "angle" }, timeoutInMilliseconds: 60000 };
  const composition = await selectComposition({ ...common, id: "Demo" });
  console.log("film", (composition.durationInFrames / composition.fps).toFixed(1), "s; prepared in", ((Date.now() - began) / 1000).toFixed(0), "s");
  if (mode === "poster") {
    const poster = await selectComposition({ ...common, id: "Poster" });
    await renderStill({ ...common, composition: poster, output: path.join(OUT, "docmind-demo-cover.jpg"), imageFormat: "jpeg", jpegQuality: 92 });
  } else if (mode === "stills") {
    for (const sec of rest) {
      const output = path.join(OUT, "stills", `${String(sec).padStart(6, "0")}.jpg`);
      await renderStill({ ...common, composition, frame: Math.min(composition.durationInFrames - 1, Math.round(sec * composition.fps)), output, imageFormat: "jpeg", jpegQuality: 85 });
    }
    console.log("stills done", ((Date.now() - began) / 1000).toFixed(0), "s");
  } else {
    const frameRange = mode === "part" ? rest.map((s) => Math.round(s * composition.fps)) : undefined;
    let shown = -1;
    await renderMedia({
      ...common,
      composition,
      codec: "h264",
      crf: 21,
      pixelFormat: "yuv420p",
      colorSpace: "bt709",
      x264Preset: "medium",
      audioCodec: "aac",
      audioBitrate: "256k",
      imageFormat: "jpeg",
      jpegQuality: 95,
      concurrency: +(process.env.LANES ?? 4),
      frameRange,
      outputLocation: path.join(OUT, mode === "part" ? "part.mp4" : "docmind-demo.mp4"),
      onProgress: ({ progress }) => {
        const p = Math.floor(progress * 10);
        if (p !== shown) console.log(`${(shown = p) * 10}% after ${((Date.now() - began) / 1000).toFixed(0)} s`);
      },
    });
    console.log("done in", ((Date.now() - began) / 1000).toFixed(0), "s");
  }
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  server.close();
  setTimeout(() => process.exit(), 500);
}
void ensureBrowser;
