import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { decodePngRgb } from "../src/document/pdf-write.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { allSheets } from "../src/document/sheet.ts";
import { decodeUnderlayBytes } from "../src/document/underlay.ts";
import { cleanScan, cleansTones, encodeScanPng, normalizeClean, turnOnly, type ScanPicture } from "../src/document/scan-clean.ts";
import { clampTurn, findTilt, turnPicture } from "../src/document/scan-tilt.ts";

/** A plan of walls: an outline, two rooms and a corridor, on gray paper, drawn level. */
function plan(width = 1200, height = 800): ScanPicture {
  const rgb = new Uint8Array(width * height * 3).fill(225);
  const ink = (x0: number, y0: number, x1: number, y1: number): void => {
    for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) rgb.fill(30, (y * width + x) * 3, (y * width + x) * 3 + 3);
  };
  const wall = 6;
  ink(100, 100, 1100, 100 + wall);
  ink(100, 700 - wall, 1100, 700);
  ink(100, 100, 100 + wall, 700);
  ink(1100 - wall, 100, 1100, 700);
  ink(500, 100, 500 + wall, 450);
  ink(800, 100, 800 + wall, 450);
  ink(100, 450, 1100, 450 + wall);
  // A few words and a door swing that run any way.
  for (let i = 0; i < 300; i += 1) ink(200 + (i % 60) * 3, 550 + Math.floor(i / 60) * 6, 202 + (i % 60) * 3, 552 + Math.floor(i / 60) * 6);
  return { width, height, rgb };
}

describe("straighten a tilted picture plan", () => {
  it("finds the turn that brings a crooked scan's walls level", () => {
    const level = plan();
    expect(findTilt(level)).toBe(0);
    // Scanned 2 degrees clockwise: turning it 2 counter-clockwise levels it.
    expect(findTilt(turnPicture(level, 2))).toBeCloseTo(-2, 1);
    expect(findTilt(turnPicture(level, -0.7))).toBeCloseTo(0.7, 1);
    expect(findTilt(turnPicture(level, 6.5))).toBeCloseTo(-6.5, 1);
  });

  it("says nothing on a blank picture", () => {
    expect(findTilt({ width: 200, height: 100, rgb: new Uint8Array(200 * 100 * 3).fill(250) })).toBe(0);
  });

  it("turns the picture in place, the same size, with white corners", () => {
    const turned = turnPicture(plan(), 5);
    expect([turned.width, turned.height]).toEqual([1200, 800]);
    expect([turned.rgb[0], turned.rgb[1], turned.rgb[2]]).toEqual([255, 255, 255]);
    // Turned back, the walls are level again.
    expect(findTilt(turnPicture(turned, -5))).toBe(0);
  });

  it("keeps the turn in Clean scan's setting, and a turn alone keeps every tone", () => {
    expect(clampTurn(40)).toBe(15);
    expect(clampTurn(-1.234)).toBe(-1.25);
    expect(clampTurn(0.01)).toBe(0);
    expect(normalizeClean({ ground: 0.8, speckIn: 0.01, darken: 0, turnDeg: 2.02 }).turnDeg).toBe(2);
    expect(normalizeClean({ ground: 0.8, speckIn: 0.01, darken: 0, turnDeg: "x" }).turnDeg).toBeUndefined();
    expect(cleansTones(turnOnly(2))).toBe(false);
    expect(cleansTones({ ground: 0.85, speckIn: 0, darken: 0 })).toBe(true);
    const crooked = turnPicture(plan(), 3);
    const cleaned = cleanScan(crooked, 100, turnOnly(-3));
    // The middle of a wall is ink, and paper away from walls keeps its own gray.
    expect(cleaned.pixels[(103 * 1200 + 600) * cleaned.channels]).toBeLessThan(80);
    expect(cleaned.pixels[(300 * 1200 + 300) * cleaned.channels]).toBe(225);
  });
});

describe("plot sheet clean-scan --straighten", () => {
  const { ok, fails, root } = useJob();
  const b01 = () => allSheets(readPlot(path.join(root(), FILE)).document as never).find((s) => s.id === "B01" || s.id === "B1")!;
  const crookedFile = (): string => {
    const turned = turnPicture(plan(), 2.5);
    const file = path.join(mkdtempSync(path.join(tmpdir(), "plot-tilt-")), "crooked.png");
    writeFileSync(file, encodeScanPng({ width: turned.width, height: turned.height, channels: 3, pixels: turned.rgb as Uint8Array }));
    return file;
  };

  it("turns a crooked scan level by its walls, leaves its tones, and keeps the turn when cleaned", async () => {
    await ok("sheet", "plan", JOB, "B01", "--file", crookedFile(), "--fit");
    const before = b01().viewport.underlay!;
    const done = await ok("sheet", "clean-scan", JOB, "B01", "--straighten", "auto");
    expect(done.cleaned[0].straighten).toBeCloseTo(-2.5, 1);
    const after = b01().viewport.underlay!;
    expect(after.source.clean).toMatchObject({ ground: 1, speckIn: 0, darken: 0 });
    expect(after.placement).toEqual(before.placement);
    const pixels = decodePngRgb(decodeUnderlayBytes(after.source.bytesBase64))!;
    expect(findTilt(pixels)).toBe(0);
    // Paper keeps its gray: only the turn was asked.
    expect(pixels.rgb[(300 * 1200 + 300) * 3]).toBe(225);
    // The corners the turn brought in are the scan's own paper, not white wedges.
    expect(pixels.rgb[0]).toBe(225);
    // Cleaning after keeps the turn.
    const cleaned = await ok("sheet", "clean-scan", JOB, "B01", "--speck", "0.02");
    expect(cleaned.cleaned[0].straighten).toBeCloseTo(-2.5, 1);
    expect(cleaned.cleaned[0].ground).toBeLessThan(100);
    await ok("sheet", "clean-scan", JOB, "B01", "--straighten", "1.5");
    expect(b01().viewport.underlay!.source.clean!.turnDeg).toBe(1.5);
    expect(JSON.stringify(await fails("sheet", "clean-scan", JOB, "B01", "--straighten", "40"))).toMatch(/-15 to 15/);
  });
});
