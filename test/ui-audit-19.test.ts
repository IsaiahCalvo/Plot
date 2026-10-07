import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { cameraSchedule } from "../src/document/set-schedules/camera.ts";
import { legendSymbolRows } from "../src/document/front-data.ts";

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
