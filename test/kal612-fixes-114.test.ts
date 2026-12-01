import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-612 fixes 114 (blind test set 7, round 1): cable lengths and pathways.
 * - Lined-up plans measure honestly: a path of pins beats one through a page match (job 04), two plans of one floor
 *   lined up side by side measure across (job 04), and two plans cut from one page take his pin, never the page (job 02).
 * - An intrusion zone lands on a board in its own closet first (job 02).
 * - `pathway add --joins` serves only the Devices named (job 01); `pathway add --from` draws many routes in one step (job 02).
 * - An intercom station rides the cable the job's cameras ride (job 02).
 * - `closet spot` refuses a spot off the Sheet, and a move that stands its words on a leader says so (job 02).
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
let root = "";

async function run(...argv: string[]) {
  return runCommand(root, argv);
}

async function ok(...argv: string[]): Promise<any> {
  const reply = await run(...argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Cells = Record<string, string>;
async function cable(job: string): Promise<Cells[]> {
  const shown = (await ok("schedule", "show", job, "cable")) as { groups?: { rows: { cells: Cells }[] }[]; rows?: { cells: Cells }[] };
  return (shown.groups ?? [{ rows: shown.rows ?? [] }]).flatMap((group) => group.rows.map((row) => row.cells));
}
const feetOf = (row: Cells | undefined): number => Number((row?.Length ?? "").replace(/[^0-9.]/g, "") || NaN);

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f114-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A plan Sheet on that floor, scaled 1 in of Viewport to the feet given; B01 is the job's first Sheet. */
async function plan(job: string, sheet: string, floor: number, feet: string | null, crop?: string, file = PLAN): Promise<void> {
  if (sheet !== "B01") await ok("sheet", "add", job, "--section", "B", "--name", `Plan ${sheet}`, "--floor", String(floor));
  else await ok("sheet", "floor", job, "B01", "--floor", String(floor));
  await ok("sheet", "plan", job, sheet, "--file", file, ...(file === PLAN ? ["--page", "1"] : []), ...(crop ? ["--crop", crop] : []));
  if (feet) await ok("sheet", "scale", job, sheet, "--from", "10,10", "--to", "11,10", "--length", feet, "--snap", "off");
}

describe("lined-up plans measure honestly (item 1)", { timeout: 240_000 }, () => {
  it("takes a path of pins over one through a page match (job 04 bug 1)", async () => {
    await ok("job", "new", "P", "--name", "P");
    await plan("P", "B01", 1, "10'");
    // B02 (floor 1) and B03 (floor 2) share a page and Plot's first scale: a page match, though here they show two
    // parts of the building.
    await plan("P", "B02", 1, null);
    await plan("P", "B03", 2, null);
    await plan("P", "B04", 2, "15'");
    await ok("closet", "add", "P", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "P", "MDF", "--sheet", "B01", "--at", "6,6");
    await ok("device", "add", "P", "--block", "C", "--sheet", "B03", "--at", "14,10", "--location", "Corridor");
    await ok("sheet", "line-up", "P", "B02", "--at", "10,10", "--to", "B01", "--to-at", "20,10");
    // His pins: B03 to B04 (one floor), then B04 to B01 beside the MDF.
    await ok("sheet", "line-up", "P", "B03", "--at", "14,10", "--to", "B04", "--to-at", "15,11");
    await ok("sheet", "line-up", "P", "B04", "--at", "15,11", "--to", "B01", "--to-at", "7,6");
    const row = (await cable("P")).find((one) => one.From === "C-2-01");
    expect(row?.Pathway).toBe("Estimate: no route drawn, down 1 floor to MDF");
    // The MDF lands half an inch from the camera on B03 at 20 ft an inch: 10 ft across, 14 ft down, 10 ft slack.
    // Through the page match it stood 26 in off on B01's 10 ft an inch, about 260 ft.
    expect(feetOf(row)).toBe(35);
  });

  it("measures across two plans of one floor once he lines them up (job 04 bug 2)", async () => {
    await ok("job", "new", "F", "--name", "F");
    await plan("F", "B01", 1, "10'");
    await plan("F", "B02", 1, "20'", undefined, path.resolve("scripts/demo/demo-aerial.png"));
    await ok("closet", "add", "F", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "F", "MDF", "--sheet", "B01", "--at", "6,6");
    await ok("device", "add", "F", "--block", "C", "--sheet", "B02", "--at", "12,10", "--location", "Addition");
    // Not lined up, the length stays blank (bughunt 17 ruling).
    expect(feetOf((await cable("F")).find((one) => one.From === "C-1-01"))).toBeNaN();
    await ok("sheet", "line-up", "F", "B02", "--at", "10,10", "--to", "B01", "--to-at", "6,6");
    const row = (await cable("F")).find((one) => one.From === "C-1-01");
    expect(row?.Pathway).toBe("Estimate: no route drawn, across to MDF");
    // 2 in at 20 ft an inch, plus 10 ft slack.
    expect(feetOf(row)).toBe(50);
  });

  it("measures two plans cut from one page by his pin, not by the page (job 02 bug 1)", async () => {
    await ok("job", "new", "W", "--name", "W");
    // One page draws two floors side by side: the left half is floor 1, the right half floor 2.
    await plan("W", "B01", 1, "10'", "0,0,1512,2160");
    await plan("W", "B02", 2, "10'", "1512,0,3024,2160");
    await ok("closet", "add", "W", "--floor", "1", "--name", "IDF 1");
    await ok("closet", "spot", "W", "IDF 1", "--sheet", "B01", "--at", "12,10");
    await ok("closet", "spot", "W", "IDF 1", "--sheet", "B02", "--riser", "--at", "12,10");
    await ok("device", "add", "W", "--block", "C", "--sheet", "B02", "--at", "18,10", "--location", "Wing");
    await ok("pathway", "add", "W", "--sheet", "B02", "--kind", "homeRun", "--to", "IDF 1", "--points", "18,10 12,10", "--devices", "C-2-01");
    await ok("sheet", "line-up", "W", "B02", "--at", "12,10", "--to", "B01", "--to-at", "12,10");
    const row = (await cable("W")).find((one) => one.From === "C-2-01");
    expect(row?.Pathway).toContain("Home run to IDF 1, down 1 floor");
    // 6 in at 10 ft an inch, 14 ft down, no leg on floor 1 (the riser lands on the closet), 10 ft slack.
    expect(feetOf(row)).toBeGreaterThanOrEqual(83);
    expect(feetOf(row)).toBeLessThanOrEqual(85);
  });
});

describe("intrusion zones land in their own closet (item 2, job 02 bug 5)", { timeout: 240_000 }, () => {
  it("puts a motion sensor on an expander in the closet its cable runs to, not the first by tag", async () => {
    await ok("job", "new", "A", "--name", "A");
    await plan("A", "B01", 1, null);
    await plan("A", "B02", 2, null);
    await plan("A", "B03", 3, null);
    await ok("closet", "add", "A", "--floor", "1", "--name", "MDF");
    await ok("closet", "add", "A", "--floor", "2", "--name", "IDF 2");
    await ok("closet", "spot", "A", "MDF", "--sheet", "B01", "--at", "8,8");
    await ok("closet", "spot", "A", "IDF 2", "--sheet", "B02", "--at", "20,15");
    // Floor 3 has no closet: its cables run to IDF 2 below it.
    await ok("closet", "floor-rule", "A", "--floor", "3", "--closet", "IDF 2");
    await ok("device", "add", "A", "--block", "BP", "--sheet", "B01", "--at", "8.5,8");
    await ok("device", "add", "A", "--block", "BE", "--sheet", "B01", "--at", "9,8");
    await ok("device", "add", "A", "--block", "BE", "--sheet", "B02", "--at", "20.5,15");
    await ok("device", "add", "A", "--block", "MS", "--sheet", "B03", "--at", "19,14", "--at", "18,14");
    const rows = (await cable("A")).filter((row) => row.From?.startsWith("MS-"));
    expect(rows.map((row) => row.To)).toEqual(["BE-2-01 Z1", "BE-2-01 Z2"]);
    // A Panel he types still wins.
    await ok("device", "set", "A", "MS-3-02", "--panel", "BE-1-01");
    expect((await cable("A")).find((row) => row.From === "MS-3-02")?.To).toBe("BE-1-01 Z1");
  });
});

describe("pathways (item 3)", { timeout: 240_000 }, () => {
  async function corridor(job: string): Promise<void> {
    await ok("job", "new", job, "--name", job);
    await plan(job, "B01", 1, "10'");
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "22,10");
    await ok("device", "add", job, "--block", "C", "--sheet", "B01", "--at", "8,10", "--at", "12,10", "--at", "16,12", "--location", "Corridor");
  }

  it("gives a --joins leg no Device he did not name, and says so (job 01 bug 1)", async () => {
    await corridor("J");
    await ok("pathway", "add", "J", "--sheet", "B01", "--kind", "homeRun", "--to", "MDF", "--points", "8,10 12,10 22,10", "--devices", "C-1-01,C-1-02");
    const reply = await ok("pathway", "add", "J", "--sheet", "B01", "--joins", "B01/1", "--points", "16,12 16,10");
    expect(reply.notes?.[0]).toContain("B01/2 serves no Device");
    const listed = (await ok("pathway", "list", "J")) as { pathway: string; devices: string[] }[];
    expect(listed.find((one) => one.pathway === "B01/2")?.devices).toEqual([]);
    expect(listed.find((one) => one.pathway === "B01/1")?.devices).toEqual(["C-1-01", "C-1-02"]);
    // Named, the leg takes just that Device.
    await ok("pathway", "add", "J", "--sheet", "B01", "--joins", "B01/1", "--points", "16,12 16,10", "--devices", "C-1-03");
    expect(((await ok("pathway", "list", "J")) as { pathway: string; devices: string[] }[]).find((one) => one.pathway === "B01/3")?.devices).toEqual(["C-1-03"]);
  });

  it("draws many routes from a list in one undo step, a leg joining a route drawn before it (job 02)", async () => {
    await corridor("L");
    const file = path.join(root, "routes.json");
    writeFileSync(file, JSON.stringify([
      { sheet: "B01", kind: "homeRun", to: "MDF", points: [[8, 10], [12, 10], [22, 10]], devices: ["C-1-01", "C-1-02"] },
      { sheet: "B01", joins: "B01/1", points: "16,12 16,10", devices: "C-1-03" },
    ]));
    const reply = await ok("pathway", "add", "L", "--from", file);
    expect(reply.pathways).toEqual(["B01/1", "B01/2"]);
    expect(reply.label).toBe("Draw 2 pathways");
    const listed = (await ok("pathway", "list", "L")) as { pathway: string; devices: string[]; kind: string }[];
    expect(listed.map((one) => [one.pathway, one.kind, one.devices.join(",")])).toEqual([["B01/1", "homeRun", "C-1-01,C-1-02"], ["B01/2", "homeRun", "C-1-03"]]);
    await ok("undo", "L");
    expect(await ok("pathway", "list", "L")).toEqual([]);
    // A bad route names its place in the list, and nothing is drawn.
    writeFileSync(file, JSON.stringify([{ sheet: "B01", kind: "homeRun", points: "1,1 2,2" }, { sheet: "B01", points: "1,1 2,2" }]));
    const bad = await run("pathway", "add", "L", "--from", file);
    expect(bad.ok ? "" : bad.error).toContain(`Route 2 of ${file}: Give --kind`);
    expect(await ok("pathway", "list", "L")).toEqual([]);
  });
});

describe("an intercom station rides the job's camera cable (item 4, job 02 bug 3)", { timeout: 240_000 }, () => {
  const cables = async (job: string): Promise<Record<string, string>> =>
    Object.fromEntries(((await ok("device", "list", job)) as { device: string; cable: string }[]).map((one) => [one.device, one.cable]));

  it("moves a station off stock CAT 6 when the cameras ride a CAT 5e he chose, and back when they split", async () => {
    await ok("job", "new", "I", "--name", "I");
    await ok("sheet", "plan", "I", "B01", "--file", PLAN, "--page", "1");
    await ok("device", "add", "I", "--block", "C", "--sheet", "B01", "--at", "10,10", "--location", "Hall");
    await ok("device", "add", "I", "--block", "C", "--sheet", "B01", "--at", "12,10", "--location", "Hall");
    await ok("device", "add", "I", "--block", "IC", "--sheet", "B01", "--at", "14,10", "--location", "Front door");
    await ok("device", "add", "I", "--block", "IC", "--sheet", "B01", "--at", "16,10", "--location", "Side door");
    // A Typical or a hand that says CAT 6A keeps its own.
    await ok("device", "set", "I", "IC-1-02", "--cable", "A4,L2,L3,L4,E1,E2");
    await ok("cable", "add", "I", "--code", "A5", "--description", "24AWG – 4P (CAT 5e)", "--application", "IP cameras and intercoms");
    expect((await cables("I"))["IC-1-01"]).toMatch(/^A1,/);

    await ok("device", "set", "I", "C-1-01", "C-1-02", "--cable", "A5");
    let now = await cables("I");
    expect(now["IC-1-01"]).toBe("A5,L2,L3,L4,E1,E2");
    expect(now["IC-1-02"]).toBe("A4,L2,L3,L4,E1,E2");
    // The station's data run keeps its own tag and goes to the switch, as its CAT 6 did.
    const row = (await cable("I")).find((one) => one.From === "IC-1-01" && one.Cable === "A5");
    expect(row?.["Cable Tag"]).toBe("IC-01-01");
    // A station placed now takes the job's cable.
    await ok("device", "add", "I", "--block", "IC", "--sheet", "B01", "--at", "18,10", "--location", "Back door");
    expect((await cables("I"))["IC-1-03"]).toMatch(/^A5,/);

    // Cameras on two cables: the stations that followed go back to CAT 6.
    await ok("device", "set", "I", "C-1-01", "--cable", "A1");
    now = await cables("I");
    expect(now["IC-1-01"]).toBe("A1,L2,L3,L4,E1,E2");
    expect(now["IC-1-03"]).toMatch(/^A1,/);
    expect(now["IC-1-02"]).toBe("A4,L2,L3,L4,E1,E2");
    // One undo step takes the camera and its stations back together.
    await ok("undo", "I");
    expect((await cables("I"))["IC-1-01"]).toBe("A5,L2,L3,L4,E1,E2");
  });

  it("leaves stations alone when no camera cable was chosen by hand", async () => {
    await ok("job", "new", "K", "--name", "K");
    await ok("sheet", "plan", "K", "B01", "--file", PLAN, "--page", "1");
    await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "10,10", "--location", "Hall");
    await ok("device", "add", "K", "--block", "IC", "--sheet", "B01", "--at", "14,10", "--location", "Front door");
    expect((await cables("K"))["IC-1-01"]).toMatch(/^A1,/);
  });
});

describe("closet spot (item 5, job 02 bug 4)", { timeout: 240_000 }, () => {
  it("refuses a spot off the Sheet and changes nothing", async () => {
    await ok("job", "new", "S", "--name", "S");
    await ok("closet", "add", "S", "--floor", "1", "--name", "MDF");
    const reply = await run("closet", "spot", "S", "MDF", "--sheet", "B01", "--at", "37.16,16.59");
    expect(reply.ok).toBe(false);
    expect((reply as { error?: string }).error).toMatch(/^--at 37\.16,16\.59 is off B01\. Its plan runs from 0 to [\d.]+ across and 0 to [\d.]+ down\. Nothing changed\.$/);
    expect((await run("closet", "spot", "S", "MDF", "--sheet", "B01", "--at", "-1,5")).ok).toBe(false);
    expect((await ok("closet", "spot", "S", "MDF", "--sheet", "B01", "--at", "20,12")).label).toBe("Show closet on plan");
  });

  it("names a move onto a Device's symbol as a move, and says why the words stand on a leader", async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("sheet", "plan", "M", "B01", "--file", PLAN, "--page", "1");
    await ok("closet", "add", "M", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "M", "--block", "C", "--sheet", "B01", "--at", "10,10", "--location", "Hall");
    await ok("closet", "spot", "M", "MDF", "--sheet", "B01", "--at", "20,12");
    const moved = await ok("closet", "spot", "M", "MDF", "--sheet", "B01", "--at", "10,10");
    expect(moved.label).toBe("Move MDF on B01");
    expect(moved.notes).toEqual(["A Device's symbol sits under MDF's spot, so its words stand beside it on a leader. Cables measure to the spot. Give --label x,y to put the words somewhere else."]);
    // Moved off the symbol, the words come back to the spot, and the step is still a move.
    const back = await ok("closet", "spot", "M", "MDF", "--sheet", "B01", "--at", "20,12");
    expect(back.label).toBe("Move MDF on B01");
    expect(back.notes).toBeUndefined();
  });
});
