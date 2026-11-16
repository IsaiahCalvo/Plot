import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { landAllPlans } from "../src/document/land-all.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { addBoxActions } from "../src/document/wall-fields/gear-add.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";

/** ClickUp rebuilds (Cape May 13, Hillsdale 8 and 19, Avon 13): the BOM's Head End buys what each closet's wall layout shows. */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const headEnd = (doc: PlotDocument): string[] => bomSchedule(doc).groups.find((group) => group.heading === "Head End")!.rows.map((row) => row.cells.join("|"));

function job(): PlotDocument {
  let doc = act(newProjectDocument({ name: "Riverside" }),
    // Five drops: four or fewer take the small-site wall mount with no cable manager (hub job 155 gap 1).
    ...[3, 4, 5, 6, 7].map((xIn) => ({ type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn, yIn: 5 }) as PlotAction),
    { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "120" } } as PlotAction);
  doc = act(doc, landAllPlans(doc)[0]!.action as PlotAction);
  return doc;
}

describe("the BOM's Head End follows the wall layout", () => {
  it("lists the rack, cable manager, patch panel, switch, PDU and UPS, each by others or not as the layout says", () => {
    const rows = headEnd(job());
    // The cable manager prints its tag, HCM-1 (KAL-627, Somerset job 07 gap 17).
    for (const words of ["RACK-1-01|Network|", "HCM-1|Network|2RU Horizontal Cable Manager|Panduit|NM2|1", "PP-1|Network|", "SW-MDF|Network|"]) expect(rows.some((row) => row.startsWith(words))).toBe(true);
    // The owner's network (the default) brings the owner's PDU and UPS: nothing EDC buys, so not listed (hub jobs 107, 111).
    for (const words of ["PDU-1|", "UPS-1|"]) expect(rows.some((row) => row.startsWith(words))).toBe(false);
  });

  it("buys an added lock supply with its two 12 V batteries", () => {
    let doc = job();
    const gear = wallFieldPlan(doc as never).gear[0]!;
    doc = act(doc, ...addBoxActions(doc, gear, "AL600ULACM"));
    const rows = headEnd(doc);
    expect(rows.some((row) => /\|Access Control\|.*\|Altronix\|AL600ULACM\|1\|/.test(row))).toBe(true);
    expect(rows.some((row) => /^Battery\|Access Control\|Battery, 12 V 7 Ah, sealed lead acid\|Altronix\|BT126\|2\|/.test(row))).toBe(true);
  });
});

describe("the iPad desk station (ClickUp rebuild S26-7)", () => {
  it("buys the iPad, its stand and a Desk Station license", () => {
    let doc = act(newProjectDocument({ name: "Riverside" }), { type: "dropDevice", sheetId: "B1", blockId: "block-ds", xIn: 3, yIn: 5 } as PlotAction);
    doc = act(doc);
    const rows = bomSchedule(doc).groups.flatMap((group) => group.rows.map((row) => `${group.heading}|${row.cells.join("|")}`));
    expect(rows.some((row) => /^Blocks\|DS\|Intercom\|.*\|Verkada\|ACCX-TBL-3\|1\|/.test(row))).toBe(true);
    expect(rows.some((row) => /^Parts\|DS\|Intercom\|Stouchi Tablet Stand\|Verkada\|ACCX-TBL-STD-1\|1\|/.test(row))).toBe(true);
    expect(rows.some((row) => /^Licenses\|DS\|Intercom\|Verkada 5-Year Desk Station License, Capacity Increase\|Verkada\|LIC-TX-5Y-CAP\|1\|/.test(row))).toBe(true);
  });
});
