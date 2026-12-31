import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, applyActionHoldingPages, settleDragPages, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { deviceHome } from "../src/document/closet-homes.ts";
import { allSheets } from "../src/document/sheet.ts";
import { sheetKeys } from "../src/document/sheet-keys.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

/**
 * A Device edit on the plan paints first and lays the schedule pages out with the save that
 * follows (main.ts `settleLatePages`). On Hillsdale's 143 Devices a nudge was 126 ms of document
 * work and a drop 148 ms, 100 ms of it every schedule laid out again (2026-11-10). These hold the
 * proof that nothing goes stale: the edit held and then settled is the very job a full edit gives.
 */
const now = new Date("2026-11-10T00:00:00Z");
const ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const plain = (document: PlotDocument): string => JSON.stringify(document).replace(ID, "ID");
const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
const sheetId = "B1";
const device = school.devices.find((item) => item.placement.kind === "placed" && item.placement.sheetId === sheetId)!;
const picked = applyAction({ document: school, action: { type: "selectItems", sheetId, items: [{ kind: "device", id: device.id }] } });

const edits: [string, PlotAction, PlotDocument][] = [
  ["a nudge", { type: "moveDevices", sheetId, deviceIds: [device.id], dxIn: 0.0625, dyIn: 0 }, school],
  ["a move across the plan", { type: "moveDevices", sheetId, deviceIds: [device.id], dxIn: 6, dyIn: 3 }, school],
  ["a drop", { type: "dropDevice", sheetId, blockId: device.blockId, xIn: 9, yIn: 9 }, school],
  ["a Location edit", { type: "setDevicesField", deviceIds: [device.id], field: "location", value: "Room 999" } as PlotAction, school],
  ["a delete", { type: "deleteSelection" }, picked],
  ["the card's Location", { type: "editScheduleField", deviceId: device.id, field: "location", value: "Room 999" }, school],
  ["the card's Model", { type: "editScheduleField", deviceId: device.id, field: "model", value: "CD63" }, school],
];

// A handle's release on a Shape, a pick box or a Device's corner is a quick edit too: its pages
// were 100 to 250 ms of the release on Hillsdale (2026-11-10).
const shapesOn = (document: PlotDocument): { id: string }[] => (allSheets(document).find((sheet) => sheet.id === sheetId) as unknown as { shapes: { id: string }[] }).shapes;
let drawn = applyAction({ document: school, action: { type: "drawRectangle", sheetId, a: { xIn: 4, yIn: 19 }, b: { xIn: 7, yIn: 21 } }, now });
const box = shapesOn(drawn).at(-1)!.id;
drawn = applyAction({ document: drawn, action: { type: "drawLine", sheetId, a: { xIn: 8, yIn: 19 }, b: { xIn: 10, yIn: 21 } }, now });
const line = shapesOn(drawn).at(-1)!.id;
drawn = applyAction({ document: drawn, action: { type: "drawPolyline", sheetId, points: [{ xIn: 11, yIn: 19 }, { xIn: 12, yIn: 21 }, { xIn: 13, yIn: 19 }] }, now });
const run = shapesOn(drawn).at(-1)!.id;
drawn = applyAction({ document: drawn, action: { type: "drawWall", sheetId, a: { xIn: 4, yIn: 22.5 }, b: { xIn: 10, yIn: 22.5 } }, now });
const wall = shapesOn(drawn).at(-1)!.id;
drawn = applyAction({ document: drawn, action: { type: "drawPathway", sheetId, id: "late-route", kind: "conduit", points: [{ xIn: 20, yIn: 13 }, { xIn: 23, yIn: 13 }, { xIn: 23, yIn: 16 }] }, now });
const both = [{ kind: "shape" as const, id: box }, { kind: "device" as const, id: device.id }];
const camera = school.devices.find((item) => item.placement.kind === "placed" && item.placement.sheetId === sheetId && "view" in item && item.view) ?? device;
edits.push(
  ["a moved Shape", { type: "moveShapes", sheetId, shapeIds: [box], dxIn: 1, dyIn: 0.5 }, drawn],
  ["a moved wall", { type: "moveShapes", sheetId, shapeIds: [wall], dxIn: 1, dyIn: -3 }, drawn],
  ["a resized Shape", { type: "resizeShape", sheetId, shapeId: box, box: { xIn: 4, yIn: 19, widthIn: 5, heightIn: 3 } } as PlotAction, drawn],
  ["a turned Shape", { type: "rotateShape", sheetId, shapeId: box, deg: 30 }, drawn],
  ["a line's end", { type: "setShapeEnd", sheetId, shapeId: line, end: "b", point: { xIn: 10.5, yIn: 20 } }, drawn],
  ["a run's point", { type: "editShapeVertex", sheetId, shapeId: run, op: { op: "move", index: 1, point: { xIn: 12, yIn: 22 } } }, drawn],
  ["a pick box scaled", { type: "editVerb", sheetId, edit: { verb: "scale", items: both, ratio: 1.4, origin: { xIn: 4, yIn: 19 } } }, drawn],
  ["a pick box turned", { type: "editVerb", sheetId, edit: { verb: "rotate", items: both, deg: 20, center: { xIn: 6, yIn: 12 }, turnDevices: true } }, drawn],
  ["a route's point", { type: "editPathway", sheetId, pathwayId: "late-route", patch: { points: [{ xIn: 20, yIn: 13 }, { xIn: 24, yIn: 12 }, { xIn: 23, yIn: 16 }] } }, drawn],
  ["a Device's corner", { type: "resizeDevice", deviceId: device.id, widthIn: 0.6, heightIn: 0.6 }, school],
  ["a camera's turn", { type: "setDeviceView", deviceId: camera.id, view: { headingDeg: 135 } }, school],
);

describe("a quick edit on the plan, settled a moment later", () => {
  for (const [name, action, document] of edits) {
    it(`${name} gives the same job as the full edit`, () => {
      const full = applyAction({ document, action, now });
      const late = settleDragPages(applyActionHoldingPages({ document, action, now }), document);
      expect(plain(late)).toBe(plain(full));
    });
  }

  it("many drops held and settled once add the same schedule Sheets as each drop worked in full", () => {
    const drop = (i: number): PlotAction => ({ type: "dropDevice", sheetId, blockId: device.blockId, xIn: 3 + (i % 12), yIn: 3 + Math.floor(i / 12) });
    let full = school;
    let held = school;
    for (let i = 0; i < 70; i += 1) {
      full = applyAction({ document: full, action: drop(i), now });
      held = applyActionHoldingPages({ document: held, action: drop(i), now });
    }
    // Held, the pages wait: this is the state the plan paints from.
    expect(allSheets(held).length).toBe(allSheets(school).length);
    const late = settleDragPages(held, school);
    expect(allSheets(late).length).toBeGreaterThan(allSheets(school).length);
    expect(allSheets(late).map((sheet) => `${sheet.id} ${sheet.name}`)).toEqual(allSheets(full).map((sheet) => `${sheet.id} ${sheet.name}`));
    // The revision still lists every Sheet it went out on, the Board Schedule's among them.
    expect(late.issues).toEqual(full.issues);
    expect(plain(late)).toBe(plain(full));
    // 140 whole edits on the school: 40 s alone on the cloud box, past 60 s beside three other files on GitHub (PR 912).
  }, 120_000);

  it("a Page whose number moves with the late pages keeps the name a job file gave it (KAL-1055)", () => {
    // A job from before Pages Plot draws went by what they show: each goes by its number.
    const older: PlotDocument = { ...school, sections: school.sections.map((section) => ({ ...section, sheets: section.sheets.map(({ suiteKey: _key, ...sheet }) => sheet) })) } as PlotDocument;
    const bom = (job: PlotDocument) => allSheets(job).find((sheet) => sheet.generated?.key === "schedule:bom:1")!;
    let held = older;
    for (let i = 0; i < 70; i += 1) held = applyActionHoldingPages({ document: held, action: { type: "dropDevice", sheetId, blockId: device.blockId, xIn: 3 + (i % 12), yIn: 3 + Math.floor(i / 12) }, now });
    const late = settleDragPages(held, older);
    expect(bom(late).id).not.toBe(bom(older).id);
    expect(sheetKeys(allSheets(late)).get(bom(late).id)).toBe(bom(older).id);
  }, 120_000);

  it("cables moved nearer another closet land on its switch with the late pages, as in the full edit", () => {
    // The drop itself no longer asks which closet each cable runs to: the settle does, once for every held move.
    const at = (name: string) => school.devices.find((item) => item.name === name)!;
    const spot = (name: string) => at(name).placement as { xIn: number; yIn: number };
    // Each closet's tag stands on the plan, IDF 1's beside C-1-01, so the nearer one takes a Device's cable.
    const tagged = [["closet-mdf", "SW-1-01"], ["closet-idf1", "C-1-01"]].reduce((job, [closetId, by]) => applyAction({ document: job, action: { type: "placeClosetSpot", closetId: closetId!, sheetId, at: { xIn: spot(by!).xIn, yIn: spot(by!).yIn } }, now }), school);
    const closetOf = (job: PlotDocument, name: string) => {
      const run = job.cableRuns!.find((item) => !item.cord && item.a.kind === "device" && item.a.deviceId === at(name).id && item.b.kind === "port");
      return run?.b.kind === "port" ? job.equipment!.find((item) => item.id === (run.b as { equipmentId: string }).equipmentId)?.closetId : undefined;
    };
    // A home run's own words name a Device's closet, wherever it stands: these are on none.
    const onRun = new Set(allSheets(tagged).flatMap((sheet) => (sheet as unknown as { pathways?: { deviceIds: string[] }[] }).pathways ?? []).flatMap((run) => run.deviceIds));
    const names = school.devices.filter((item) => /^(?:C|WAP)-1-/.test(item.name) && !item.homeClosetId && !onRun.has(item.id) && closetOf(tagged, item.name) === "closet-mdf").slice(0, 2).map((item) => item.name);
    expect(names).toHaveLength(2);
    let full = tagged;
    let held = tagged;
    for (const [i, name] of names.entries()) {
      const move: PlotAction = { type: "moveDevices", sheetId, deviceIds: [at(name).id], dxIn: spot("C-1-01").xIn + 0.5 * i - spot(name).xIn, dyIn: spot("C-1-01").yIn + 0.6 - spot(name).yIn };
      full = applyAction({ document: full, action: move, now });
      held = applyActionHoldingPages({ document: held, action: move, now });
    }
    const late = settleDragPages(held, tagged);
    for (const name of names) expect(deviceHome(late, late.devices.find((item) => item.name === name)!)?.closet.name).toBe("IDF 1");
    // Before the settle each cable is still on the MDF's switch; after it, on IDF 1's.
    expect(names.map((name) => [closetOf(held, name), closetOf(late, name)])).toEqual(names.map(() => ["closet-mdf", "closet-idf1"]));
    expect(plain(late)).toBe(plain(full));
  });

  it("a pick made while the pages are owed holds them too, and the settle is still the full job", () => {
    // A drag's release is a move and then a pick (main.ts moveDevices). The pick worked in full
    // laid the Board Schedule's ride out from the moved Devices: 100 ms of the release on Hillsdale.
    const move: PlotAction = { type: "moveDevices", sheetId, deviceIds: [device.id], dxIn: 6, dyIn: 3 };
    const pick: PlotAction = { type: "selectItems", sheetId, items: [{ kind: "device", id: device.id }] };
    const full = applyAction({ document: applyAction({ document: school, action: move, now }), action: pick, now });
    const held = applyActionHoldingPages({ document: applyActionHoldingPages({ document: school, action: move, now }), action: pick, now });
    expect(allSheets(held).map((sheet) => sheet.id)).toEqual(allSheets(school).map((sheet) => sheet.id));
    expect(plain(settleDragPages(held, school))).toBe(plain(full));
  });

  it("a pick on a settled job, held, is the pick worked in full", () => {
    // main.ts holds the pages for every pick: worked in full it read the Board Schedule's ride, 7 ms of a click.
    const picks: PlotAction[] = [
      { type: "selectItems", sheetId, items: [{ kind: "device", id: device.id }] },
      { type: "selectWindow", sheetId, x0: 0, y0: 0, x1: 12, y1: 12 },
      { type: "selectCrossing", sheetId, x0: 0, y0: 0, x1: 12, y1: 12 },
      { type: "clearSelection" },
    ];
    for (const action of picks) {
      const full = applyAction({ document: picked, action, now });
      const held = applyActionHoldingPages({ document: picked, action, now });
      expect(plain(held), action.type).toBe(plain(full));
      expect(settleDragPages(held), action.type).toBe(held);
    }
  });

  it("a settled job settles to itself", () => {
    const late = settleDragPages(applyActionHoldingPages({ document: school, action: edits[2]![1], now }));
    expect(settleDragPages(late)).toBe(late);
  });
});
