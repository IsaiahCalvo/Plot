import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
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
    const { rows } = legendSymbolRows(doc as never);
    const names = rows.map((r) => r.name);
    expect(names.filter((n) => n === "Bullet camera, exterior (CB53-E)")).toHaveLength(1);
    expect(new Set(rows.map((r) => `${r.figure} ${r.name}`)).size).toBe(rows.length);
    const bullet = rows.find((r) => r.name === "Bullet camera, exterior (CB53-E)")!;
    expect(bullet.placed).toBe(7);
  });
});
