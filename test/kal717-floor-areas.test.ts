import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { setWarnings } from "../src/document/issue-checks.ts";
import { closetTagsAway } from "../src/document/closet-tag-floor.ts";
import { frontItems } from "../src/document/front-layout.ts";
import type { FrontItem } from "../src/document/front-layout-kit.ts";

/**
 * KAL-717, blind test 02 (Bellmawr): EDC keeps one Sheet per source page, with several floors on it (Burke's
 * basement, first and second floor plans on p1; Park's first and second on p4). A floor area marks part of a plan
 * Sheet as another floor (and Building); the Devices in it take that floor, and their tags, cable tags, closets,
 * schedules and Legend follow. A Sheet with no areas works as before.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-717-areas-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => (await runCommand(root, argv)) as any;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const raw = (job: string): string => readFileSync(path.join(root, job, `${job}.plt`), "utf8");
const docOf = (job: string): PlotDocument => parsePlot(raw(job));
const byTag = (doc: PlotDocument, tag: string) => doc.devices.find((d) => d.name === tag);

describe("several floors on one Sheet", () => {
  it("gives a Device the floor of the area it sits in, and the Sheet's outside it", { timeout: 120_000 }, async () => {
    await ok("job", "new", "A", "--name", "A");
    await ok("sheet", "area", "add", "A", "B01", "--rect", "0,0,5,5", "--floor", "P1", "--name", "Basement Floor Plan");
    await ok("device", "add", "A", "--block", "C", "--sheet", "B01", "--at", "2,2", "--at", "8,8");
    let doc = docOf("A");
    expect(byTag(doc, "C-P1-01")?.buildingFloor).toBe(-1);
    expect(byTag(doc, "C-1-01")?.buildingFloor).toBe(1);
    // The cable tag carries the floor too, and the Cable Schedule groups by it.
    const cable = await ok("schedule", "show", "A", "cable");
    const tags = cable.groups.flatMap((g: any) => g.rows.map((r: any) => r.cells["Cable Tag"]));
    expect(tags).toContain("C-P1-01");
    expect(cable.groups.map((g: any) => g.heading)).toEqual(expect.arrayContaining(["Floor 1"]));
    // A Device moved into the area takes its floor; one moved out goes back to the Sheet's.
    await ok("device", "move", "A", "C-1-01", "--by", "-5,-5");
    doc = docOf("A");
    expect(doc.devices.every((d) => d.buildingFloor === -1)).toBe(true);
    // No "tag of another floor" warning: on a Sheet of several floors the spot decides.
    expect(setWarnings(doc).some((w) => w.kind === "otherFloorTag")).toBe(false);
    const list = await ok("sheet", "area", "list", "A");
    expect(list[0].areas[0]).toMatchObject({ area: 1, floor: "P1", name: "Basement Floor Plan", devices: expect.arrayContaining(["C-P1-01"]) });
  });

  it("keeps a typed tag when the area's floor changes, and gives Plot's tags the new floor", { timeout: 120_000 }, async () => {
    await ok("job", "new", "T", "--name", "T");
    await ok("sheet", "area", "add", "T", "B01", "--rect", "0,0,5,5", "--floor", "2");
    await ok("device", "add", "T", "--block", "C", "--sheet", "B01", "--at", "1,1", "--at", "2,2");
    await ok("device", "set", "T", "C-2-02", "--tag", "INT-7");
    await ok("sheet", "area", "set", "T", "B01", "--area", "1", "--floor", "3");
    let doc = docOf("T");
    expect(byTag(doc, "INT-7")?.buildingFloor).toBe(3);
    expect(byTag(doc, "C-3-01")?.buildingFloor).toBe(3);
    await ok("sheet", "area", "remove", "T", "B01", "--area", "all");
    doc = docOf("T");
    expect(doc.devices.every((d) => d.buildingFloor === 1)).toBe(true);
    expect(byTag(doc, "INT-7")).toBeTruthy();
    expect(allSheets(doc).find((s) => s.id.endsWith("B01") || s.name === "B01")?.floorAreas).toBeUndefined();
  });

  it("homes a Device in an area of another Building to that Building's closet, and counts it there", { timeout: 120_000 }, async () => {
    await ok("job", "new", "C", "--name", "C");
    await ok("sheet", "building", "C", "B01", "--building", "Main");
    await ok("sheet", "area", "add", "C", "B01", "--rect", "10,0,5,5", "--floor", "1", "--building", "Annex");
    await ok("closet", "add", "C", "--floor", "1", "--building", "Main", "--room", "101");
    await ok("closet", "add", "C", "--floor", "1", "--building", "Annex", "--room", "A1");
    await ok("device", "add", "C", "--block", "C", "--sheet", "B01", "--at", "2,2", "--at", "12,2");
    const doc = docOf("C");
    const [main, annex] = [doc.devices.find((d) => d.placement.kind === "placed" && d.placement.xIn < 5)!, doc.devices.find((d) => d.placement.kind === "placed" && d.placement.xIn > 10)!];
    expect(annex.building).toBe("Annex");
    expect(main.building).toBeUndefined();
    // Tags restart in each Building, as on separate Sheets.
    expect(main.name).toBe("C-1-01");
    expect(annex.name).toBe("C-1-01");
    const listed = await ok("device", "list", "C");
    const closetOf = (x: number) => listed.find((d: any) => d.at[0] === x).closet;
    expect(closetOf(12)).toMatch(/Annex|A1/);
    expect(closetOf(2)).not.toMatch(/Annex|A1/);
    // The Legend counts each Building apart, the Annex area's camera under Annex.
    const legend = allSheets(doc).find((sheet) => sheet.kind === "legend")!;
    const heads = frontItems(doc, legend).filter((item): item is Extract<FrontItem, { kind: "text" }> => item.kind === "text" && item.bold === true).map((item) => item.text);
    expect(heads).toEqual(expect.arrayContaining(["Main", "Annex"]));
    // A closet tag inside the Annex area is on its own floor and Building: no "tag on another floor" warning.
    const annexCloset = (await ok("closet", "list", "C")).closets.find((c: any) => c.building === "Annex").closet;
    await ok("closet", "spot", "C", annexCloset, "--sheet", "B01", "--at", "13,4");
    expect(closetTagsAway(docOf("C"), allSheets(docOf("C")))).toEqual([]);
  });

  it("puts a riser tag on the basement area of the closet's own Sheet, reading up to it", { timeout: 120_000 }, async () => {
    // Bellmawr B01: Burke's MDF is on the first floor; the basement plan on the same page shows where the riser rises.
    await ok("job", "new", "R", "--name", "R");
    await ok("sheet", "area", "add", "R", "B01", "--rect", "0,0,8,6", "--floor", "P1");
    await ok("closet", "add", "R", "--floor", "1", "--room", "101");
    await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "4,3", "--riser");
    const doc = docOf("R");
    const words = allSheets(doc).flatMap((sheet) => sheet.shapes).map((shape) => (shape.geom as { text?: string }).text ?? "");
    expect(words.some((text) => /RISER UP TO MDF/.test(text))).toBe(true);
    // On the first floor part of the same Sheet it is the closet's own floor: no riser tag there.
    const own = await run("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "14,10", "--riser");
    expect(own.ok).toBe(false);
  });

  it("ties an added view to a floor with viewport set --floor", { timeout: 120_000 }, async () => {
    await ok("job", "new", "V", "--name", "V");
    await ok("viewport", "add", "V", "--sheet", "B01", "--crop", "1,1,4,3");
    await ok("viewport", "set", "V", "B01/2", "--floor", "2");
    await ok("device", "add", "V", "--block", "C", "--sheet", "B01", "--at", "3,2", "--at", "12,10");
    const doc = docOf("V");
    expect(doc.devices.map((d) => d.name).sort()).toEqual(["C-1-01", "C-2-01"]);
    const views = await ok("viewport", "list", "V");
    expect(views.find((v: any) => v.viewport === "B01/2").floor).toBe("2");
    const main = await run("viewport", "set", "V", "B01/1", "--floor", "3");
    expect(main.ok).toBe(false);
    expect(main.error).toMatch(/sheet area add/);
  });

  it("leaves a Sheet of one floor exactly as before", { timeout: 120_000 }, async () => {
    await ok("job", "new", "O", "--name", "O");
    await ok("device", "add", "O", "--block", "C", "--sheet", "B01", "--at", "2,2");
    const text = raw("O");
    expect(text).not.toMatch(/floorAreas/);
    const doc = parsePlot(text);
    expect(doc.devices[0]).not.toHaveProperty("building");
    expect(serializePlot(parsePlot(serializePlot(doc)))).toBe(serializePlot(doc));
  });

  it("refuses a bad box or floor in plain words", async () => {
    await ok("job", "new", "E", "--name", "E");
    expect((await run("sheet", "area", "add", "E", "B01", "--rect", "1,1,0,4", "--floor", "2")).error).toMatch(/width and height/);
    expect((await run("sheet", "area", "add", "E", "B01", "--rect", "1,1,4,4")).error).toMatch(/--floor/);
    expect((await run("sheet", "area", "set", "E", "B01", "--area", "1", "--floor", "2")).error).toMatch(/no floor areas yet/);
  });
});
