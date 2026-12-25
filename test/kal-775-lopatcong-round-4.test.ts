import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { cropCuts } from "../src/agent/crop-cuts.ts";
import { openJob } from "../src/agent/session.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";

/**
 * KAL-775, blind test 01 round 4 (Lopatcong MS, access control): the bugs the round found.
 * Steps from plot-result-4/gaps.md.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-775-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

describe("bug 3: the Pending RFI Log's last lines and page render --crop", () => {
  it("names the lines a crop cuts and the crop that shows the whole row", async () => {
    await ok("job", "new", "R", "--name", "R", "--systems", "Access Control");
    await ok("front", "rfi", "R", "--description", "The door map marks three Fire/Panic Doors with no reader (two on the ground floor, one on the second). We leave them as they are. Confirm they need no new hardware.");
    const pdf = path.join(root, "a03.pdf");
    const shown = await ok("page", "render", "R", "A03", "--pdf", pdf, "--crop", "8,1,4,5");
    // The round's crop starts right of the RFI Description column's left edge: "hardware." sits wholly left of it.
    expect(shown.note).toMatch(/past the crop's left edge/);
    expect(shown.cropCuts.lines.join("\n")).toContain("The door map marks three Fire/Panic Doors with no");
    expect(shown.cropCuts.wider.x).toBeLessThan(8);
    const whole = await ok("page", "render", "R", "A03", "--pdf", pdf, "--crop", [shown.cropCuts.wider.x, 1, shown.cropCuts.wider.w, 5].join(","));
    expect(whole.cropCuts).toBeUndefined();
    expect(whole.note).toBeUndefined();
  }, 120_000);

  it("leaves lines inside the crop, or wholly outside it, alone", () => {
    const line = (text: string, xPt: number, wPt: number, yPt: number) => ({ text, x: xPt, y: yPt, w: wPt, size: 8, cx: xPt + wPt / 2, cy: yPt - 4 });
    const paper = { widthIn: 17, heightIn: 11 };
    expect(cropCuts([line("inside", 600, 50, 200), line("left of it", 100, 50, 200), line("below it", 500, 200, 600)], { x: 8, y: 1, w: 4, h: 5 }, paper)).toBeNull();
    const cut = cropCuts([line("across the right edge", 830, 100, 200)], { x: 8, y: 1, w: 4, h: 5 }, paper)!;
    expect([cut.left, cut.right, cut.wider.x]).toEqual([0, 1, 8]);
    expect(cut.wider.x + cut.wider.w).toBeGreaterThan(930 / 72);
  });
});

const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));

/** The round's shape: three readers on the ground floor (B01), the one closet guessed in Tech upstairs (B02), its ACP there. */
async function twoFloors(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job, "--systems", "Access Control");
  await ok("sheet", "add", job, "--section", "B", "--name", "Second Floor", "--floor", "2");
  await ok("sheet", "scale", job, "B01", "--scale", "1\" = 20'-0\"");
  await ok("sheet", "scale", job, "B02", "--scale", "1\" = 20'-0\"");
  await ok("closet", "add", job, "--floor", "2", "--room", "Tech", "--place", "assumed");
  await ok("closet", "spot", job, "MDF", "--sheet", "B02", "--at", "16.9,10.5");
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "30,16", "--at", "14,8", "--at", "16,8");
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B02", "--at", "16.9,11", "--location", "MDF (Tech)");
}

describe("bug 1: a panel placed outside the closet", () => {
  it("prints its own Location, draws on its own floor with a network cable to the closet, and its door branches from it", async () => {
    await twoFloors("P");
    await ok("device", "add", "P", "--block", "ACP", "--sheet", "B01", "--at", "29,15", "--location", "C125 (assumed)");
    await ok("panel", "assign", "P", "CR-1-02", "CR-1-03", "--panel", "ACP-2-01");
    await ok("panel", "assign", "P", "CR-1-01", "--panel", "ACP-1-01");
    const panels = (await ok("panel", "list", "P")).panels;
    expect(panels.find((one: any) => one.panel === "ACP-1-01").room).toBe("C125 (assumed)");
    expect(panels.find((one: any) => one.panel === "ACP-2-01").room).toBe("MDF (Tech)");
    // Its own network cable home: Issue asks for it, as for an AC12 at its door.
    expect(issueWarnings(openJob(root, "P").document).join("\n")).toContain("ACP-1-01 hangs outside the closet, but no cable takes it home");
    await ok("device", "set", "P", "ACP-1-01", "--cable", "A1");
    expect(issueWarnings(openJob(root, "P").document).join("\n")).not.toContain("no cable takes it home");
    const riser = await ok("riser", "show", "P");
    expect(riser.closets.find((one: any) => one.closet === "MDF").headEnd.map((gear: any) => gear.name)).toEqual(["ACP-2-01"]);
    const branch = riser.groups.find((group: any) => group.devices.includes("ACP-1-01"));
    expect(branch).toMatchObject({ floor: 1, label: "To Door Controller (Typ. of 1): ACP-1-01; serving (1) door", cables: "(1) A1" });
    expect(riser.groups.flatMap((group: any) => group.devices)).not.toContain("CR-1-01");
    const points = rowsOf(await ok("schedule", "show", "P", "access"));
    expect(points.find((row) => row["Point Name"] === "D-1-01")?.["Termination Location"]).toBe("C125 (assumed)");
    expect(points.find((row) => row["Point Name"] === "D-1-02")?.["Termination Location"]).toBe("MDF (Tech)");
    const cable = rowsOf(await ok("schedule", "show", "P", "cable"));
    for (const row of cable.filter((one) => one.From === "CR-1-01")) expect(row["Termination Location"]).toBe("ACP-1-01, C125 (assumed)");
    expect(cable.find((row) => row.From === "ACP-1-01")).toMatchObject({ Location: "C125 (assumed)", "Termination Location": "MDF (Tech)" });
  }, 180_000);

  it("keeps a panel on the closet's own floor in the closet, whatever its Location says (River Edge gap 6)", async () => {
    await twoFloors("Q");
    await ok("device", "add", "Q", "--block", "ACP", "--sheet", "B02", "--at", "5,5", "--location", "Main Office");
    expect((await ok("panel", "list", "Q")).panels.find((one: any) => one.panel === "ACP-2-02").room).toBe("MDF (Tech)");
  }, 120_000);
});

describe("bug 2: a second ACP and the doors already landed", () => {
  it("takes no door that lands on a panel, and an empty panel keeps the job's maker", async () => {
    await twoFloors("N");
    const before = (await ok("panel", "list", "N")).panels;
    expect(before.map((one: any) => [one.panel, one.doors.length])).toEqual([["ACP-2-01", 3]]);
    const added = await ok("device", "add", "N", "--block", "ACP", "--sheet", "B01", "--at", "29,15");
    expect(added.doorsMoved).toBeUndefined();
    expect(added.note).toBe("ACP-1-01 takes no doors yet: the doors keep their panels. To land one on it: plot panel assign <job> <door> --panel ACP-1-01.");
    const panels = (await ok("panel", "list", "N")).panels;
    const empty = panels.find((one: any) => one.panel === "ACP-1-01");
    expect(empty.doors).toEqual([]);
    expect(empty.family).toBe("Verkada");
    expect(empty.supplies).toEqual([]);
    expect(panels.find((one: any) => one.panel === "ACP-2-01")).toMatchObject({ family: "Verkada", doors: ["D-1-01", "D-1-02", "D-1-03"] });
    // One undo puts the panel and the doors' Panel fields back together.
    await ok("undo", "N");
    expect((await ok("panel", "list", "N")).panels.map((one: any) => one.panel)).toEqual(["ACP-2-01"]);
    // He lands the door he wants on it.
    await ok("redo", "N");
    await ok("panel", "assign", "N", "CR-1-01", "--panel", "ACP-1-01");
    expect((await ok("panel", "list", "N")).panels.find((one: any) => one.panel === "ACP-1-01").doors).toEqual(["D-1-01"]);
  }, 180_000);

  it("still lands doors that had no panel on the first ACP", async () => {
    await ok("job", "new", "M", "--name", "M", "--systems", "Access Control");
    await ok("device", "add", "M", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "14,8", "--at", "16,8");
    const added = await ok("device", "add", "M", "--block", "ACP", "--sheet", "B01", "--at", "2,2");
    expect(added.note).toBeUndefined();
    expect((await ok("panel", "list", "M")).panels[0].doors).toHaveLength(2);
  }, 120_000);
});

describe("bug 4: the maglock door's riser branch", () => {
  it("names only the cables on the branch, not the legs that start in the door's box", async () => {
    await ok("job", "new", "T", "--name", "T", "--systems", "Access Control");
    await ok("closet", "add", "T", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "T", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
    await ok("device", "add", "T", "--block", "D", "--sheet", "B01", "--at", "10,10");
    await ok("device", "add", "T", "--block", "CR", "--sheet", "B01", "--at", "10.2,9.8", "--at", "10.2,10.2");
    await ok("device", "set", "T", "CR-1-01", "CR-1-02", "--typical", "B5");
    const tick = () => buildRiserModel(openJob(root, "T").document as never).groups.find((group) => group.label.includes("CR-1-01"))!;
    // New wire: the reader's composite only. The bubble keeps "L,D1,E1".
    expect(tick().codeText).toBe("L (Typ.)");
    expect((await ok("device", "list", "T")).find((d: any) => d.device === "CR-1-01").cable).toBe("L,D1,E1");
    // The round's retrofit: the reader cable kept, the push button and maglock legs new at the door.
    await ok("device", "status", "T", "all", "replace", "--keep", "lock,contact,rex,cable");
    await ok("device", "status", "T", "CR-1-01", "CR-1-02", "replace", "--keep", "contact,cable");
    expect(tick().codeText).toBe("LX (Typ., existing)");
    expect((await ok("riser", "show", "T")).groups.find((group: any) => group.devices.includes("CR-1-01")).cables).toBe("(1) LX, existing");
  }, 120_000);
});
