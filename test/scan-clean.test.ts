import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { decodePngRgb } from "../src/document/pdf-write.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { cleanScan, encodeScanPng, measureGround } from "../src/document/scan-clean.ts";
import { allSheets } from "../src/document/sheet.ts";
import { decodeUnderlayBytes } from "../src/document/underlay.ts";

// Clean scan: Alpine B02 came in with gray paper and specks over the whole ground; the rebuild cleaned it by hand.

/** A gray scan: paper at `paper`, with helpers to ink it. */
function scan(width: number, height: number, paper = 205) {
  const rgb = new Uint8Array(width * height * 3).fill(paper);
  const ink = (x: number, y: number, w: number, h: number, tone = 20): void => {
    for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) rgb.fill(tone, (yy * width + xx) * 3, (yy * width + xx) * 3 + 3);
  };
  return { width, height, rgb, ink };
}
const at = (out: { width: number; pixels: Uint8Array }, x: number, y: number): number => out.pixels[y * out.width + x]!;
const CLEAN = { ground: 0.7, speckIn: 0.03, darken: 0 };

describe("clean scan, the pixels", () => {
  it("measures the paper's tone and makes it white, and keeps gray line work gray", () => {
    const s = scan(400, 300);
    s.ink(50, 50, 300, 4); // a black wall
    s.ink(50, 100, 300, 4, 110); // a gray line
    const ground = measureGround(s);
    expect(ground).toBeGreaterThan(0.6);
    expect(ground).toBeLessThan(0.8);
    const out = cleanScan(s, 100, { ground, speckIn: 0, darken: 0 });
    expect(out.channels).toBe(1);
    expect(at(out, 10, 10)).toBe(255);
    expect(at(out, 100, 51)).toBeLessThan(40);
    expect(at(out, 100, 101)).toBeGreaterThan(120);
    expect(at(out, 100, 101)).toBeLessThan(200);
  });

  it("wipes a lone dark speck and pale grain, and leaves a dot with ink close by", () => {
    // 100 pixels to the inch: a speck is up to 3 pixels.
    const s = scan(400, 300);
    s.ink(100, 100, 2, 2); // a lone dark speck
    s.ink(200, 100, 6, 6, 150); // pale grain, larger
    s.ink(50, 200, 300, 4); // a wall
    s.ink(120, 195, 2, 2); // a dot a pixel off the wall: part of the drawing
    s.ink(300, 100, 2, 2); // two dots of a dotted line
    s.ink(306, 100, 2, 2);
    s.ink(100, 30, 12, 12); // a mark larger than a speck
    const out = cleanScan(s, 100, CLEAN);
    expect(out.specks).toBe(2);
    expect(at(out, 100, 100)).toBe(255);
    expect(at(out, 202, 102)).toBe(255);
    expect(at(out, 120, 195)).toBeLessThan(60);
    expect(at(out, 300, 100)).toBeLessThan(60);
    expect(at(out, 306, 100)).toBeLessThan(60);
    expect(at(out, 105, 35)).toBeLessThan(60);
  });

  it("darkens thin gray lines when asked", () => {
    const s = scan(200, 100, 255);
    s.ink(20, 50, 160, 2, 150);
    const plain = cleanScan(s, 100, { ground: 1, speckIn: 0, darken: 0 });
    const dark = cleanScan(s, 100, { ground: 1, speckIn: 0, darken: 0.5 });
    expect(at(plain, 50, 50)).toBe(150);
    expect(at(dark, 50, 50)).toBeLessThan(110);
    expect(at(dark, 50, 20)).toBe(255);
  });

  it("keeps a colored plan's colors and writes a PNG Plot reads back", () => {
    const s = scan(60, 40, 255);
    s.rgb.set([200, 30, 30], (10 * 60 + 10) * 3);
    s.ink(20, 20, 30, 3);
    const out = cleanScan(s, 100, { ground: 1, speckIn: 0, darken: 0 });
    expect(out.channels).toBe(3);
    const back = decodePngRgb(encodeScanPng(out))!;
    expect([back.width, back.height]).toEqual([60, 40]);
    expect(Array.from(back.rgb.subarray((10 * 60 + 10) * 3, (10 * 60 + 10) * 3 + 3))).toEqual([200, 30, 30]);
    expect(back.rgb[(21 * 60 + 30) * 3]).toBe(20);
    const gray = cleanScan(scan(60, 40), 100, CLEAN);
    const grayBack = decodePngRgb(encodeScanPng(gray))!;
    expect(grayBack.rgb.every((v) => v === 255)).toBe(true);
  });
});

const { ok, fails, root } = useJob();
const b01 = () => allSheets(readPlot(path.join(root(), FILE)).document as never).find((s) => s.id === "B01" || s.id === "B1")!;

describe("plot sheet clean-scan", () => {
  const dirty = (): string => {
    const s = scan(600, 400);
    s.ink(60, 60, 480, 5);
    s.ink(60, 60, 5, 280);
    for (let k = 0; k < 40; k += 1) s.ink(100 + ((k * 37) % 400), 100 + ((k * 53) % 250), 1, 1, 60);
    const file = path.join(mkdtempSync(path.join(tmpdir(), "plot-scan-")), "scan.png");
    writeFileSync(file, encodeScanPng({ width: 600, height: 400, channels: 3, pixels: s.rgb }));
    return file;
  };

  it("cleans a picture plan, keeps the scan, cleans again from the scan, and --off puts it back", async () => {
    await ok("sheet", "plan", JOB, "B01", "--file", dirty(), "--fit");
    const before = b01().viewport.underlay!;
    const done = await ok("sheet", "clean-scan", JOB, "B01", "--speck", "0.05");
    expect(done.cleaned[0]).toMatchObject({ sheet: "B01", speck: 0.05, darken: 0 });
    expect(done.cleaned[0].specksWiped).toBeGreaterThan(30);
    const after = b01().viewport.underlay!;
    expect(after.source.asScanned!.bytesBase64).toBe(before.source.bytesBase64);
    expect(after.placement).toEqual(before.placement);
    expect([after.source.width, after.source.height]).toEqual([before.source.width, before.source.height]);
    const pixels = decodePngRgb(decodeUnderlayBytes(after.source.bytesBase64))!;
    expect(pixels.rgb[(10 * 600 + 10) * 3]).toBe(255);
    expect(pixels.rgb[(62 * 600 + 300) * 3]).toBeLessThan(40);
    // With no flag it reads the settings back.
    expect(await ok("sheet", "clean-scan", JOB, "B01")).toEqual([{ sheet: "B01", cleaned: true, ground: done.cleaned[0].ground, speck: 0.05, darken: 0 }]);
    // Again with no specks wiped: it starts from the scan, so they are back, and the scan is still the first one.
    const again = await ok("sheet", "clean-scan", JOB, "all", "--speck", "0");
    expect(again.cleaned[0].specksWiped).toBe(0);
    expect(b01().viewport.underlay!.source.asScanned!.bytesBase64).toBe(before.source.bytesBase64);
    await ok("sheet", "clean-scan", JOB, "B01", "--off");
    expect(b01().viewport.underlay!.source).toEqual(before.source);
  });

  it("is one undo step", async () => {
    await ok("sheet", "plan", JOB, "B01", "--file", dirty(), "--fit");
    const before = b01().viewport.underlay!.source;
    await ok("sheet", "clean-scan", JOB, "B01");
    await ok("undo", JOB);
    expect(b01().viewport.underlay!.source).toEqual(before);
  });

  it("says what it is for on a PDF plan, and that --off needs a cleaned plan", async () => {
    expect(JSON.stringify(await fails("sheet", "clean-scan", JOB, "B01"))).toMatch(/no picture plan/);
    await ok("sheet", "plan", JOB, "B01", "--file", dirty(), "--fit");
    expect(JSON.stringify(await fails("sheet", "clean-scan", JOB, "B01", "--off"))).toMatch(/not on/);
    expect(JSON.stringify(await fails("sheet", "clean-scan", JOB, "B01", "--ground", "20"))).toMatch(/50 to 100/);
  });
});
