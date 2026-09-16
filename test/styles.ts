import { readFileSync } from "node:fs";

/** Import order from src/styles/app.css. The cascade order is load-bearing. */
export const STYLE_FILES = [
  "tokens",
  "base",
  "chrome",
  "desk",
  "draw",
  "title-block",
  "responsive",
] as const;

export type StyleFile = (typeof STYLE_FILES)[number];

export function readStyle(name: StyleFile): string {
  return readFileSync(new URL(`../src/styles/${name}.css`, import.meta.url), "utf8");
}

/** Every stylesheet, concatenated in the order the browser applies them. */
export function readAllStyles(): string {
  return STYLE_FILES.map((name) => readStyle(name)).join("\n");
}
