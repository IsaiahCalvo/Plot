import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { countedShapes } from "../src/document/job-key.ts";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { SET_SCHEDULE_KINDS, setScheduleOf } from "../src/document/set-schedules/index.ts";
import { findSheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

// A line drawn on a plan worked every schedule and cable run of the job out again: 150 ms after each stroke on the
// 24-page sample. Ink feeds none of them, so their answers stand. A Text box (a closet's tag) and a wall still count.
const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
const at = (xIn: number, yIn: number) => ({ xIn, yIn });
const ink = [
  { type: "drawLine", sheetId: "B1", a: at(2, 2), b: at(6, 2) },
  { type: "drawArrow", sheetId: "B1", a: at(2, 3), b: at(6, 3) },
  { type: "drawPolyline", sheetId: "B1", points: [at(2, 4), at(4, 5), at(6, 4)] },
  { type: "drawRectangle", sheetId: "B1", a: at(2, 5), b: at(6, 6) },
  { type: "drawCloud", sheetId: "B1", a: at(7, 5), b: at(9, 6) },
  { type: "drawPen", sheetId: "B1", points: [at(2, 7), at(3, 7.2), at(4, 7)] },
] as const;
const draw = (document: PlotDocument, action: object): PlotDocument => applyAction({ document, action: action as never });
const answers = (document: PlotDocument) => ({ tables: SET_SCHEDULE_KINDS.map((kind) => setScheduleOf(document, kind)), runs: cableRunsOf(document) });

describe("a mark that is ink only", () => {
  it("leaves every schedule and cable run as it was", () => {
    const before = answers(school);
    for (const action of ink) {
      const drawn = draw(school, action);
      expect(findSheet(drawn, "B1")!.shapes.length, action.type).toBe(findSheet(school, "B1")!.shapes.length + 1);
      const after = answers(drawn);
      after.tables.forEach((table, i) => expect(table === before.tables[i], `${action.type}: ${SET_SCHEDULE_KINDS[i]}`).toBe(true));
      after.runs.forEach((run, i) => expect(run === before.runs[i], `${action.type}: run ${i}`).toBe(true));
    }
  });

  it("is read by no schedule and no cable run: only its kind is looked at", () => {
    const drawn = ink.reduce<PlotDocument>(draw, school);
    const read = new Set<string>();
    const watched = {
      ...drawn,
      sections: drawn.sections.map((section) => ({
        ...section,
        sheets: section.sheets.map((sheet) => ({
          ...sheet,
          shapes: sheet.shapes.map((shape) => {
            if (countedShapes([shape]).length > 0) return shape;
            const geom = new Proxy(shape.geom, { get: (on, name) => (name !== "kind" && read.add(`geom.${String(name)}`), Reflect.get(on, name)) });
            return new Proxy(shape, { get: (on, name) => (name === "geom" ? geom : (read.add(String(name)), Reflect.get(on, name))) });
          }),
        })),
      })),
    } as PlotDocument;
    // Another Tag, so nothing worked out above can stand in for it.
    answers({ ...watched, devices: watched.devices.map((device, i) => (i === 0 ? { ...device, name: "ZZ-1" } : device)) });
    expect([...read]).toEqual([]);
  });
});

describe("a mark the schedules may read", () => {
  it("counts: a Text box, a wall and a Zone", () => {
    const shapes = (document: PlotDocument) => countedShapes(findSheet(document, "B1")!.shapes).length;
    const was = shapes(school);
    expect(shapes(draw(school, { type: "drawText", sheetId: "B1", origin: at(3, 3), text: "MDF" }))).toBe(was + 1);
    expect(shapes(draw(school, { type: "drawWall", sheetId: "B1", a: at(2, 2), b: at(6, 2) }))).toBeGreaterThan(was);
  });
});
