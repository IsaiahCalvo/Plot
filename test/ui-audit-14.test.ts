import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { withDeviceField } from "../src/document/device.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { resolveNoteText, RISER_NOTE } from "../src/document/note-refs.ts";
import { patchingRowsOf } from "../src/document/patching.ts";
import { patchingPrintCell } from "../src/document/patching-print.ts";
import { ceilingTypeWord } from "../src/document/set-schedules/camera.ts";
import { setScheduleOf, tableRows } from "../src/document/set-schedules/index.ts";
import { typicalOf, type SetScheduleHost } from "../src/document/set-schedules/table.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";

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
    expect(words[0]).toMatch(/^Keynote \d+ on B01 points at the Legend, and the set has none\. It prints "the Legend" instead\.$/);
  });

  it("still lets general note 3 say \"the riser\" before a job has one", () => {
    const resolved = resolveNoteText({ sections: [] }, "See {sheet:riser} for closets.");
    expect([resolved.text, resolved.bad]).toEqual(["See the riser for closets.", []]);
  });

  it("prints Plot's own general note 3 as a Cable Schedule note on a job with no riser page", () => {
    // Rutgers Prep gap 11: "See the riser for closets..." on a job that never has a riser.
    // No riser and no wall layout (a one-closet job points at its wall layout instead, bughunt 27).
    const riser = allSheets(sample()).filter((sheet) => sheet.generated?.recipe === "riser" || sheet.kind === "riser" || sheet.generated?.recipe === "wallLayout");
    const cable = allSheets(sample()).find((sheet) => sheet.generated?.key === "schedule:cable:1")!;
    expect(riser.length).toBeGreaterThan(0);
    expect(resolveNoteText(sample(), RISER_NOTE).text).toMatch(/^See [A-Z]\d{2} for closets, backbones/);
    const none = { ...sample(), sections: sample().sections.map((section) => ({ ...section, sheets: section.sheets.filter((sheet) => !riser.includes(sheet)) })) };
    const resolved = resolveNoteText(none, RISER_NOTE);
    expect(resolved.bad).toEqual([]);
    expect(resolved.text).toMatch(new RegExp(`^See ${drawingNumber(cable.id)}( through [A-Z]\\d{2})? for the closet and head-end equipment each cable lands on\\.$`));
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
      return table.find((r) => r[table[0]!.indexOf("Block Name")] === "C-1-09")![table[0]!.indexOf("Ceiling Type")];
    };
    expect(cell(sample())).toBe("");
    expect(cell(tiled)).toBe("Acoustical");
    const typed = { ...tiled, devices: tiled.devices.map((d) => (d.id === cam.id ? withDeviceField(d, "ceilingType", "Gypsum") : d)) };
    expect(cell(typed)).toBe("Gypsum");
  });
});
