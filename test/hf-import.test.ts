import { describe, expect, it } from "vitest";
import { defaultStencil } from "../src/document/device.ts";
import { deviceWordsOf, namesADevice, roomsFromPlans, type PlanRead } from "../src/sheet/room-match.ts";

/** Rocket (ClickUp job 146 gap 8): the design's camera tags became Locations "Ms-dual-1" and "Wap". */
describe("room finder skips words that name a device", () => {
  const words = deviceWordsOf({ devices: [{ name: "C-1-01" }] as never, stencil: defaultStencil() });
  it.each(["MS-DUAL-1", "C-1-01", "WAP", "WAP 3", "CR-2-14"])("%s names a device", (text) => expect(namesADevice(text, words)).toBe(true));
  it.each(["OFFICE 104", "LOBBY", "IDF-1", "MDF", "CLASSROOM", "STAIR 2", "MECH-ELEC"])("%s is a room", (text) => expect(namesADevice(text, words)).toBe(false));

  it("fills the room, not the tag beside the camera", async () => {
    const doc = {
      stencil: defaultStencil(),
      devices: [{ id: "d1", name: "C-1-01", placement: { kind: "placed", sheetId: "s1", xIn: 5, yIn: 5, widthIn: 0.3, heightIn: 0.3 }, fields: {} }],
      sections: [{ letter: "B", sheets: [{ id: "s1", shapes: [], viewport: { underlay: { source: { kind: "pdf", fileName: "a.pdf", page: 1, bytesBase64: "" }, placement: { xIn: 0, yIn: 0, widthIn: 20, heightIn: 10 } } } }] }],
    };
    const label = (text: string, xIn: number) => ({ text, xIn, yIn: 5, px: xIn, py: 5, box: [xIn, 5, xIn, 5] as const });
    const read = async (): Promise<PlanRead> => ({ labels: [label("MS-DUAL-1", 5.2), label("WAP", 5.1), label("LIBRARY", 6.5)], mask: null, pxPerIn: 1, x0: 0, y0: 0 });
    expect(await roomsFromPlans(doc as never, read)).toEqual([{ deviceId: "d1", room: "Library" }]);
  });
});

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, PDFName, StandardFonts } from "pdf-lib";
import { runCommand } from "../src/agent/commands.ts";
import { colorName, markupGroup } from "../src/agent/markups.ts";

/** A page with Bluebeam-style markups: [subtype, rgb 0..1, rect in PDF units (bottom-left), line ends]. */
async function markupPdf(file: string, marks: [string, number[], number[], number[]?][], words: [string, number, number][]): Promise<void> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([600, 400]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const [text, x, y] of words) page.drawText(text, { x, y, size: 10, font });
  const annots = marks.map(([subtype, c, rect, line]) => pdf.context.register(pdf.context.obj({ Type: "Annot", Subtype: subtype, Rect: rect, C: c, ...(line ? { L: line } : {}) })));
  page.node.set(PDFName.of("Annots"), pdf.context.obj(annots));
  writeFileSync(file, await pdf.save());
}

/** OneKey Omega (ClickUp job 85 gap 5): the layout lives as Bluebeam markups keyed by colour; devs.py read them by hand. */
describe("device import --markups", () => {
  it("names groups by colour and shape", () => {
    expect(colorName("#ff8000")).toBe("orange");
    expect(markupGroup({ subtype: "Circle", color: "#fe0101" })).toBe("red-circle");
    expect(markupGroup({ subtype: "Line", color: "#0000ff" })).toBe("blue-arrow");
  });

  it("places mapped groups, maps a legend group, aims an arrow, and lists the rest", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-mk-"));
    try {
      const ok = async (...argv: string[]) => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
      const file = path.join(root, "marked.pdf");
      await markupPdf(file, [
        ["Circle", [1, 0, 0], [100, 290, 110, 300]],
        ["Circle", [1, 0, 0], [200, 290, 210, 300]],
        ["Square", [0, 0, 1], [300, 200, 310, 210]],
        ["Line", [1, 0, 0.5], [395, 95, 445, 105], [400, 100, 440, 100]],
        ["Circle", [0, 1, 0], [150, 150, 160, 160]],
        ["Circle", [0, 1, 0], [500, 40, 508, 48]],
        ["Square", [0, 0, 0], [10, 10, 590, 390]],
      ], [["WAP", 512, 41]]);
      await ok("job", "new", "M", "--name", "M");
      await ok("sheet", "plan", "M", "B01", "--file", file, "--fit");
      const got = await ok("device", "import", "M", "--markups", file, "--sheet", "B01", "--map", "red-circle=C,blue-square=CR");
      expect(got.placed).toEqual({ C: 2, CR: 1, WAP: 1 });
      expect(got.legend).toEqual({ "green-circle": "WAP" });
      expect(got.groups["magenta-arrow"]).toBe(1);
      expect(got.skipped.map((s: any) => s.category)).toEqual(["magenta-arrow"]);
      // A second import skips what is placed already.
      const again: any = await runCommand(root, ["device", "import", "M", "--markups", file, "--sheet", "B01", "--map", "red-circle=C,blue-square=CR,magenta-arrow=C"]);
      expect(again.ok, JSON.stringify(again)).toBe(true);
      expect(again.result.placed).toEqual({ C: 1 });
      expect(again.result.aimed).toBe(1);
    } finally { rmSync(root, { recursive: true, force: true }); }
  }, 120_000);
});

import { verkadaModel } from "../src/agent/verkada-csv.ts";

/** Bunge (ClickUp job 83 gap 1): Verkada Command's export, in its own columns, lands as unplaced Devices. */
describe("device import --verkada-csv", () => {
  it.each([["CD63-512E-HW", "CD63-E"], ["CY63-1TBE-HW", "CY63-E"], ["CB62-512TE-HW", "CB62-TE"], ["TD33-HW", "TD33"], ["BZ11-HW", "BZ11"]])("%s is the %s", (sku, model) => expect(verkadaModel(sku)).toBe(model));

  it("adds each device unplaced, by exact model, and lists the rest", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-vk-"));
    try {
      const ok = async (...argv: string[]) => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
      const file = path.join(root, "export.csv");
      const head = "Project Name,Location Name,Plan Name,Product Line,Product Series,SKU,SKU2,MSRP,Device ID,Column3,Column4,Column5,";
      const row = (line: string, sku: string, id: string) => `Bunge,"125 Sandford Ave, Kearny, NJ",Plan,${line},,${sku},${sku},"$1,499 ",${id},,,,`;
      writeFileSync(file, [head, row("Video Security", "CD63-512E-HW", "id-1"), row("Video Security", "LIC-CAM-5Y-CAP", "id-1"), row("Video Security", "ACC-MNT-POLE-1", "id-1"), row("Video Security", "CY63-1TBE-HW", "id-2"), row("Video Security", "CD62-256E-HW", "id-4"), row("Intercom", "TD33-HW", "id-3"), row("New Alarms", "LIC-BX-MA-5Y-CAP", "")].join("\n"));
      await ok("job", "new", "V", "--name", "V");
      const got = await ok("device", "import", "V", "--verkada-csv", file, "--map", "TD33=IC");
      expect(got.added).toEqual({ "Verkada CD63-E": 1, "Verkada CY63-E": 1, IC: 1 });
      // The CD62-E is not a Block: listed, never swapped for the CD53-E.
      expect(got.skipped).toEqual([{ sku: "CD62-256E-HW", why: 'no Block named CD62-E: give --map "CD62-E=<Block>"' }]);
      expect(got.notDevices).toEqual({ "LIC-CAM-5Y-CAP": 1, "ACC-MNT-POLE-1": 1, "LIC-BX-MA-5Y-CAP": 1 });
      const list = await ok("device", "list", "V");
      const devices = (list.devices ?? list) as any[];
      expect(devices.length).toBe(3);
      expect(JSON.stringify(devices)).not.toContain("\"sheet\":\"B01\"");
      const again = await ok("device", "import", "V", "--verkada-csv", file, "--map", "TD33=IC,CD62-E=Verkada CD53-E");
      expect(again.added).toEqual({ "Verkada CD53-E": 1 });
    } finally { rmSync(root, { recursive: true, force: true }); }
  }, 120_000);
});

import { decodePngRgb } from "../src/document/pdf-write.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { eraseColors, encodeScanPng } from "../src/document/scan-clean.ts";
import { decodeUnderlayBytes } from "../src/document/underlay.ts";

/** Old markup baked into a picture plan (St. Leo's job 16 gap 11, Noor job 22 gap 1, Ladacin job 74 gap 1, South Amboy job 20 gap 11). */
describe("clean-scan --erase-color", () => {
  /** White paper, a black wall across, and a red tag over the wall. */
  const plan = (w = 60, h = 40) => {
    const rgb = new Uint8Array(w * h * 3).fill(255);
    const put = (x: number, y: number, c: number[]) => rgb.set(c, (y * w + x) * 3);
    for (let x = 0; x < w; x += 1) for (let y = 19; y <= 20; y += 1) put(x, y, [0, 0, 0]);
    for (let x = 20; x < 30; x += 1) for (let y = 10; y < 30; y += 1) put(x, y, [230, 20, 25]);
    return { width: w, height: h, rgb };
  };
  const at = (p: { width: number; rgb: ArrayLike<number> }, x: number, y: number) => [p.rgb[(y * p.width + x) * 3], p.rgb[(y * p.width + x) * 3 + 1], p.rgb[(y * p.width + x) * 3 + 2]];

  it("fills a wiped tag from the paper and the wall round it", () => {
    const { picture, erased } = eraseColors(plan(), { colors: ["#ff0000"], tolerance: 60 });
    expect(erased).toBe(200);
    expect(at(picture, 25, 12)).toEqual([255, 255, 255]);
    // The wall runs through where the tag was, still dark.
    expect(at(picture, 25, 19)[0]).toBeLessThan(140);
    // Too far from the colour: nothing goes.
    expect(eraseColors(plan(), { colors: ["#0000ff"], tolerance: 60 }).erased).toBe(0);
  });

  it("is a clean-scan setting: kept, read back, and taken off with none", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-er-"));
    try {
      const ok = async (...argv: string[]) => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
      const bad = async (...argv: string[]) => { const r: any = await runCommand(root, argv); expect(r.ok).toBe(false); return JSON.stringify(r); };
      const p = plan(600, 400);
      const file = path.join(root, "aerial.png");
      writeFileSync(file, encodeScanPng({ width: 600, height: 400, channels: 3, pixels: p.rgb as Uint8Array }));
      await ok("job", "new", "S", "--name", "S");
      await ok("sheet", "plan", "S", "B01", "--file", file, "--fit");
      expect(await bad("sheet", "clean-scan", "S", "B01", "--erase-color", "reddish")).toContain("hex");
      const done = await ok("sheet", "clean-scan", "S", "B01", "--erase-color", "ff0000", "--tolerance", "80");
      expect(done.cleaned[0]).toMatchObject({ erase: ["#ff0000"], tolerance: 80, pixelsErased: 200 });
      const b01 = () => (readPlot(path.join(root, "S", "S.plt")).document as any).sections.flatMap((s: any) => s.sheets).find((s: any) => s.id === "B01" || s.id === "B1");
      const px = decodePngRgb(decodeUnderlayBytes(b01().viewport.underlay.source.bytesBase64))!;
      expect(at(px as never, 25, 12)).toEqual([255, 255, 255]);
      expect(b01().viewport.underlay.source.clean.erase).toEqual({ colors: ["#ff0000"], tolerance: 80 });
      // Another setting keeps the erase.
      expect((await ok("sheet", "clean-scan", "S", "B01", "--darken", "20")).cleaned[0].erase).toEqual(["#ff0000"]);
      await ok("sheet", "clean-scan", "S", "B01", "--erase-color", "none");
      expect(b01().viewport.underlay.source.clean.erase).toBeUndefined();
      await ok("undo", "S");
      expect(b01().viewport.underlay.source.clean.erase).toEqual({ colors: ["#ff0000"], tolerance: 80 });
    } finally { rmSync(root, { recursive: true, force: true }); }
  }, 120_000);
});
