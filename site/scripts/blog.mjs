// Turns docs/blog/*.md into plain pages at /blog/<name>/, so they load without the app and can be shared.
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";

const SITE = "https://browsereval.vercel.app", REPO = "https://github.com/Chebaleomkar/browsereval";
const from = path.resolve(import.meta.dirname, "../../docs/blog"), to = path.resolve(import.meta.dirname, "../public/blog");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

fs.rmSync(to, { recursive: true, force: true });
fs.mkdirSync(to, { recursive: true });
fs.copyFileSync(path.resolve(import.meta.dirname, "../node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2"), path.join(to, "font.woff2"));

for (const file of fs.readdirSync(from).filter((f) => f.endsWith(".md"))) {
  const name = file.slice(0, -3), url = `${SITE}/blog/${name}/`;
  // GitHub needs the picture's path in the repository. The site serves the same picture from /charts.
  const text = fs.readFileSync(path.join(from, file), "utf8").replaceAll("](../../site/public/", "](/");
  const title = text.match(/^# (.+)$/m)[1], image = text.match(/\]\((\/charts\/[^)]+)\)/)[1];
  const summary = "I ran 11 browser drivers on the same 8 tasks, 440 runs in all. Nearly every run passed, so the choice comes down to cost and speed.";
  const body = marked.parse(text).replaceAll("<table>", '<div class="scroll" tabindex="0" role="region" aria-label="Table"><table>').replaceAll("</table>", "</table></div>");
  fs.mkdirSync(path.join(to, name));
  fs.writeFileSync(path.join(to, name, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | BrowseEval</title>
<meta name="description" content="${esc(summary)}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect y='3' width='32' height='7' rx='2' fill='%23257de0'/%3E%3Crect y='13' width='20' height='7' rx='2' fill='%23f47230'/%3E%3Crect y='23' width='26' height='7' rx='2' fill='%23257de0'/%3E%3C/svg%3E" />
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(summary)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${image}">
<meta name="twitter:card" content="summary_large_image">
<style>
@font-face { font-family: Schibsted; src: url(/blog/font.woff2) format("woff2"); font-weight: 400 900; font-display: swap; }
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: #09090b; color: #f4f4f5; font: 1.125rem/1.65 Schibsted, system-ui, sans-serif; }
header, main, footer { max-width: 44rem; margin: 0 auto; padding: 1.25rem; }
header, footer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5rem 1.5rem; font-size: 1rem; }
header a:first-child { color: inherit; font-weight: 700; text-decoration: none; }
a { color: #8ec1ff; text-underline-offset: 0.18em; }
:focus-visible { outline: 2px solid #8ec1ff; outline-offset: 2px; }
h1 { font-size: clamp(2rem, 6vw, 3rem); line-height: 1.08; letter-spacing: -0.03em; margin: 1.5rem 0 0.75rem; text-wrap: balance; }
h1 + p { color: #a1a1aa; }
h1 + p em { font-style: normal; }
h2 { font-size: 1.6rem; line-height: 1.2; letter-spacing: -0.015em; margin: 3rem 0 0.75rem; text-wrap: balance; }
p, ul, blockquote, .scroll { margin: 0 0 1.15rem; }
ul { padding-left: 1.25rem; }
li { margin-bottom: 0.55rem; }
img { display: block; width: 100%; height: auto; border: 1px solid #ffffff1a; border-radius: 8px; }
blockquote { padding: 1rem 1.25rem; background: #18181b; border-radius: 8px; }
blockquote p { margin: 0; }
.scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 1rem; line-height: 1.4; font-variant-numeric: tabular-nums; }
th, td { padding: 0.55rem 1rem 0.55rem 0; text-align: left; border-bottom: 1px solid #ffffff1a; }
th { color: #a1a1aa; font-weight: 500; vertical-align: bottom; }
</style>
<script defer src="/_vercel/insights/script.js"></script>
</head>
<body>
<header><a href="/">BrowseEval</a><a href="/">See the results</a></header>
<main>
${body}</main>
<footer><a href="${REPO}/blob/master/docs/blog/${file}">Read this on GitHub</a><a href="${REPO}">Code and data</a></footer>
</body>
</html>
`);
}
console.log(`Blog pages: ${fs.readdirSync(to).length - 1}`);
