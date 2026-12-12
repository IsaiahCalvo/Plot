import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import type { RiserItem } from "../src/document/riser/riser-items.ts";
import { drawingListItems, RFI_WRAP_PAD, rfiLayout } from "../src/document/front-layout-list.ts";
import { table, type FrontItem } from "../src/document/front-layout-kit.ts";

/**
 * KAL-804, blind test round 5 rough spots (Lopatcong MS, Bellmawr, Del Campo).
 * Steps from each job's plot-result-5/gaps.md.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-804-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

const riserTexts = (job: string): string[] => {
  const doc = openJob(root, job).document;
  const sheet = doc.sections.flatMap((section) => section.sheets).find((one) => one.kind === "riser")!;
  return riserItemsForSheet(doc as never, sheet).flatMap((item: RiserItem) => (item.kind === "text" ? [item.text] : []));
};

describe("item 1: the riser draws a field panel's doors off it (Lopatcong gym door on ACP-1-01 in C125)", () => {
  it("branches the door from the panel in C125, and leaves an AC12 over its own door as it was", async () => {
    // Round 4's shape: readers on the ground floor, the one closet guessed in Tech upstairs.
    await ok("job", "new", "P", "--name", "P", "--systems", "Access Control");
    await ok("sheet", "add", "P", "--section", "B", "--name", "Second Floor", "--floor", "2");
    await ok("sheet", "scale", "P", "B01", "--scale", "1\" = 20'-0\"");
    await ok("sheet", "scale", "P", "B02", "--scale", "1\" = 20'-0\"");
    await ok("closet", "add", "P", "--floor", "2", "--room", "Tech", "--place", "assumed");
    await ok("closet", "spot", "P", "MDF", "--sheet", "B02", "--at", "16.9,10.5");
    await ok("device", "add", "P", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "30,16", "--at", "14,8", "--at", "16,8");
    await ok("device", "add", "P", "--block", "ACP", "--sheet", "B02", "--at", "16.9,11", "--location", "MDF (Tech)");
    await ok("device", "add", "P", "--block", "ACP", "--sheet", "B01", "--at", "29,15", "--location", "C125 (assumed)");
    await ok("device", "set", "P", "ACP-1-01", "--cable", "A1");
    await ok("panel", "assign", "P", "CR-1-02", "CR-1-03", "--panel", "ACP-2-01");
    await ok("panel", "assign", "P", "CR-1-01", "--panel", "ACP-1-01");
    const riser = await ok("riser", "show", "P");
    const branch = riser.groups.find((group: any) => group.devices.includes("ACP-1-01"));
    expect(branch.doorBranches).toEqual([{ label: "To Card Reader (Typ. of 1): CR-1-01", cables: expect.stringMatching(/^\S+ \(Typ\.\)$/), devices: ["CR-1-01"] }]);
    // The reader's cable runs to the panel, not to the closet: no branch of its own off the closet's trunk.
    expect(riser.groups.flatMap((group: any) => group.devices)).not.toContain("CR-1-01");
    const texts = riserTexts("P");
    expect(texts).toContain("CR-1-01");
    expect(texts).toContain(branch.doorBranches[0].cables);

    // An AC12 over its door is its door: no door branch under it.
    await ok("device", "set", "P", "ACP-2-01", "--model", "AC12");
    await ok("device", "add", "P", "--block", "ACP", "--sheet", "B02", "--at", "5,5", "--model", "AC12");
    await ok("device", "add", "P", "--block", "CR", "--sheet", "B02", "--typical", "A6", "--at", "5.5,5");
    await ok("panel", "assign", "P", "CR-2-01", "--panel", "ACP-2-02");
    const again = await ok("riser", "show", "P");
    const atDoor = again.groups.find((group: any) => group.devices.includes("ACP-2-02"));
    expect(atDoor.label).toMatch(/serving \(1\) door$/);
    expect(atDoor.doorBranches).toBeUndefined();
  }, 180_000);
});

describe("item 2: each Pending RFI row's last line stands clear of the rule under it (Lopatcong A03)", () => {
  const long = "The door map marks three Fire/Panic Doors with no reader (two on the ground floor, one on the second). We leave them as they are. Confirm they need no new hardware.";
  // How far a box's bottom sits under the last line of words drawn in it (inches).
  const clearance = (items: readonly FrontItem[], words: string): number => {
    const lines = items.filter((item): item is Extract<FrontItem, { kind: "text" }> => item.kind === "text" && words.includes(item.text) && item.text.length > 3);
    const last = lines.reduce((low, item) => (item.y > low.y ? item : low));
    const box = items.find((item): item is Extract<FrontItem, { kind: "box" }> => item.kind === "box" && item.y < last.y && item.y + item.h > last.y && item.x <= last.x && item.x + item.w > last.x)!;
    return box.y + box.h - last.y;
  };

  it("pads a wrapped row, and draws its rows as tall as the log's layout counts them", () => {
    const columns = [{ label: "RFI Description", w: 3 }];
    const plain: FrontItem[] = [];
    const padded: FrontItem[] = [];
    const plainBottom = table(plain, { x: 0, y: 0, columns, rows: [[long]], sizePt: 18, rowH: 0.34 });
    const paddedBottom = table(padded, { x: 0, y: 0, columns, rows: [[long]], sizePt: 18, rowH: 0.34, wrapPad: RFI_WRAP_PAD });
    expect(paddedBottom - plainBottom).toBeCloseTo(RFI_WRAP_PAD, 6);
    // 18 pt Arial's descender is about 0.05 in: the plain row left the last line on the rule.
    expect(clearance(plain, long)).toBeLessThan(0.09);
    expect(clearance(padded, long)).toBeGreaterThan(0.13);
    // A one-line row keeps its height.
    expect(table([], { x: 0, y: 0, columns, rows: [["guess."]], sizePt: 18, rowH: 0.34, wrapPad: RFI_WRAP_PAD })).toBeCloseTo(0.34 * 2, 6);
  });

  it("lays the A03 log out with the padded rows", () => {
    const list = { rows: [], issues: [], rfis: [{ gc: "", se: "", description: long }, { gc: "", se: "", description: "Confirm the room of MDF (Tech): it is placed on a guess." }] } as never;
    const items = drawingListItems(list, 0, 20, 14);
    expect(clearance(items, long)).toBeGreaterThan(0.13);
    expect(rfiLayout(list, 20, 14, 1).left).toBe(0);
  });
});

describe("item 3: Cable Schedule backbone rows on a campus of NTS plans (Bellmawr)", () => {
  const rowsOf = (table: any): { heading?: string; cells: Record<string, string> }[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => ({ heading: group.heading, cells: row.cells })));
  it("prints the Building, the closet's full name and a ± length, and a typed length stays plain", async () => {
    await ok("job", "new", "B", "--name", "B", "--systems", "Video Surveillance");
    await ok("sheet", "add", "B", "--section", "B", "--name", "Bell Oaks", "--floor", "1");
    // Each school its own riser, so each has its own MDF (Bellmawr's round 5 steps).
    await ok("riser", "sites", "B", "separate");
    for (const [sheet, school] of [["B01", "Burke"], ["B02", "Bell Oaks"]] as const) {
      await ok("sheet", "building", "B", sheet, "--building", school);
      await ok("sheet", "scale", "B", sheet, "--scale", "1\" = 20'-0\"");
      await ok("sheet", "scale", "B", sheet, "--nts");
    }
    for (const school of ["Burke", "Bell Oaks"]) {
      await ok("closet", "add", "B", "--floor", "1", "--building", school, "--room", `${school} Office`);
      await ok("closet", "add", "B", "--floor", "1", "--building", school);
    }
    for (const [sheet, school] of [["B01", "Burke"], ["B02", "Bell Oaks"]] as const) {
      await ok("closet", "spot", "B", `MDF, ${school}`, "--sheet", sheet, "--at", "5,5");
      await ok("closet", "spot", "B", `IDF 1, ${school}`, "--sheet", sheet, "--at", "20,12");
      await ok("device", "add", "B", "--block", "C", "--sheet", sheet, "--at", "8,8");
      await ok("riser", "backbone", "edit", "B", "--from", `IDF 1, ${school}`, "--existing", "on");
    }
    const backbones = rowsOf(await ok("schedule", "show", "B", "cable")).filter((row) => row.heading === "Backbones");
    expect(backbones.map((row) => [row.cells.Building, row.cells.From, row.cells.To])).toEqual([
      ["Burke", "IDF 1, Burke", "MDF, Burke"],
      ["Bell Oaks", "IDF 1, Bell Oaks", "MDF, Bell Oaks"],
    ]);
    for (const row of backbones) expect(row.cells.Length).toMatch(/^±\d+ ft$/);
    // A length he typed is his own figure: no ±.
    await ok("riser", "backbone", "edit", "B", "--from", "IDF 1, Burke", "--length", "150");
    const typed = rowsOf(await ok("schedule", "show", "B", "cable")).find((row) => row.heading === "Backbones" && row.cells.Building === "Burke")!;
    expect(typed.cells.Length).toBe("150 ft");
  }, 180_000);
});

describe("item 4: camera detail words (Del Campo N1, N2, N3)", () => {
  const shown = async (job: string, code: string): Promise<any> => ok("typical", "show", job, code);
  const drawn = async (job: string, code: string): Promise<string> => {
    const svg = path.join(root, `${job}-${code}.svg`);
    await ok("typical", "render", job, code, "--out", svg);
    return (await import("node:fs")).readFileSync(svg, "utf8");
  };

  it("prints no mount note on a detail that draws one mount, and Schneider's on one that draws two", async () => {
    await ok("job", "new", "D", "--name", "D", "--systems", "Cameras");
    await ok("device", "add", "D", "--block", "i-PRO WV-S32402-F2L");
    await ok("device", "add", "D", "--block", "Verkada CD43");
    const typicals = await ok("typical", "list", "D");
    const one = typicals.find((t: any) => /Base Bracket, Surface Ceiling/.test(t.heading)).typical;
    const two = typicals.find((t: any) => /Recessed or Surface Ceiling/.test(t.heading)).typical;
    // One mount drawn: nothing for the Camera Schedule to pick, so no note and no lone "Note:" heading.
    expect((await shown("D", one)).notesAsPrinted).toEqual([]);
    const svg = await drawn("D", one);
    expect(svg).not.toContain("each way to mount");
    expect(svg).not.toMatch(/>Notes?:</);
    // Two mounts drawn (recessed and surface): Schneider's note sends you to the Camera Schedule, by the Page it
    // prints on: a short one rides G01 in a job with no N Section (issue 843, 6954cefe5).
    expect((await shown("D", two)).notesAsPrinted).toEqual(["Reference to Page G01 for mounting type."]);
  }, 180_000);

  it("draws an EDC wall camera on P3 with EDC's words, and leaves Schneider's P3 as he drew it", async () => {
    await ok("job", "new", "W", "--name", "W", "--systems", "Cameras");
    await ok("device", "add", "W", "--block", "C", "--model", "WV-S25500-V3LN", "--typical", "library:N42");
    const svg = await drawn("W", "N42");
    expect(svg).toContain("Wall Mounted - Exterior");
    expect(svg).toContain("Masonry Wall");
    expect(svg).toContain("Exterior Soffit");
    expect(svg).not.toMatch(/Podium|Stone Wall|Outdoor Panel/);
    // The Camera Schedule still reads its wall as Masonry (KAL-777).
    const rows = (await ok("schedule", "show", "W", "camera")).groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
    expect(rows[0]["Wall Type"]).toBe("Masonry");
    const { sceneDrawing } = await import("../src/document/typical-gen/scene-typical.ts");
    const { RC_P3 } = await import("../src/document/typical-gen/presets/camera-rock-center.ts");
    const words = sceneDrawing(RC_P3).prims.flatMap((prim: any) => (prim.t === "text" ? [prim.s] : []));
    expect(words).toContain("Wall Mounted – Exterior (Podium)");
    expect(words).toContain("Stone Wall");
  }, 180_000);
});
