// Writes later-files.json: what a page of the site fetches quietly after it has settled (src/demo/later-files.ts),
// so a step taken for the first time with no internet finds its part of Plot already here.
import { readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// 5 MB that few jobs need: the Chinese, Japanese and Korean letters, and emoji. With no internet their export says so.
const RARE = /^(JP|CJK|Emoji)\.ttf-/;

/** Signs a PDF counts on without carrying them: degree, diameter, ticks. */
const SIGNS = /^Foxit(Symbol|Dingbats)-/;

export function laterFiles(names) {
  return names.filter((name) => SIGNS.test(name) || /\.(js|css|svg|woff2|deflate|wasm)$/.test(name) && !RARE.test(name)).sort().map((name) => `assets/${name}`);
}

export function writeLaterFiles(out) {
  const names = laterFiles(readdirSync(path.join(out, "assets")));
  if (!names.some((name) => name.includes("pdf.worker"))) throw new Error("later-files.json: the floor plan reader is not in the list");
  writeFileSync(path.join(out, "later-files.json"), JSON.stringify(names));
}
