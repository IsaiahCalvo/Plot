import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { withDeviceField } from "../src/document/device.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { resolveNoteText } from "../src/document/note-refs.ts";
import { patchingRowsOf } from "../src/document/patching.ts";
import { patchingPrintCell } from "../src/document/patching-print.ts";
import { ceilingTypeWord } from "../src/document/set-schedules/camera.ts";
import { setScheduleOf, tableRows } from "../src/document/set-schedules/index.ts";
import { typicalOf, type SetScheduleHost } from "../src/document/set-schedules/table.ts";
import { allSheets } from "../src/document/sheet.ts";

/** UI audit 14: round 13's Left list (docs/ui/audit-ui/ROUND-14.md). */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const run = (document: PlotDocument, action: unknown): PlotDocument => applyAction({ document, action: action as never });

beforeAll(() => {
  sample();
}, 180000);

describe("UI audit 14", { timeout: 60000 }, () => {
  it("warns at Issue when a note names the Legend and he deleted it", () => {
    const legend = allSheets(sample()).find((sheet) => sheet.kind === "legend")!;
    const noted = run(sample(), { type: "addNoteItem", sheetId: "B1", text: "See {sheet:legend} for symbols." });
    expect(setWarnings(noted).filter((w) => w.kind === "noteRef")).toEqual([]);
    const gone = run(noted, { type: "deleteSheet", sheetId: legend.id, devices: "unplace" });
    expect(resolveNoteText(gone, "See {sheet:legend} for symbols.").text).toBe("See the Legend for symbols.");
    const words = setWarnings(gone).filter((w) => w.kind === "noteRef").map(setWarningText);
    expect(words).toHaveLength(1);
    expect(words[0]).toMatch(/^Note \d+ on B01 points at the Legend, and the set has none\. It prints "the Legend" instead\.$/);
  });

  it("still lets general note 3 say \"the riser\" before a job has one", () => {
    const resolved = resolveNoteText({ sections: [] }, "See {sheet:riser} for closets.");
    expect([resolved.text, resolved.bad]).toEqual(["See the riser for closets.", []]);
  });

  it("leaves a Patching row's Location blank when Plot finds no room, not the Sheet number", () => {
    const wap = sample().devices.find((device) => device.name.startsWith("WAP-") && device.placement.kind === "placed")!;
    const roomless = { ...sample(), devices: sample().devices.map((device) => (device.id === wap.id ? withDeviceField(device, "location", "") : device)) };
    const row = patchingRowsOf(roomless as never).find((r) => r.deviceId === wap.id)!;
    expect(row.room).toBe("");
    expect(patchingPrintCell(row, "location")).toBe("");
    expect(row.sheet).toMatch(/^B\d\d$/);
  });

  it("reads Ceiling Type from the Typical when it names its ceiling, else leaves it for him", () => {
    expect(ceilingTypeWord("Verkada, Ceiling Tile Clip, ACC-MNT-CLIP-1")).toBe("Acoustical");
    expect(ceilingTypeWord("Slab Ceiling Surface Mount")).toBe("Concrete Slab");
    expect(ceilingTypeWord("Ceiling Mounted - Gypsum Board (Hard Lid)")).toBe("Gypsum");
    expect(ceilingTypeWord("Verkada Fixed Dome – Recessed or Surface Ceiling")).toBe("");
    expect(ceilingTypeWord("Lay-in tile: clip to the grid. Hard lid: screw to the box.")).toBe("");
    expect(ceilingTypeWord("a contact to act on")).toBe("");
  });

  it("fills N01's Ceiling Type for a camera whose Typical says Lay-In Tile, and a typed one wins", () => {
    const cam = sample().devices.find((device) => device.name === "C-1-09")!;
    const typical = typicalOf(sample() as unknown as SetScheduleHost, cam)!;
    const tiled = { ...sample(), typicals: sample().typicals.map((t) => (t.id === typical.id ? { ...t, notes: [...t.notes, "Hang the pendant from the T-bar grid above the lay-in tile."] } : t)) };
    const cell = (doc: PlotDocument) => {
      const table = tableRows(setScheduleOf(doc, "camera"));
      return table.find((r) => r[table[0]!.indexOf("Device Name")] === "C-1-09")![table[0]!.indexOf("Ceiling Type")];
    };
    expect(cell(sample())).toBe("");
    expect(cell(tiled)).toBe("Acoustical");
    const typed = { ...tiled, devices: tiled.devices.map((d) => (d.id === cam.id ? withDeviceField(d, "ceilingType", "Gypsum") : d)) };
    expect(cell(typed)).toBe("Gypsum");
  });
});
