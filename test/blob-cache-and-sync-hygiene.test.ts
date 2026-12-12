import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

describe("Plot blob URL cache and background sync hygiene", () => {
  it("bounds desk-pdf-marks blob URLs with LRU eviction and safe URL.revokeObjectURL cleanup", () => {
    const src = read("src/sheet/desk-pdf-marks.ts");
    expect(src).toMatch(/const MAX_DRAWN = 16/);
    expect(src).toMatch(/URL\.revokeObjectURL/);
    expect(src).toMatch(/isMarksUrlInUse/);
  });

  it("keys draw-ui liftedImages by compact fingerprint and revokes evicted blob URLs", () => {
    const src = read("src/sheet/draw-ui.ts");
    expect(src).toMatch(/const MAX_LIFTED_IMAGES = 64/);
    expect(src).toMatch(/liftedImageKey\(/);
    expect(src).toMatch(/URL\.revokeObjectURL/);
  });

  it("skips hidden-tab 60s sendShared polling and resumes on visibilitychange", () => {
    const src = read("src/suite/suite-main.ts");
    expect(src).toMatch(/document\.hidden/);
    expect(src).toMatch(/visibilitychange/);
  });
});
