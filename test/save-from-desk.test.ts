import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlotValue, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

// A save read the job back and worked every schedule out again, 117 ms on the page's own thread a few seconds after
// each edit, which showed as a stutter in the pan (KAL-1016). A job off the desk is laid out already.
const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
const at = (xIn: number, yIn: number) => ({ xIn, yIn });
const draw = (document: PlotDocument, action: object): PlotDocument => applyAction({ document, action: action as never });
const text = (document: PlotDocument): string => JSON.stringify(document);

describe("a save off the desk", () => {
  const jobs: [string, PlotDocument][] = [
    ["as it opens", parsePlotValue(JSON.parse(text(school)))],
    ["a mark drawn", draw(school, { type: "drawLine", sheetId: "B1", a: at(2, 2), b: at(6, 2) })],
    ["half its devices gone", school.devices.slice(0, Math.floor(school.devices.length / 2)).reduce<PlotDocument>((job, { id }) => draw(job, { type: "deleteDevice", deviceId: id }), school)],
  ];
  it.each(jobs)("keeps the same job as one worked out in full: %s", (_name, job) => {
    expect(text(parsePlotValue(JSON.parse(text(job)), false, "as-they-are"))).toBe(text(parsePlotValue(JSON.parse(text(job)))));
  });

  it("leaves a panel name no panel has to the next opening, which clears it", () => {
    const dangling = { ...school, devices: school.devices.map((d) => (d.fields && "panel" in d.fields ? { ...d, fields: { ...d.fields, panel: "ACP-9-99" } } : d)) } as PlotDocument;
    const saved = parsePlotValue(JSON.parse(text(dangling)), false, "as-they-are");
    expect(text(parsePlotValue(JSON.parse(text(saved))))).toBe(text(parsePlotValue(JSON.parse(text(dangling)))));
  });

  it("still refuses a damaged job, so it never goes over a good one", () => {
    const { project: _project, ...rest } = JSON.parse(text(school)) as Record<string, unknown>;
    expect(() => parsePlotValue(rest, false, "as-they-are")).toThrow(/Project is missing/);
    expect(() => parsePlotValue({ ...rest, project: school.project, devices: "none" }, false, "as-they-are")).toThrow();
  });
});

// At the start Plot laid out every page of every job on the computer before Home could show its list.
describe("a job read for Home's list", () => {
  it.each([
    ["as made", school],
    ["with a panel name no panel has", { ...school, devices: school.devices.map((d) => (d.fields && "panel" in d.fields ? { ...d, fields: { ...d.fields, panel: "ACP-9-99" } } : d)) } as PlotDocument],
    ["with no schedule pages yet", { ...school, sections: school.sections.filter((s) => s.letter !== "E" && s.letter !== "F") } as PlotDocument],
  ])("opens as the same job as one read in full at once: %s", (_name, job) => {
    const listed = parsePlotValue(JSON.parse(text(job)), false, "not-yet");
    expect(text(parsePlotValue(listed))).toBe(text(parsePlotValue(JSON.parse(text(job)))));
  });
});
