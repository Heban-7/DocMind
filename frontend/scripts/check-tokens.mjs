// Fails when a component styles itself outside the design tokens in
// src/app/globals.css: Tailwind palette colours, hex colours or pixel sizes in
// brackets, the retired template tokens, sizes and radii off the scale, and
// tracked capitals. Run: npm run lint:tokens
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("../src/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

const RULES = [
  [/\b(?:bg|text|border|ring|stroke|fill|from|to|via|divide|outline|placeholder|decoration|shadow|accent|caret)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/, "Tailwind palette colour: use a token (ink, graphite, rule, line, paper, sheet, well, brand, night, highlight, tick, query)"],
  [/-\[#[0-9a-fA-F]{3,8}\]/, "hex colour in brackets: use a token"],
  [/-\[\d+(?:\.\d+)?px\]/, "pixel value in brackets: use the spacing scale or a token"],
  [/\b(?:font-(?:headline-lg|headline-md|label-md|body-sm|body-md|body-lg|code)|text-(?:headline-lg|headline-md|body-lg|body-md|body-sm|label-md|code)|(?:bg|text|border|stroke|ring)-(?:primary|on-primary|surface[\w-]*|on-surface[\w-]*|outline[\w-]*|background|on-background|secondary[\w-]*|tertiary[\w-]*))\b/, "retired template token"],
  [/\btext-(?:xs|sm|base|lg|xl|[2-9]xl)\b/, "size off the type scale: text-caption, -small, -body, -lead, -title, -heading, -display or -hero"],
  [/\brounded-(?:xs|2xl|3xl)\b/, "radius off the scale: rounded-sm, -md, -lg, -xl or -full"],
  [/\bshadow-(?:sm|md|lg|xl|2xl)\b/, "shadow: shadow-dialog (dialogs, menus), shadow-lift or shadow-window (screenshots)"],
  [/\b(?:material-symbols-outlined|glass-card|glass-nav|fade-in|hero-float|bento-grid|feature-interactive|parallax-target)\b/, "retired template class"],
  [/\b(?:uppercase|tracking-wider|tracking-widest)\b/, "tracked capitals: use weight or colour for hierarchy"],
  [/(?<![\w-])-?(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-(?:xs|sm|md|lg|xl|gutter|base)\b/, "retired spacing name: use the 4 px scale (1 = 4 px, 4 = 16 px, 6 = 24 px)"],
];

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(tsx|ts)$/.test(name)) yield path;
  }
}

let problems = 0;
for (const path of files(root)) {
  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  lines.forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // comments may name what is retired
    for (const [rule, why] of RULES) {
      const m = line.match(rule);
      if (m) {
        problems++;
        console.log(`${relative(root, path)}:${i + 1}  ${m[0]}  (${why})`);
      }
    }
  });
}

if (problems) {
  console.log(`\n${problems} class name(s) outside the design tokens.`);
  process.exit(1);
}
console.log("Every class name uses the design tokens.");
