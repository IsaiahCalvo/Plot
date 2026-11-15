import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { defaultCableTypes, parseCableType } from "../src/document/cable-types.ts";
import { cableMaxRunFt, deviceMaxRun, ETHERNET_MAX_RUN_FT, overSection, runOverText, runsOverOn } from "../src/document/max-run.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { deviceRunOn, planScaleOf, polylineLengthIn } from "../src/document/pathways.ts";
import { allSheets } from "../src/document/sheet.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const sheetOf = (document: PlotDocument, id = "B1") => allSheets(document).find((sheet) => sheet.id === id)!;
const device = (document: PlotDocument, name: string) => document.devices.find((item) => item.name === name)!;
const p = (xIn: number, yIn: number) => ({ xIn, yIn });

/** C-1-03 to the closet, zigzagging up and down the plan so the run is long. */
const ZIGZAG = [p(23.8, 13.97), p(23.8, 15.1), p(9, 15.1), p(9, 3.5), p(26, 3.5), p(26, 15), p(10, 15), p(10, 4), p(18.74, 4), p(18.74, 4.97)];

function withRoute(points = ZIGZAG, document = demo()): PlotDocument {
  return applyAction({ document, action: { type: "drawPathway", sheetId: "B1", id: "hr", kind: "homeRun", toLabel: "IDF-1", points } });
}

describe("cable max run", () => {
  it("knows Ethernet stops at 295 ft and other cables have no limit", () => {
    const byCode = new Map(defaultCableTypes().map((type) => [type.code, type]));
    expect(cableMaxRunFt(byCode.get("A1")!)).toBe(ETHERNET_MAX_RUN_FT);
    expect(cableMaxRunFt(byCode.get("A4")!)).toBe(295);
    expect(cableMaxRunFt(byCode.get("A7")!)).toBe(295);
    expect(cableMaxRunFt(byCode.get("U2")!)).toBeNull();
    expect(cableMaxRunFt(byCode.get("E2")!)).toBeNull();
    expect(cableMaxRunFt({ ...byCode.get("E2")!, maxRunFt: 500 })).toBe(500);
    expect(cableMaxRunFt({ ...byCode.get("A1")!, maxRunFt: 0 })).toBeNull();
  });

  it("reads maxRunFt from the .plt only when it is a number of feet", () => {
    const base = { id: "c", code: "Z1", description: "", application: "", installation: "", maker: "", partNumber: "" };
    expect(parseCableType({ ...base, maxRunFt: 350 }).maxRunFt).toBe(350);
    expect("maxRunFt" in parseCableType({ ...base, maxRunFt: "far" })).toBe(false);
    expect("maxRunFt" in parseCableType({ ...base, maxRunFt: -5 })).toBe(false);
    expect("maxRunFt" in parseCableType(base)).toBe(false);
  });

  it("opens an old job unchanged: no maxRunFt is written", () => {
    expect(JSON.stringify(demo().cableTypes)).not.toContain("maxRunFt");
  });

  it("flags a CAT 6 camera routed past 295 ft, and not one under it", () => {
    const document = withRoute();
    const sheet = sheetOf(document);
    const cam = device(document, "C-1-03");
    expect(deviceMaxRun(document, cam)?.maxFt).toBe(295);
    const run = deviceRunOn(sheet, cam)!;
    expect(run.lengthFt).toBeGreaterThan(295);
    const overs = runsOverOn(document, sheet);
    const mine = overs.find((over) => over.deviceId === cam.id)!;
    expect(mine.overFt).toBe(run.lengthFt! - 295);
    expect(runOverText(mine)).toBe(`C-1-03 runs ${run.lengthFt} ft. CAT 6 stops at 295 ft, so it is ${mine.overFt} ft over.`);
    const short = withRoute([p(23.8, 13.97), p(23.8, 15.1), p(18.74, 15.1), p(18.74, 4.97)]);
    expect(runsOverOn(short, sheetOf(short))).toEqual([]);
  });

  it("follows a limit set by hand on the Cable Type", () => {
    const short = withRoute([p(23.8, 13.97), p(23.8, 15.1), p(18.74, 15.1), p(18.74, 4.97)]);
    const a1 = short.cableTypes.find((type) => type.code === "A1")!;
    const tight = applyAction({ document: short, action: { type: "editCableType", cableTypeId: a1.id, patch: { maxRunFt: 20 } } });
    expect(runsOverOn(tight, sheetOf(tight)).length).toBeGreaterThan(0);
    const none = applyAction({ document: withRoute(), action: { type: "editCableType", cableTypeId: a1.id, patch: { maxRunFt: 0 } } });
    expect(runsOverOn(none, sheetOf(none))).toEqual([]);
  });

  it("says nothing on a plan with no scale", () => {
    const document = withRoute();
    const raw = JSON.parse(JSON.stringify(document));
    const sheet = raw.sections.flatMap((s: { sheets: unknown[] }) => s.sheets).find((s: { id: string }) => s.id === "B1");
    sheet.viewport.underlay.pageScales = [];
    const bare = parsePlot(JSON.stringify(raw));
    expect(planScaleOf(sheetOf(bare))).toBeNull();
    expect(runsOverOn(bare, sheetOf(bare))).toEqual([]);
    expect(setWarnings(bare).some((w) => w.kind === "runTooLong")).toBe(false);
  });

  it("marks the route past the limit, ending at the closet end", () => {
    const document = withRoute();
    const sheet = sheetOf(document);
    const cam = device(document, "C-1-03");
    const over = runsOverOn(document, sheet).find((item) => item.deviceId === cam.id)!;
    const route = sheet.pathways![0]!;
    const section = overSection(route, cam.placement as { xIn: number; yIn: number }, over.maxFt, planScaleOf(sheet)!);
    expect(section.at(-1)).toEqual(route.points.at(-1));
    const feet = polylineLengthIn(section) / planScaleOf(sheet)! / 12;
    expect(Math.abs(feet - over.overFt)).toBeLessThan(1.5);
  });

  it("lists each long run in the Issue checks", () => {
    const document = withRoute();
    const warnings = setWarnings(document).filter((w) => w.kind === "runTooLong");
    expect(warnings.length).toBeGreaterThan(0);
    expect(setWarningText(warnings[0]!)).toMatch(/runs \d+ ft\. CAT 6 stops at 295 ft, so it is \d+ ft over\. Move the closet end/);
  });

  it("offers a PoE extender, and one midway lets the run go 590 ft and is bought on the BOM (hub job 111 gap 2)", () => {
    const document = withRoute();
    const cam = device(document, "C-1-03");
    const warning = setWarnings(document).find((w) => w.kind === "runTooLong" && w.over.deviceId === cam.id)!;
    expect(setWarningText(warning)).toContain("put a PoE extender midway: select C-1-03 and set Extender (under Typical and cable) to PoE extender midway; the BOM buys a TRENDnet TPE-P521ES.");
    const extended = applyAction({ document, action: { type: "setDevicesField", deviceIds: [cam.id], field: "extender", value: "Yes" } });
    expect(deviceMaxRun(extended, device(extended, "C-1-03"))).toMatchObject({ maxFt: 590, words: "CAT 6 with a PoE extender midway" });
    const length = deviceRunOn(sheetOf(extended), device(extended, "C-1-03"))!.lengthFt!;
    expect(length).toBeLessThan(590);
    expect(runsOverOn(extended, sheetOf(extended)).some((over) => over.deviceId === cam.id)).toBe(false);
    const bom = bomSchedule(extended as never).groups.flatMap((group) => group.rows.map((row) => row.cells.join(" | ")));
    expect(bom.find((row) => row.includes("TPE-P521ES"))).toMatch(/TRENDnet \| TPE-P521ES \| 1 \| 1 Device$/);
  });
});
