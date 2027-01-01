import { writeFileSync } from "node:fs";
import path from "node:path";
import { zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { allSheets } from "../src/document/sheet.ts";
import { asWipeout, ringColor, wipeoutsFirst } from "../src/document/wipeout.ts";

/**
 * Noor-Ul-Iman add-on, shared gap S20: a System Surveyor aerial carries the
 * survey's old symbols, cones and callouts baked into the picture. A Wipeout
 * (AutoCAD WIPEOUT) hides one in the picture's own color, under Plot's symbols.
 */

const GRASS = [60, 140, 60] as const;
const MARK = [230, 200, 0] as const;

/** A grass-green RGB PNG with a yellow square mark in its middle, written by hand. */
function fieldPng(width: number, height: number): Uint8Array {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (bytes: Uint8Array): number => {
    let c = 0xffffffff;
    for (const b of bytes) c = crcTable[(c ^ b) & 255]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Uint8Array): Uint8Array => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(data, 8);
    view.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  new DataView(ihdr.buffer).setUint32(0, width);
  new DataView(ihdr.buffer).setUint32(4, height);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const row = width * 3 + 1;
  const raw = new Uint8Array(row * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inMark = Math.abs(x - width / 2) < width * 0.05 && Math.abs(y - height / 2) < height * 0.05;
      raw.set(inMark ? MARK : GRASS, y * row + 1 + x * 3);
    }
  }
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlibSync(raw)), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const { ok, fails, root } = useJob();
const hex = (rgb: readonly number[]) => `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
const b01 = () => allSheets(readPlot(path.join(root(), FILE)).document as never).find((s) => s.id === "B01" || s.id === "B1")!;
const act = (action: Record<string, unknown>) => ok("act", JOB, "--action", JSON.stringify({ ...action, sheetId: b01().id }));

describe("a Wipeout over a picture plan (S20)", () => {
  it("hides the old mark in the grass color round it, prints no outline and paints at the back", async () => {
    const file = path.join(root(), "aerial.png");
    writeFileSync(file, fieldPng(400, 300));
    const fit = await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    const box = fit.plan.box;
    // A Shape drawn first still paints over the Wipeout drawn after it.
    await act({ type: "drawLine", a: { xIn: box.x + 1, yIn: box.y + 1 }, b: { xIn: box.x + 5, yIn: box.y + 1 } });
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const made = await ok("shape", "wipeout", JOB, "B01", "--box", `${cx - box.w * 0.08},${cy - box.h * 0.08},${box.w * 0.16},${box.h * 0.16}`);
    expect(made.wipeouts).toHaveLength(1);
    const sheet = b01();
    const wipe = sheet.shapes.find((s) => s.wipeout)!;
    expect(wipe.geom.kind).toBe("rectangle");
    expect(wipe.fill).toEqual({ kind: "solid", color: hex(GRASS) });
    expect(wipe.stroke.opacity).toBe(0);
    expect(wipeoutsFirst(sheet.shapes)[0]!.id).toBe(wipe.id);
  });

  it("turns drawn closed Shapes into Wipeouts, and refuses a line", async () => {
    const file = path.join(root(), "aerial.png");
    writeFileSync(file, fieldPng(400, 300));
    const box = (await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit")).plan.box;
    await act({ type: "drawPolygon", points: [{ xIn: box.x + 1, yIn: box.y + 1 }, { xIn: box.x + 2, yIn: box.y + 1 }, { xIn: box.x + 1.5, yIn: box.y + 2 }] });
    await act({ type: "drawLine", a: { xIn: box.x + 3, yIn: box.y + 3 }, b: { xIn: box.x + 4, yIn: box.y + 3 } });
    const [poly, line] = b01().shapes;
    const bad = await fails("shape", "wipeout", JOB, "B01", "--ids", line!.id);
    expect(bad.error).toMatch(/Rectangle, a closed Polyline or an Ellipse/);
    await ok("shape", "wipeout", JOB, "B01", "--ids", poly!.id, "--color", "5a5f63");
    const again = b01().shapes.find((s) => s.id === poly!.id)!;
    expect(again.wipeout).toBe(true);
    expect(again.fill).toEqual({ kind: "solid", color: "#5a5f63" });
  });

  it("reads a JPEG aerial's color too", async () => {
    const fit = await ok("sheet", "plan", JOB, "B01", "--file", path.resolve("test/fixtures/grass.jpg"), "--fit");
    const box = fit.plan.box;
    await ok("shape", "wipeout", JOB, "B01", "--box", `${box.x + 2},${box.y + 2},1,1`);
    const fill = b01().shapes.find((s) => s.wipeout)!.fill as { color: string };
    const rgb = [1, 3, 5].map((i) => Number.parseInt(fill.color.slice(i, i + 2), 16));
    // JPEG rounds a little; the grass is 3c8c3c.
    rgb.forEach((c, i) => expect(Math.abs(c - GRASS[i]!)).toBeLessThanOrEqual(3));
  });

  it("is white on a plan with no picture", async () => {
    await ok("shape", "wipeout", JOB, "B01", "--points", "10,8 12,8 12,9.5");
    expect(b01().shapes[0]!.fill).toEqual({ kind: "solid", color: "#ffffff" });
  });
});

describe("the color round a box", () => {
  it("takes the ring's median, not the mark inside", () => {
    const color = ringColor({ u0: 0.4, v0: 0.4, u1: 0.6, v1: 0.6 }, (u, v) => (Math.abs(u - 0.5) < 0.1 && Math.abs(v - 0.5) < 0.1 ? [255, 255, 0] : [10, 20, 30]));
    expect(color).toBe("#0a141e");
  });

  it("keeps a Wipeout's place in a saved file", () => {
    const shape = asWipeout({ id: "w", layerId: "layer-shapes", stroke: { weightIn: 0.01, dash: [], color: "#000000" }, geom: { kind: "rectangle", a: { xIn: 0, yIn: 0 }, b: { xIn: 1, yIn: 1 } } }, "#123456");
    expect(JSON.parse(JSON.stringify(shape)).wipeout).toBe(true);
  });
});
