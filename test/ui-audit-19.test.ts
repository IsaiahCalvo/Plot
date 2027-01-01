import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { cameraSchedule } from "../src/document/set-schedules/camera.ts";
import { legendSymbolRows } from "../src/document/front-data.ts";
import { legendBlockOf } from "../src/document/page-sources.ts";
import { backboneWordLines } from "../src/document/riser/riser-draw-backbones.ts";
import { widthU } from "../src/document/riser/riser-bands.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { riserSheets } from "./riser-helpers.ts";

/** UI audit 19: round 18's Left list and the fresh pass (docs/ui/audit-ui/ROUND-19.md). */

let doc: PlotDocument;
beforeAll(() => {
  doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 60_000);

const typicalOf = (name: string) => {
  const device = doc.devices.find((d) => d.name === name)!;
  const id = device.typical?.kind === "ref" ? device.typical.typicalId : "";
  return doc.typicals.find((t) => t.id === id);
};

describe("the sample's site cameras are outdoor cameras", () => {
  it("puts Verkada bullets on the building corners and Verkada domes on poles in the lot", () => {
    const blocks = ["C-1-17", "C-1-20", "C-1-21", "C-1-23"].map((name) => doc.devices.find((d) => d.name === name)!.blockId);
    expect(blocks).toEqual(["block-vk-cb53", "block-vk-cb53", "block-vk-cd63", "block-vk-cd63"]);
    // The job's CD63 defaults to the pole camera, so no unused ceiling dome (N15) comes into the job.
    expect(doc.typicals.some((t) => t.library?.id === "lib-camera-vk-n15")).toBe(false);
  });

  it("gives the building corners EDC's wall bullet and the lot EDC's pole camera", () => {
    for (const name of ["C-1-17", "C-1-18", "C-1-19", "C-1-20"]) expect(typicalOf(name)?.library?.id, name).toBe("lib-camera-vk-q1");
    for (const name of ["C-1-21", "C-1-22", "C-1-23"]) expect(typicalOf(name)?.library?.id, name).toBe("lib-camera-vk-n12");
  });

  it("prints them on N01 as outdoor, on a wall or a pole, never indoor ceiling", () => {
    const table = cameraSchedule(doc as never);
    const col = (header: string) => table.columns.findIndex((c) => c.header === header);
    const rows = table.groups.flatMap((g) => g.rows);
    const row = (name: string) => rows.find((r) => r.cells[0] === name)!.cells;
    for (const name of ["C-1-17", "C-1-20"]) {
      expect(row(name)[col("In/Out")]).toBe("Outdoor");
      expect(row(name)[col("Surface")]).toBe("Wall");
      expect(row(name)[col("Installation")]).toBe("Wall");
    }
    for (const name of ["C-1-21", "C-1-23"]) {
      expect(row(name)[col("In/Out")]).toBe("Outdoor");
      expect(row(name)[col("Installation")]).toBe("Pole");
      expect(row(name)[col("Cables")]).toBe("A7");
    }
    const site = rows.filter((r) => r.cells[col("Location")] === "Site");
    expect(site.some((r) => r.cells[col("In/Out")] === "Indoor" || r.cells[col("Installation")] === "Recessed")).toBe(false);
  });
});

describe("the Legend names every camera the same way", () => {
  it("says kind, side and model for a dome and a bullet alike, and a double-click still finds its Block", () => {
    const names = legendSymbolRows(doc as never).rows.map((r) => r.name);
    // #707 gave fixed domes their own Legend name (#843).
    expect(names).toContain("Fixed dome camera, interior (CD53)");
    expect(names).toContain("Bullet camera, exterior (CB53-E)");
    expect(names).not.toContain("Verkada CD53");
    expect(legendBlockOf(doc, "Fixed dome camera, interior (CD53)", new Set())).toBe("block-vk-cd53");
  });
});

describe("a closet's Backbone words stop before the backbone's lane", () => {
  it("breaks at the semicolon, then the commas, each line inside the room", () => {
    const words = "Backbone: (1) A1, port by owner IT; (1) A1, (2) L1, (1) L4 on to Main Distribution Frame (120)";
    const lines = backboneWordLines(words, 90);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(widthU(line)).toBeLessThanOrEqual(90);
    expect(lines[0]!.endsWith(";") || lines[0]!.endsWith(",")).toBe(true);
    expect(lines.join(" ")).toBe(words);
    expect(backboneWordLines(words, Number.POSITIVE_INFINITY)).toEqual([words]);
  });
});

describe("the MDF's patch cords take the code most of its data runs use", () => {
  it("says A1 Patch, and ticks the ACP's drop A1, beside three A7 pole cameras", () => {
    const sheet = riserSheets(doc)[0]!;
    const texts = riserItemsForSheet(doc, sheet).flatMap((i) => (i.kind === "text" ? [i.text] : []));
    // Too long for the room inside the MDF box, the count breaks at its comma (UI audit 22).
    expect(texts).toContain("(3) A7,");
    expect(texts).toContain("(22) A1");
    expect(texts).toContain("A1 Patch");
    expect(texts).not.toContain("A7 Patch");
  });
});

describe("the Legend prints a symbol once", () => {
  it("merges two Blocks that draw the same symbol with the same words", () => {
    // A plain camera put on the CB53 bullet's Typical draws the very symbol the Verkada CB53 Block does.
    const q1 = doc.typicals.find((t) => t.library?.id === "lib-camera-vk-q1")!;
    const axis = doc.devices.find((d) => d.name === "C-1-01")!;
    expect(axis.blockId).toBe("block-c");
    const mixed = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [axis.id], value: { kind: "ref", typicalId: q1.id } } as never });
    const { rows } = legendSymbolRows(mixed as never);
    const names = rows.map((r) => r.name);
    expect(names.filter((n) => n === "Bullet camera, exterior (CB53-E)")).toHaveLength(1);
    expect(new Set(rows.map((r) => `${r.figure} ${r.name}`)).size).toBe(rows.length);
    const bullet = rows.find((r) => r.name === "Bullet camera, exterior (CB53-E)")!;
    expect(bullet.placed).toBe(8);
  });
});
