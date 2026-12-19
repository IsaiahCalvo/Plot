import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { devicePortView, equipmentOf } from "../src/document/links/index.ts";
import { landAllPlans } from "../src/document/land-all.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { landAllButton } from "../src/sheet/links-panel.ts";
import { pickShown, SHOWN_TILES, shownForColumns, topBlockIds } from "../src/sheet/stencil.ts";
import { fitLeftPanelWidth, LEFT_PANEL_MAX, LEFT_PANEL_MIN } from "../src/shell/panel-resize.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { BUILTIN_A6 } from "../src/document/typicals-builtin-verkada.ts";
import { panelJobDoc } from "./panel-job.ts";
import { verkadaModelHint } from "../src/document/model-hint.ts";

/** Bughunt 6 (docs/ui/build-v4/BUGHUNT-6.md). */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (blockId: string, xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 5 }) as PlotAction;
const switchNames = (doc: PlotDocument): string[] => equipmentOf(doc).filter((item) => item.kind === "switch").map((item) => item.name);
const bomText = (doc: PlotDocument): string => bomSchedule(doc).groups.flatMap((group) => group.rows).map((row) => row.cells.join("|")).join("\n");
const idOf = (doc: PlotDocument, name: string): string => doc.devices.find((device) => device.name === name)!.id;

/** Land all made SW-MDF; then a Switch Device went in the MDF and took it over. */
function adopted(): PlotDocument {
  let doc = act(newProjectDocument({ name: "Hunt Six" }), drop("block-vk-cd43", 3), drop("block-vk-cd43", 4), drop("block-wap", 5), { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "120" } } as PlotAction);
  doc = act(doc, landAllPlans(doc)[0]!.action as PlotAction, drop("block-sw", 9));
  expect(switchNames(doc)).toEqual(["SW-1-01"]);
  return doc;
}

describe("bughunt 6: the Blocks panel fills whole rows at any width", () => {
  it("shows six tiles in three columns, eight in four, ten in five, six in six", () => {
    expect([2, 3, 4, 5, 6, 7].map(shownForColumns)).toEqual([6, 6, 8, 10, 6, 7]);
    expect(shownForColumns(0)).toBe(SHOWN_TILES);
  });

  it("an armed camera outside the six still shows beside them, as ruled", () => {
    const ranked = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];
    expect([...pickShown(ranked, "h", 6)]).toEqual(["a", "b", "c", "d", "e", "f", "h"]);
    expect([...pickShown(ranked, "b", 6)]).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(pickShown(ranked, null, 8).size).toBe(8);
    const doc = newProjectDocument({ name: "Tiles" });
    const cameras = doc.stencil.blocks.filter((block) => block.categoryId === "cameras");
    expect(topBlockIds(doc, cameras, cameras[10]!.id)!.has(cameras[10]!.id)).toBe(true);
  });

  it("refits the tiles when the panel changes width, and hides More when nothing is left to fold", () => {
    const stencil = readFileSync("src/sheet/stencil.ts", "utf8");
    expect(stencil).toContain("new ResizeObserver");
    expect(stencil).toContain("data-rank");
    expect(readFileSync("src/styles/panels.css", "utf8")).toMatch(/\.cat-more\.is-short \{\s*display: none;/);
  });
});

describe("bughunt 6: the left panel never runs under the right panel", () => {
  it("takes the width asked for in a wide window, and less in a narrow one", () => {
    expect(fitLeftPanelWidth(LEFT_PANEL_MAX, 1440)).toBe(528);
    expect(fitLeftPanelWidth(400, 1280)).toBe(400);
    expect(fitLeftPanelWidth(LEFT_PANEL_MAX, 800)).toBe(800 - 508);
    expect(fitLeftPanelWidth(LEFT_PANEL_MAX, 500)).toBe(LEFT_PANEL_MIN);
    expect(fitLeftPanelWidth(900, Number.NaN)).toBe(528);
  });

  it("End takes the handle to the widest, Home to the narrowest", () => {
    const source = readFileSync("src/shell/panel-resize.ts", "utf8");
    expect(source).toContain('event.key === "End"');
    expect(source).toContain('window.addEventListener("resize"');
  });

  it("the open Sheet's tab comes back into view when the strip changes width", () => {
    const source = readFileSync("src/shell/sheet-strip.ts", "utf8");
    expect(source).toContain("new ResizeObserver");
    expect(source).toMatch(/strip = \{ \.\.\.strip, open: null \};\s*syncSheetStrip\(\);/);
  });
});

describe("bughunt 6: deleting the closet's Switch Device", () => {
  it("gives the closet's switch back its closet name, so the cables stay landed and the parts list counts it", () => {
    const doc = adopted();
    const gone = act(doc, { type: "deleteDevice", deviceId: idOf(doc, "SW-1-01") } as PlotAction);
    const sw = equipmentOf(gone).filter((item) => item.kind === "switch");
    expect(sw.map((item) => [item.name, item.deviceId ?? null])).toEqual([["SW-MDF", null]]);
    expect(devicePortView(gone, idOf(gone, "C-1-01")).switch).toBe("SW-MDF");
    // Three drops take the 8-port Instant On (hub job 119 gap 2).
    // The owner's switch names no model nobody gave (hub job 150 gap 1).
    expect(bomText(gone)).toContain("SW-MDF|Network|Network Switch, the owner's existing PoE switch (by others)");
  });

  it("hands the switch to the other Switch Device in that closet", () => {
    const doc = act(adopted(), drop("block-sw", 10));
    const gone = act(doc, { type: "deleteDevice", deviceId: idOf(doc, "SW-1-01") } as PlotAction);
    const sw = equipmentOf(gone).filter((item) => item.kind === "switch");
    expect(sw).toHaveLength(1);
    expect(sw[0]!.deviceId).toBe(idOf(gone, "SW-1-01"));
    expect(devicePortView(gone, idOf(gone, "WAP-1-01")).switch).toBe("SW-1-01");
  });
});

describe("bughunt 6: the parts list and the Land all button", () => {
  it("counts a second Switch Device in a by-others closet as by others too", () => {
    const doc = act(adopted(), drop("block-sw", 10));
    expect(bomText(doc)).toContain("Switches (by others)|||2|");
    expect(bomText(doc)).not.toContain("Switches, no Typical yet");
  });

  it("names a LENS cabinet with no Typical by what it is (look pass 9: CPC and Calvary read 'LENS, no Typical yet')", () => {
    const doc = act(newProjectDocument({ name: "Lens" }), drop("block-exp", 3), drop("block-exp", 5), drop("block-lens-2", 7));
    const text = bomText(doc);
    expect(text).toContain("EXP|LENS|LENS Expansion: Altronix AL1012ULXB and ACM8 in a BC400 Box|Eastern DataComm|LENSEXP-2|2|");
    expect(text).toContain("LENS-2 Controller Cabinet");
    expect(text).not.toContain("LENS, no Typical yet");
  });

  it("says Land 1 cable, never Land all 1 cable", () => {
    const doc = act(newProjectDocument({ name: "One" }), drop("block-vk-cd43", 3), drop("block-vk-cd43", 4), { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "120" } } as PlotAction);
    const plan = landAllPlans(doc)[0]!;
    expect(landAllButton({ ...plan, count: 1, isNew: false })).toContain("Land 1 cable on ");
    expect(landAllButton({ ...plan, count: 1, isNew: false })).not.toContain("Land all 1 cable");
    expect(landAllButton({ ...plan, count: 2, isNew: false })).toContain("Land all 2 cables on ");
    expect(landAllButton(plan)).toContain("Land 2 cables on a new ");
  });

  it("names the doors that have no port, not the doors that took the ports", () => {
    const job = panelJob(panelJobDoc(6, BUILTIN_A6, "AC42"));
    const text = job.findings.find((finding) => finding.text.startsWith("No port"))!.text;
    expect(text).toMatch(/^No port: 2 doors \(.+\) can't land on ACP-1-01\. Its AC42 has 4 door ports, and other doors take them\. Use a bigger controller, or land them on another panel\.$/);
  });
});

describe("bughunt 6: a Verkada model typed the short way", () => {
  const withModel = (model: string): PlotDocument => {
    const doc = act(newProjectDocument({ name: "Model" }), drop("block-c", 3));
    return act(doc, { type: "editScheduleField", deviceId: doc.devices[0]!.id, field: "model", value: model } as PlotAction);
  };
  it("finds the CB53-E from CB53, Verkada CB53 or cb53-e", () => {
    for (const typed of ["CB53", "Verkada CB53", "cb53-e", "CB53-E"]) {
      const doc = withModel(typed);
      expect(verkadaModelHint(doc, doc.devices[0]!)).toMatch(/^Use the Verkada CB53-E Block to give this camera its own Typical/);
    }
    const other = withModel("CB5");
    expect(verkadaModelHint(other, other.devices[0]!)).toBeNull();
  });
});
