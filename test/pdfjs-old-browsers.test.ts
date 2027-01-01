import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// pdf.js's plain build throws in browsers from before Chrome 119 and Safari 17.4
// (Promise.withResolvers), so no plan opens there. Its legacy build carries the stand-ins
// (KAL-978).
const root = join(import.meta.dirname, "..");
const files = readdirSync(join(root, "src"), { recursive: true, encoding: "utf8" })
  .filter((name) => /\.tsx?$/.test(name));

it("loads pdf.js only from its build for older browsers", () => {
  const plain = files.filter((name) =>
    /["']pdfjs-dist(?:\/build\/[^"']+)?["']/.test(
      readFileSync(join(root, "src", name), "utf8").replace(/import type[^;]+;|typeof import\([^)]+\)/g, ""),
    ));
  expect(plain).toEqual([]);
});

it("that build still carries the stand-ins", () => {
  for (const name of ["pdf.mjs", "pdf.worker.min.mjs"]) {
    const code = readFileSync(join(root, "node_modules/pdfjs-dist/legacy/build", name), "utf8");
    expect(code).toMatch(/withResolvers/);
  }
});
