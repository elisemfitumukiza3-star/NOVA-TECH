import { cp, mkdir, rm } from "node:fs/promises";

const root = process.cwd();
const out = new URL("../dist/", import.meta.url);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const entries = [
  "index.html", "404.html", "favicon.svg", "robots.txt", "sitemap.xml",
  "assets", "badge", "badges", "contact", "css", "fonts", "img", "js", "standards"
];

for (const entry of entries) {
  try {
    await cp(new URL(`../${entry}`, import.meta.url), new URL(`../dist/${entry}`, import.meta.url), { recursive: true });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
console.log("NOVA TECH static site copied to dist/");
