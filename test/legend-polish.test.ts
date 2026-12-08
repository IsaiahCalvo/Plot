import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { legendSymbolRows, legendSymbols } from "../src/document/front-data.ts";
import { legendLineWordsKey, legendWordsKey } from "../src/document/legend-overrides.ts";
import { overrideRows } from "../src/document/overrides-list.ts";
import { frontRailParts } from "../src/shell/front-panel.ts";
import { allSheets } from "../src/document/sheet.ts";
import { edcCameraColor } from "../src/sheet/figures-edc.ts";
import { CAMERAS } from "../src/document/typical-gen/camera-catalog.ts";

/**
 * Isaiah, 2026-10-20, on the Legend rows window: the row's name and the name
 * the sheet prints must be one thing, the symbol is its own Color or Line
 * pick, the changed marks go, and every camera model has its own symbol.
 */

let school: PlotDocument | undefined;
// The sample starts in the Line set like every new job (2026-11-09); these checks are about EDC's colored set.
const sample = (): PlotDocument => (school ??= applyAction({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), action: { type: "setSymbolStyle", lineSymbols: false } }));
const run = (doc: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document: doc, action });
const legendSheet = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.kind === "legend")!;

describe("the Legend rows window lists the rows as they print", () => {
  it("names each row with the words the sheet prints, and shows the symbol its Devices draw", () => {
    const doc = sample();
    const { windows } = frontRailParts(doc, legendSheet(doc));
    const printed = legendSymbolRows(doc).rows;
    for (const row of printed) expect(windows).toContain(`value="${row.name.replace(/"/g, "&quot;")}"`);
    // The Verkada CD53 Block's row shows the yellow CD53 cone, not the Block's plain camera.
    const cd53 = printed.find((row) => row.name.includes("(CD53)"))!;
    // #707 gave fixed domes their own symbol (#843).
    expect(cd53.symbol).toBe("cameraDome@CD53");
    expect(windows).toContain(`data-symbol="cameraDome@CD53"`);
    expect(windows).toContain('fill="#ffff00"');
  });

  it("has no select at the right, no changed dots and no Use Plot's value list", () => {
    const doc = sample();
    const moved = run(doc, { type: "editFront", edit: { field: "legendOrder", blockId: legendSymbols(doc).at(-1)!.blockId, to: 0 } });
    const renamed = run(moved, { type: "editFront", edit: { field: "legendWords", blockId: legendSymbols(doc)[0]!.blockId, words: "Interior dome" } });
    const { windows } = frontRailParts(renamed, legendSheet(renamed));
    expect(windows).not.toContain("data-front-symbol-style");
    expect(windows).not.toContain("ov-dot");
    expect(windows).not.toContain("data-pc-reset");
    expect(windows).toMatch(/<button type="button" class="fp-figure" data-legend-symbol="[^"]+" data-symbol="[^"]+" data-style="(edc|line)" aria-haspopup="dialog"/);
  });

  it("renames the printed row: what he types is what the sheet prints", () => {
    const doc = sample();
    const row = legendSymbolRows(doc).rows[0]!;
    const next = run(doc, { type: "editFront", edit: { field: "legendWords", blockId: row.blockId, words: "Verkada CD53" } });
    expect(next.overrides?.[legendWordsKey(row.blockId)]?.value).toBe("Verkada CD53");
    expect(legendSymbolRows(next).rows.find((item) => item.blockId === row.blockId)!.name).toBe("Verkada CD53");
    // Its printed words again: nothing kept.
    const back = run(next, { type: "editFront", edit: { field: "legendWords", blockId: row.blockId, words: row.plotName } });
    expect(back.overrides?.[legendWordsKey(row.blockId)]).toBeUndefined();
  });

  it("renames one printed row of a Block that prints two symbols, and leaves the other", () => {
    const doc = sample();
    // The CD53 Block: one of its Devices on the outdoor dome's Typical, so it prints two rows.
    const row = legendSymbolRows(doc).rows.find((item) => item.symbol === "cameraDome@CD53")!;
    const outdoor = legendSymbolRows(doc).rows.find((item) => item.symbol === "camera-ext@CD63-E")!;
    const device = doc.devices.find((item) => item.blockId === row.blockId && item.placement.kind === "placed")!;
    const outdoorTypical = doc.devices.find((item) => item.blockId === outdoor.blockId && item.typical?.kind === "ref")!.typical!;
    const twoKinds: PlotDocument = { ...doc, devices: doc.devices.map((item) => (item.id === device.id ? { ...item, typical: outdoorTypical } : item)) };
    const lines = legendSymbolRows(twoKinds, { merge: false }).rows.filter((item) => item.blockId === row.blockId);
    expect(lines.length).toBe(2);
    // The exterior row sorts first since #707's dome symbol (#843): rename it by its symbol.
    const exterior = lines.find((item) => item.symbol === "camera-ext@CD63-E")!;
    const next = run(twoKinds, { type: "editFront", edit: { field: "legendWords", blockId: row.blockId, words: "Outdoor dome", symbol: exterior.figure } });
    expect(next.overrides?.[legendLineWordsKey(row.blockId, exterior.figure)]?.value).toBe("Outdoor dome");
    const after = legendSymbolRows(next, { merge: false }).rows.filter((item) => item.blockId === row.blockId);
    expect(after.find((item) => item.symbol === "camera-ext@CD63-E")!.name).toBe("Outdoor dome");
    expect(after.find((item) => item.symbol === "cameraDome@CD53")!.name).toBe("Fixed dome camera, interior (CD53)");
    expect(overrideRows(next).some((item) => item.used && item.words.includes("Outdoor dome"))).toBe(true);
  });
});

describe("every fixed camera model has its own EDC color", () => {
  it("keeps EDC's gallery colors and gives no two models of one maker the same", () => {
    expect(edcCameraColor("CD53", false)).toBe("#ffff00");
    expect(edcCameraColor("CM42", false)).toBe("#92d050");
    expect(edcCameraColor("CD63-E", true)).toBe("#9b59d6");
    expect(edcCameraColor("CD43", false)).toBe("#2e8b9a");
    const cones = Object.values(CAMERAS).filter((camera) => ["dome", "miniDome", "corner", "modular"].includes(camera.form ?? ""));
    const byMaker = new Map<string, Map<string, string>>();
    for (const camera of cones) {
      const seen = byMaker.get(camera.maker) ?? new Map<string, string>();
      const color = edcCameraColor(camera.model, camera.exterior === true);
      expect(seen.get(color), `${camera.maker} ${camera.model} shares ${color} with ${seen.get(color)}`).toBeUndefined();
      seen.set(color, camera.model);
      byMaker.set(camera.maker, seen);
    }
    // Verkada's CD63 used to be CD43's teal, and CD43-E CD63-E's purple.
    expect(edcCameraColor("CD63", false)).not.toBe(edcCameraColor("CD43", false));
    expect(edcCameraColor("CD43-E", true)).not.toBe(edcCameraColor("CD63-E", true));
    // A model the catalog does not know still gets a color of its own, the same each time.
    expect(edcCameraColor("ZZ-9", false)).toBe(edcCameraColor("ZZ-9", false));
  });
});
