import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { createHistory } from "../src/document/history.ts";
import { setScheduleOf, tableRows, type SetScheduleKind } from "../src/document/set-schedules/index.ts";
import { syncIssues } from "../src/document/set-schedules/sync.ts";
import { actionsForEdits, gridViewOf, planGridPaste } from "../src/sheet/schedule-grid-map.ts";
import { commitGridEdits } from "../src/sheet/schedule-grid-commit.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/**
 * The schedules read the closet and panel model and the drawn Pathways, and
 * the cells that name a Device fact take typing back through the model.
 */

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((next, action) => applyAction({ document: next, action }), document);
const named = (document: PlotDocument, name: string) => document.devices.find((item) => item.name === name)!;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

/** The demo with an MDF in room 1-10 holding the ACP, and a home run from CR-1-01 and C-1-01 to it. */
function wired(): PlotDocument {
  let document = demo();
  document = act(document, { type: "addCloset", closet: { id: "closet-mdf", name: "MDF", room: "1-10", buildingFloor: 1 } });
  document = act(
    document,
    { type: "addEquipment", equipment: { id: "eq-acp", kind: "panel", name: "ACP-1-01", closetId: "closet-mdf", deviceId: named(document, "ACP-1-01").id } },
    { type: "drawPathway", sheetId: "B1", id: "path-home", kind: "homeRun", toLabel: "MDF", points: [P(14.4, 18.8), P(15.9, 15.1), P(18.7, 5)] },
  );
  return document;
}

function column(document: PlotDocument, kind: SetScheduleKind, header: string, match: (row: string[]) => boolean): string {
  const rows = tableRows(setScheduleOf(document, kind));
  const at = rows[0]!.indexOf(header);
  expect(at, header).toBeGreaterThanOrEqual(0);
  return rows.slice(1).find(match)![at]!;
}

describe("cable runs take their length and route from the drawn Pathways", () => {
  it("measures each run along the home run at the plan's scale, with slack", () => {
    const document = wired();
    const lock = (row: string[]) => row[0] === "LU-D-01-01";
    expect(column(document, "cable", "Pathway", lock)).toBe("Home run to MDF");
    expect(column(document, "cable", "Length", lock)).toMatch(/^\d+ ft$/);
    // A camera the route does not serve has no length to show.
    expect(column(document, "cable", "Length", (row) => row[0] === "C-01-05")).toBe("");
  });

  it("follows a redrawn route in the same step", () => {
    let document = wired();
    const before = column(document, "cable", "Length", (row) => row[0] === "CR-D-01-01");
    document = act(document, { type: "editPathway", sheetId: "B1", pathwayId: "path-home", patch: { points: [P(14.4, 18.8), P(15.9, 15.1), P(30, 15.1), P(18.7, 5)] } });
    expect(column(document, "cable", "Length", (row) => row[0] === "CR-D-01-01")).not.toBe(before);
  });

  it("adds up the measured feet per cable code on the bill of materials, a composite as one line (S16-16)", () => {
    const where = column(wired(), "bom", "Where", (row) => row[0] === "L");
    expect(where).toMatch(/^\d+ runs?, ((\d+ measured: )?[\d,]+ ft|[\d,]+ ft; order \d+ reels? of (1000|500) ft( and 1 of 500 ft)?)$/);
    expect(column(wired(), "bom", "Item", (row) => row[0] === "L")).toBe("L");
    expect(() => column(wired(), "bom", "Item", (row) => row[0] === "L4")).toThrow();
  });
});

describe("terminations come from the closet and panel model", () => {
  it("names the closet the panel hangs in, and the panel the door cables end at", () => {
    const document = wired();
    const door = (row: string[]) => row.includes("D-1-01");
    expect(column(document, "access", "Termination Location", door)).toBe("MDF (1-10)");
    expect(column(document, "access", "Termination Enclosure", door)).toBe("ACP-1-01");
    expect(column(document, "cable", "Termination Location", (row) => row[0] === "CR-D-01-01")).toBe("MDF (1-10)");
    expect(column(document, "camera", "Termination Location", (row) => row[0] === "C-1-01")).toBe("MDF (1-10)");
  });

  it("finds a door's panel in its closet when its own floor has none", () => {
    let document = wired();
    document = act(document, { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: false, title: "Second Floor" });
    const sheet = document.sections.flatMap((section) => section.sheets).find((item) => item.buildingFloor === 2 && item.kind === "plan")!;
    document = act(document, { type: "dropDevice", sheetId: sheet.id, blockId: "block-cr", xIn: 10, yIn: 10 });
    const reader = document.devices.find((device) => device.buildingFloor === 2 && device.blockId === "block-cr")!;
    const access = (doc: PlotDocument) => syncIssues(doc, "access").filter((issue) => issue.deviceId === reader.id);
    // One closet serves both floors, and it holds ACP-1-01.
    expect(access(document)).toEqual([]);
    expect(column(document, "access", "Termination Enclosure", (row) => row.includes("D-2-01"))).toBe("ACP-1-01");
    // With no closet to send it to, the door still is not flagged: doors
    // often home-run to a panel on another floor.
    const bare = act(document, { type: "deleteCloset", closetId: "closet-mdf" });
    expect(access(bare)).toEqual([]);
  });
});

describe("schedules take typing back through the model, with undo", () => {
  it("writes a Point Name to the door's Door field, and one Ctrl+Z takes it back", () => {
    const document = wired();
    const view = gridViewOf(document, "access");
    const col = view.columns.find((item) => item.title === "Point Name")!;
    const row = view.ids[view.cells.findIndex((cells) => cells.includes("D-1-01"))]!;
    const history = createHistory();
    history.reset(document);
    const actions = actionsForEdits(view, [{ deviceId: row, key: col.key, value: "Main Entry" }]);
    // Every Device on the door takes the name, so the door stays one door.
    expect(actions.length).toBeGreaterThan(1);
    const next = commitGridEdits({ document, actions, history });
    const names = tableRows(setScheduleOf(next, "access")).map((cells) => cells[2]);
    expect(names).toContain("Main Entry");
    expect(names).not.toContain("D-1-01");
    expect(history.undo()?.document).toBe(document);
  });

  it("types a plain cable's tag on its run, and locks a composite part's tag", () => {
    const document = wired();
    const view = gridViewOf(document, "cable");
    const tag = view.columns.find((item) => item.title === "Cable Tag")!;
    const rowOf = (text: string) => view.ids[view.cells.findIndex((cells) => cells.includes(text))]!;
    const camera = actionsForEdits(view, [{ deviceId: rowOf("C-01-01"), key: tag.key, value: "CAM-LOBBY" }]);
    expect(camera).toEqual([expect.objectContaining({ type: "setRunLabel", label: "CAM-LOBBY" })]);
    expect(column(act(document, ...(camera as PlotAction[])), "cable", "From", (cells) => cells[0] === "CAM-LOBBY")).toBe("C-1-01");
    expect(actionsForEdits(view, [{ deviceId: rowOf("CR-D-01-01"), key: tag.key, value: "X" }])).toEqual([]);
  });

  it("pastes a block over an AV Device's IP, and leaves the read-off columns alone", () => {
    let document = wired();
    document = act(document, { type: "copyLibraryTypical", typical: builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-av-v7")!, cableTypes: builtinTypicalsLibrary().cableTypes });
    document = act(document, { type: "dropDevice", sheetId: "B1", blockId: "block-ic", xIn: 12, yIn: 12 });
    const speaker = document.devices.find((device) => device.blockId === "block-ic")!;
    document = act(document, { type: "setDeviceLinkText", deviceId: speaker.id, field: "typical", text: "V7" });
    const view = gridViewOf(document, "av");
    const ip = view.columns.findIndex((item) => item.title === "IP Address");
    const plan = planGridPaste({ view, text: "10.0.0.21", anchor: { row: 0, col: ip } });
    const next = commitGridEdits({ document, actions: actionsForEdits(view, plan.edits), history: createHistory() });
    expect(next.devices.find((device) => device.id === speaker.id)!.patch.ip).toBe("10.0.0.21");
    const model = view.columns.findIndex((item) => item.title === "Model Number");
    expect(view.columns[model]!.readOnly).toBe(true);
    expect(planGridPaste({ view, text: "X", anchor: { row: 0, col: model } }).edits).toEqual([]);
  });

  it("keeps the bill of materials' counted rows read-only: only its Other Items rows take typing", () => {
    const view = gridViewOf(wired(), "bom");
    const counted = view.ids.filter((id) => !id.startsWith("bom-item:"));
    expect(counted.every((id) => view.columns.every((item) => item.readOnly || view.locked?.has(`${id}:${item.key}`)))).toBe(true);
    expect(view.ids).toContain("bom-item:new");
  });
});

describe("Isaiah's 2026-10-02 schedule decisions", () => {
  it("sets Unlock on FA per door, typed on any of its Devices, blank following the Typical", () => {
    let document = wired();
    const door = (doc: PlotDocument) => column(doc, "access", "Unlock on FA", (row) => row.includes("D-1-01"));
    expect(door(document)).toBe("Yes");
    const view = gridViewOf(document, "access");
    const col = view.columns.find((item) => item.title === "Unlock on FA")!;
    const row = view.ids[view.cells.findIndex((cells) => cells.includes("D-1-01"))]!;
    document = commitGridEdits({ document, actions: actionsForEdits(view, [{ deviceId: row, key: col.key, value: "no" }]), history: createHistory() });
    expect(door(document)).toBe("No");
    expect(column(document, "access", "Unlock on FA", (cells) => cells.includes("D-1-03"))).toBe("Yes");
  });

  it("prints the camera's Surface, Ceiling Type and Wall Type, typed or read off the mount", () => {
    let document = wired();
    const cell = (doc: PlotDocument, header: string) => column(doc, "camera", header, (row) => row[0] === "C-1-01");
    expect([cell(document, "Surface"), cell(document, "Ceiling Type"), cell(document, "Wall Type")]).toEqual(["Ceiling", "Acoustical", "N/A"]);
    // Acoustical comes from its recessed tile mount (UI audit 15); a typed Ceiling Type wins.
    document = act(document, { type: "editScheduleField", deviceId: named(document, "C-1-01").id, field: "ceilingType", value: "Gypsum" });
    expect(cell(document, "Ceiling Type")).toBe("Gypsum");
  });

  it("says TBD for a part with no maker, and names the closet's amplifier on a speaker line", () => {
    let document = wired();
    expect(column(document, "bom", "Manufacturer", (row) => row[2] === "Door Contact")).toBe("TBD");
    document = act(document, { type: "addEquipment", equipment: { id: "eq-amp", kind: "amplifier", name: "AMP-1", closetId: "closet-mdf" } });
    expect(column(document, "bom", "Item", (row) => row[2] === "Amplifier")).toBe("AMP-1");
  });
});
