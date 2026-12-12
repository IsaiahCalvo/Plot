import { writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { headlessNotesSpot } from "../src/agent/notes-settle-cli.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";

/**
 * KAL-689, Bellmawr B06: the desk set the notes top left, and the issued PDF printed them bottom left. Bellmawr's plan
 * is a flattened Visio page: one big floor plan picture with the old set's words drawn over it. The desk reads the
 * picture's real pixels and leaves out the marks the Plan marks Layer hides. The command line took the whole picture
 * as ink, and read the hidden words too, so it found only the strip of paper beside the picture blank.
 */

const { ok, root } = useJob();
const docNow = () => readPlot(path.join(root(), FILE)).document as never;
const b01 = () => allSheets(docNow()).find((s) => s.id === "B01" || s.id === "B1")!;

/** A white PNG with a black block in one corner: `block` is [x0, y0, x1, y1] in pixels. */
function whitePng(width: number, height: number, block: readonly [number, number, number, number]): Uint8Array {
  const raw = new Uint8Array((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inside = x >= block[0] && x < block[2] && y >= block[1] && y < block[3];
      raw.fill(inside ? 0 : 255, y * (width * 3 + 1) + 1 + x * 3, y * (width * 3 + 1) + 4 + x * 3);
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const chunk = (type: string, data: Uint8Array): Uint8Array => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    out.set([...type].map((ch) => ch.charCodeAt(0)), 4);
    out.set(data, 8);
    let crc = 0xffffffff;
    for (const byte of out.subarray(4, 8 + data.length)) crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
    view.setUint32(8 + data.length, (crc ^ 0xffffffff) >>> 0);
    return out;
  };
  const ihdr = new Uint8Array(13);
  new DataView(ihdr.buffer).setUint32(0, width);
  new DataView(ihdr.buffer).setUint32(4, height);
  ihdr.set([8, 2], 8);
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array())];
  const png = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    png.set(part, at);
    at += part.length;
  }
  return png;
}

/**
 * A 1200 x 800 pt page, as wide as the Sheet's Viewport, all one floor plan picture: white but for its drawn part
 * in the bottom left. `word`: an old set's word over the picture's top right, as Bellmawr's "Existing Verkada"
 * labels sit.
 */
async function visioPage(file: string, word: boolean): Promise<void> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const page = doc.addPage([1200, 800]);
  const picture = await doc.embedPng(whitePng(120, 80, [0, 40, 60, 80]));
  page.drawImage(picture, { x: 0, y: 0, width: 1200, height: 800 });
  if (word) page.drawText("Existing Verkada", { x: 850, y: 730, size: 40 });
  writeFileSync(file, await doc.save());
}

/** The Sheet with its untouched notes standing at the bottom left, where an earlier plan left blank paper. */
function notesBottomLeft(sheet: ReturnType<typeof b01>) {
  const view = viewportBoxInches(sheet);
  return { ...sheet, notes: { ...sheet.notes!, xIn: view.x + 0.25, yIn: view.y + view.h - 0.25 - sheet.notes!.heightIn } };
}

describe("KAL-689: notes print where the desk puts them on a picture plan", () => {
  it("reads a PDF's floor plan picture by its pixels, so its blank paper takes the notes", async () => {
    const file = path.join(root(), "visio-plan.pdf");
    await visioPage(file, false);
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    const sheet = notesBottomLeft(b01());
    expect(sheet.notes.placed).toBe(false);
    const spot = await headlessNotesSpot(docNow(), sheet);
    const view = viewportBoxInches(sheet);
    // The picture is drawn on only at the bottom left, under the notes: they move to its blank top right, at their
    // own width. As one box of ink the picture left no corner blank, and the notes stayed on the drawing.
    expect(spot).toBeDefined();
    expect(spot!.widthIn).toBeUndefined();
    expect(spot!.xIn).toBeGreaterThan(view.x + view.w / 2);
    expect(spot!.yIn).toBeLessThan(view.y + view.h / 2);
  }, 120_000);

  it("leaves out the old set's words when the Plan marks Layer hides them", async () => {
    const file = path.join(root(), "visio-marked.pdf");
    await visioPage(file, true);
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    const view = viewportBoxInches(b01());
    expect(b01().notes!.xIn).toBeGreaterThan(view.x + view.w / 2);
    const shown = await headlessNotesSpot(docNow(), b01());
    // With the marks showing, the word sits in the top right, so the notes leave for the top left.
    expect(shown).toBeDefined();
    expect(shown!.xIn).toBeLessThan(view.x + view.w / 2);
    expect(shown!.yIn).toBeLessThan(view.y + view.h / 2);
    await ok("sheet", "layer", JOB, "B01", "Plan marks", "--hide");
    // With the marks hidden, the top right is blank, as the desk shows it: the notes stay there.
    expect(await headlessNotesSpot(docNow(), b01())).toBeUndefined();
  }, 120_000);
});
