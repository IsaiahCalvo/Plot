// tokens.css with the suite file's --kv-* values written in, for tests that
// read a colour or a time off tokens.css (KAL-966: Plot's names point at
// src/vendor/survey-feel/suite-tokens.css, Survey's one colour and motion file).
import { readFileSync } from "node:fs";

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

export function suiteTokenValues(): Map<string, string> {
  const values = new Map<string, string>();
  for (const m of read("src/vendor/survey-feel/suite-tokens.css").matchAll(/^\s*(--kv-[\w-]+):\s*([^;]+);/gm)) {
    const [, name, value] = m;
    if (name && value && !values.has(name)) values.set(name, value.trim());
  }
  return values;
}

/** CSS with each `var(--kv-dark-…)`, `var(--kv-light-…)` or `var(--kv-motion-…)` replaced by its value. */
export function withSuiteValues(css: string): string {
  const values = suiteTokenValues();
  return css.replace(/var\((--kv-(?:dark|light|motion)-[\w-]+)\)/g, (whole, name: string) => values.get(name) ?? whole);
}

export function readTokensCss(): string {
  return withSuiteValues(read("src/styles/tokens.css"));
}
