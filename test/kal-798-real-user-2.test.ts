import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { deleteToast } from "../src/document/delete-choice.ts";
import { roomAround } from "../src/sheet/edit-clipboard.ts";
import { renderClosetsPaneHtml } from "../src/sheet/closets-pane.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

// KAL-798, batch 2: what four testers hit building jobs from scratch (plot-ux-audit/tester-b.md, tester-c.md).
describe("real-user audit, batch 2", () => {
  const school = () => sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));

  it("a floor change keeps each Tag's number, gaps and all", () => {
    let doc = school();
    const plan = doc.sections.flatMap((section) => section.sheets).find((sheet) => sheet.kind === "plan" && doc.devices.some((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id))!;
    const on = (d: typeof doc) => d.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === plan.id);
    const before = new Map(on(doc).map((device) => [device.id, device.sequence]));
    const floor = Math.max(...doc.devices.map((device) => device.buildingFloor)) + 5;
    doc = applyAction({ document: doc, action: { type: "setSheetBuildingFloor", sheetId: plan.id, buildingFloor: floor } });
    const after = on(doc);
    expect(after.length).toBeGreaterThan(0);
    expect(after.every((device) => device.buildingFloor === floor)).toBe(true);
    expect(after.map((device) => device.sequence)).toEqual(after.map((device) => before.get(device.id)));
  }, 30_000);

  it("the Delete toast says Blocks when it deleted only Blocks", () => {
    const a = { id: "a", name: "C-1-01" } as never;
    const b = { id: "b", name: "C-1-02" } as never;
    expect(deleteToast([a, b], [], [{ kind: "device", id: "a" }, { kind: "device", id: "b" }])).toBe("Deleted 2 Blocks");
  });

  it("Zoom to selection gives one small Block room around it", () => {
    const box = roomAround({ left: 500, top: 300, right: 510, bottom: 310 }, { width: 1200, height: 800 });
    expect(box.right - box.left).toBe(300);
    expect(box.bottom - box.top).toBe(200);
    expect((box.left + box.right) / 2).toBe(505);
    const big = { left: 0, top: 0, right: 900, bottom: 700 };
    expect(roomAround(big, { width: 1200, height: 800 })).toEqual(big);
  });

  it("Escape cancels a Block dragged from the Template, and the Delete box leads with Leave a gap", () => {
    const stencil = readFileSync("src/sheet/stencil.ts", "utf8");
    expect(stencil).toContain('window.addEventListener("keydown", cancel, true);');
    expect(stencil).toContain('if (event.key !== "Escape") return;');
    expect(readFileSync("src/main.ts", "utf8")).toContain('mode: !deleteModeChosen() ? "gap" : state.document.deviceDeleteMode,');
  });

  it("the Closets panel names a closet the G Pages draw instead of asking for one", () => {
    const doc = school();
    const html = renderClosetsPaneHtml({ ...doc, closets: [], riser: undefined } as never, null, true);
    expect(html).toContain("data-cl-adopt=");
    expect(html).not.toContain("Add the main closet (MDF) first");
  }, 30_000);
});

describe("the Closets panel once the job has its closets (real-user audit, batch 2)", () => {
  it("lists no found closet the job already has", () => {
    const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    expect((doc.closets ?? []).length).toBeGreaterThan(0);
    expect(renderClosetsPaneHtml(doc, null, true)).not.toContain("data-cl-adopt=");
  }, 30_000);
});

describe("adding the closets the G Pages draw, one at a time (real-user audit, batch 2)", () => {
  it("still lists the second after the first is added", () => {
    const full = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    let doc = { ...full, closets: [], closetFloorRules: [], riser: undefined, devices: full.devices.map(({ homeClosetId: _home, ...device }) => device) } as never as typeof full;
    doc = applyAction({ document: doc, action: { type: "addCloset", closet: { buildingFloor: 1, building: "", name: "MDF 120" } } });
    const html = renderClosetsPaneHtml(doc, null, true);
    expect(html).toContain('data-cl-adopt-name="IDF 110"');
    expect(html).not.toContain('data-cl-adopt-name="MDF 120"');
  }, 30_000);
});

describe("an odd print scale after a wheel roll (real-user audit, batch 2)", () => {
  it("offers the nearest standard scale and the zoom step to it", async () => {
    const { nearestStandardScale } = await import("../src/sheet/live-viewport.ts");
    const near = nearestStandardScale(`1" = 6'-8 1/2"`)!;
    expect(near.label).toBe(`1/8" = 1'-0"`);
    expect(near.factor).toBeGreaterThan(0.25);
    expect(nearestStandardScale(`1/8" = 1'-0"`)).toBeNull();
  });
});
