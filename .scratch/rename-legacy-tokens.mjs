// Frees the four v2 token names the legacy palette had already taken.
// Pure rename: --ink, --accent, --accent-hover, --desk become --legacy-*.
import { readFileSync, writeFileSync } from "node:fs";

const FILES = ["base", "chrome", "desk", "draw", "title-block", "responsive"].map(
  (name) => `src/styles/${name}.css`,
);
// Longest first so --accent-hover is not eaten by --accent.
const NAMES = ["accent-hover", "accent", "ink", "desk"];

for (const file of FILES) {
  let text = readFileSync(file, "utf8");
  let hits = 0;
  for (const name of NAMES) {
    // Only a declaration (`--name:`) or a reference (`var(--name)` / `var(--name,`).
    const pattern = new RegExp(`--${name}(?=\\s*[:,)])`, "g");
    text = text.replace(pattern, () => {
      hits += 1;
      return `--legacy-${name}`;
    });
  }
  writeFileSync(file, text, "utf8");
  console.log(`${file}  ${hits} renames`);
}
