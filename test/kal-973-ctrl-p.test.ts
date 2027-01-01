import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** KAL-973, GitHub 929: Ctrl+P in a field printed the browser window. Since KAL-1001 (E55) the key opens Print, as in Survey; Issue keeps its button. */

const read = (path: string): string => readFileSync(path, "utf8");

describe("Ctrl+P is Print wherever the keys are", () => {
  const main = read("src/main.ts");
  const at = main.indexOf('matchesShortcut(event, "print")');

  it("runs before the keys are left to a field, so the browser never prints the window", () => {
    expect(at).toBeGreaterThan(0);
    expect(main.indexOf('matchesShortcut(event, "print")', at + 1)).toBe(-1);
    expect(at).toBeLessThan(main.indexOf("event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement", at - 4000));
  });

  it("opens nothing over a dialog that is up, and lets a field keep its text first", () => {
    const run = main.slice(at, main.indexOf('exportProject("print")', at));
    expect(run).toMatch(/preventDefault\(\);\s*if \(modalShown\(\)\) return;[\s\S]*\.blur\(\)/);
  });
});
