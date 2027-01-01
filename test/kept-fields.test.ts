import { expect, test } from "vitest";
import { types } from "node:util";
import { applyAction, createProject, parsePlot, parsePlotValue, serializePlot } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";

type Loose = Record<string, any>;

/** A saved job with a Sheet and a Block, as plain JSON. */
function savedJob(): Loose {
  let document = createProject({ name: "Kept", now: new Date("2026-12-24T00:00:00Z") });
  document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  const sheetId = allSheets(document)[0]!.id;
  const blockId = document.stencil.blocks[0]!.id;
  document = applyAction({ document, action: { type: "dropDevice", sheetId, blockId, xIn: 3, yIn: 3 } });
  return JSON.parse(serializePlot(document));
}

/** The same job as a newer Plot might write it. */
function newerJob(): Loose {
  const raw = savedJob();
  raw.rooms = [{ id: "r1", name: "Gym" }];
  raw.project.region = "NJ";
  raw.sections.find((section: Loose) => section.sheets.length > 0).sheets[0].fog = { depth: 3 };
  for (const device of raw.devices) device.warranty = "5 years";
  return raw;
}

const firstSheet = (raw: Loose): Loose => raw.sections.find((section: Loose) => section.sheets.length > 0).sheets[0];

test("fields a newer Plot wrote are still in the file after an older one saves it", () => {
  const raw = newerJob();
  expect(raw.devices.length).toBeGreaterThan(0);
  const written = JSON.parse(serializePlot(parsePlot(JSON.stringify(raw)))) as Loose;
  expect(written.rooms).toEqual([{ id: "r1", name: "Gym" }]);
  expect(written.project.region).toBe("NJ");
  expect(firstSheet(written).fog).toEqual({ depth: 3 });
  expect(written.devices.map((device: Loose) => device.warranty)).toEqual(raw.devices.map(() => "5 years"));
  expect(written.keptFields).toBeUndefined();
});

test("they last through the trip between the desk and the server, and through an edit", () => {
  const opened = parsePlot(JSON.stringify(newerJob()));
  const overTheWire = parsePlotValue(JSON.parse(JSON.stringify(opened)));
  expect(overTheWire).toEqual(JSON.parse(JSON.stringify(opened)));
  const sheetId = allSheets(overTheWire)[0]!.id;
  const edited = applyAction({ document: overTheWire, action: { type: "dropDevice", sheetId, blockId: overTheWire.devices[0]!.blockId, xIn: 5, yIn: 3 } });
  const written = JSON.parse(serializePlot(edited)) as Loose;
  expect(written.rooms).toHaveLength(1);
  expect(firstSheet(written).fog).toEqual({ depth: 3 });
});

test("a job this Plot wrote has nothing set aside, and nothing left watching it", () => {
  const job = parsePlot(JSON.stringify(savedJob()));
  expect(job.keptFields).toBeUndefined();
  const walk = (value: unknown): void => {
    if (typeof value !== "object" || value === null) return;
    expect(types.isProxy(value)).toBe(false);
    for (const inner of Object.values(value)) walk(inner);
  };
  walk(parsePlot(JSON.stringify(newerJob())));
});

test("an old field the reader moves somewhere new does not come back", () => {
  const raw = savedJob();
  raw.closetSettings = { "no-such-closet": { rackUnits: 12 } };
  expect(JSON.parse(serializePlot(parsePlot(JSON.stringify(raw)))).closetSettings).toBeUndefined();
});
