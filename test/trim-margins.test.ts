import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { inkShareOfPixels, trimClip, trimWorthIt } from "../src/document/ink-box.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { encodeScanPng } from "../src/document/scan-clean.ts";
import { allSheets } from "../src/document/sheet.ts";

/** A scan: a small plan in the middle of gray paper, with grain, specks and a dark table band down the left. */
function scan(width = 800, height = 600, band = 0) {
  const rgb = new Uint8Array(width * height * 3).fill(220);
  const ink = (x0: number, y0: number, x1: number, y1: number, tone = 30): void => {
    for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) rgb.fill(tone, (y * width + x) * 3, (y * width + x) * 3 + 3);
  };
  ink(300, 200, 500, 204);
  ink(300, 396, 500, 400);
  ink(300, 200, 304, 400);
  ink(496, 200, 500, 400);
  // Two lone specks out on the paper.
  ink(50, 50, 51, 51, 90);
  ink(700, 550, 701, 551, 90);
  if (band) ink(0, 0, band, height, 15);
  return { width, height, rgb };
}

describe("trim margins", () => {
  it("finds the drawing on the paper, past specks and a dark table band", () => {
    const s = scan();
    const share = inkShareOfPixels(s.rgb, s.width, s.height, 3)!;
    expect(share.x0).toBeCloseTo(300 / 800, 3);
    expect(share.y0).toBeCloseTo(200 / 600, 3);
    expect(share.x1).toBeCloseTo(500 / 800, 3);
    expect(share.y1).toBeCloseTo(400 / 600, 3);
    const banded = scan(800, 600, 40);
    expect(inkShareOfPixels(banded.rgb, 800, 600, 3)!.x0).toBeCloseTo(300 / 800, 3);
  });

  it("keeps a little paper round it, and sets no crop when the drawing fills the page", () => {
    const clip = trimClip({ x0: 0.375, y0: 1 / 3, x1: 0.625, y1: 2 / 3 }, { width: 800, height: 600 })!;
    expect(clip.x0).toBeCloseTo(300 - 9.6, 1);
    expect(clip.y1).toBeCloseTo(400 + 9.6, 1);
    expect(trimWorthIt(clip, { width: 800, height: 600 })).toBe(true);
    expect(trimClip({ x0: 0.005, y0: 0.004, x1: 0.996, y1: 0.995 }, { width: 800, height: 600 })).toBeNull();
    expect(trimWorthIt(trimClip({ x0: 0.02, y0: 0.02, x1: 0.99, y1: 0.99 }, { width: 800, height: 600 }), { width: 800, height: 600 })).toBe(false);
    expect(inkShareOfPixels(new Uint8Array(30 * 20 * 3).fill(250), 30, 20, 3)).toBeNull();
  });
});

describe("plot sheet plan --crop auto", () => {
  const { ok, fails, root } = useJob();
  const b01 = () => allSheets(readPlot(path.join(root(), FILE)).document as never).find((s) => s.id === "B01" || s.id === "B1")!;

  it("trims a picture plan to its drawing, and says so when there is nothing to trim", async () => {
    const s = scan();
    const file = path.join(mkdtempSync(path.join(tmpdir(), "plot-trim-")), "scan.png");
    writeFileSync(file, encodeScanPng({ width: s.width, height: s.height, channels: 3, pixels: s.rgb }));
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    const placed = b01().viewport.underlay!.placement;
    await ok("sheet", "plan", JOB, "B01", "--crop", "auto");
    const clip = b01().viewport.underlay!.clip!;
    expect(clip.x0).toBeGreaterThan(280);
    expect(clip.x0).toBeLessThan(300);
    expect(clip.x1).toBeGreaterThan(500);
    expect(clip.x1).toBeLessThan(520);
    expect(b01().viewport.underlay!.placement).toEqual(placed);
    expect(JSON.stringify(await fails("sheet", "plan", JOB, "B01", "--crop", "auto", "--file", file))).toMatch(/already on the Sheet/);
  });
});
