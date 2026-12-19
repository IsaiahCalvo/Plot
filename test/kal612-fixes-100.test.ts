import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { backboneFeet, backboneFeetKnown } from "../src/document/set-schedules/route-estimate.ts";
import { fiberChainHint } from "../src/document/riser/fiber-chain-hint.ts";
import { uncoveredPlaces, VERY_NEAR_FT } from "../src/document/camera-must-see.ts";
import { cameraSpots } from "../src/document/camera-area.ts";
import { allSheets } from "../src/document/sheet.ts";
import type { PlanWord } from "../src/document/plan-places.ts";

/**
 * KAL-612 fixes 100 (blind test set 6, round 3): cameras and cable.
 * - A backbone between floors whose plans line up runs across the floor and up (job 01 bug 1), and the fiber chain links
 *   each closet to the nearest one already on it, by real lengths (EDC SE-201.00: two columns, each IDF to the one below).
 * - A camera whose view Plot knows covers a place when its view takes the place in, or when it hangs within 2 ft of it
 *   (job 03 bug 5; job 04's 15 ft rule stays for a camera with no known view).
 * - A camera moved to a library Typical takes that Typical's camera (job 04 gap 4: R28 kept Axis M3045-V).
 * - A pole on a roof or parking deck takes no hand-hole and no trench (job 01 bug 2; EDC SE-115 and its pole detail).
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

const doc = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f100-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** Three floors on one PDF page each; floor 2's plan is scaled 5% off the others, as two pages measured by hand are. */
async function floors(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("sheet", "add", job, "--section", "B", "--name", "Second Floor", "--floor", "2");
  await ok("sheet", "add", job, "--section", "B", "--name", "Third Floor", "--floor", "3");
  for (const [sheet, feet] of [["B01", "10'"], ["B02", "10.5'"], ["B03", "10'"]] as const) {
    await ok("sheet", "plan", job, sheet, "--file", PLAN, "--page", "1");
    await ok("sheet", "scale", job, sheet, "--from", "10,10", "--to", "11,10", "--length", feet);
  }
}

describe("a backbone between floors whose plans line up (job 01 bug 1)", { timeout: 240_000 }, () => {
  it("runs across the floor as well as up, though the two plans' scales differ by a few percent", async () => {
    await floors("A");
    await ok("closet", "add", "A", "--floor", "1", "--name", "MDF");
    await ok("closet", "add", "A", "--floor", "2", "--name", "IDF 2");
    await ok("closet", "spot", "A", "MDF", "--sheet", "B01", "--at", "4,4");
    await ok("closet", "spot", "A", "IDF 2", "--sheet", "B02", "--at", "14,4");
    const plot = doc("A");
    const [mdf, idf] = ["MDF", "IDF 2"].map((name) => closetsOf(plot as never).find((one) => one.name === name)!);
    // 10 in across at about 10 ft an inch, then 14 ft up: far more than the rise alone.
    const feet = backboneFeet(plot as never, idf!, mdf!)!;
    expect(feet).toBeGreaterThan(100);
    expect(feet).toBeLessThan(130);
    expect(backboneFeetKnown(plot as never, idf!, mdf!)).toBe(feet);
  });

  it("keeps the rise alone where the plans do not line up, and the chain counts that leg as unknown", async () => {
    await ok("job", "new", "U", "--name", "U");
    await ok("sheet", "add", "U", "--section", "B", "--name", "Second Floor", "--floor", "2");
    await ok("closet", "add", "U", "--floor", "1", "--name", "MDF");
    await ok("closet", "add", "U", "--floor", "2", "--name", "IDF 2");
    const plot = doc("U");
    const [mdf, idf] = ["MDF", "IDF 2"].map((name) => closetsOf(plot as never).find((one) => one.name === name)!);
    expect(backboneFeet(plot as never, idf!, mdf!)).toBe(14);
    expect(backboneFeetKnown(plot as never, idf!, mdf!)).toBeNull();
  });
});

describe("the fiber chain by real lengths (job 01 bug 1; EDC SE-201.00)", { timeout: 300_000 }, () => {
  it("links each column of closets to the one below, and crosses the floor once", async () => {
    await floors("F");
    await ok("closet", "add", "F", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "F", "MDF", "--sheet", "B01", "--at", "4,4");
    await ok("closet", "add", "F", "--floor", "1", "--name", "IDF 1E");
    await ok("closet", "spot", "F", "IDF 1E", "--sheet", "B01", "--at", "13,4");
    for (const floor of ["2", "3"]) {
      for (const [side, x] of [["W", "4"], ["E", "13"]] as const) {
        await ok("closet", "add", "F", "--floor", floor, "--name", `IDF ${floor}${side}`);
        await ok("closet", "spot", "F", `IDF ${floor}${side}`, "--sheet", `B0${floor}`, "--at", `${x},4`);
      }
    }
    for (const name of ["IDF 1E", "IDF 2W", "IDF 2E", "IDF 3W", "IDF 3E"]) await ok("riser", "backbone", "edit", "F", "--from", name, "--cables", "N1");
    const chain = fiberChainHint(doc("F") as never, "F job");
    const links = chain!.links.map((one) => `${one.from}>${one.to}`);
    // West column up from the MDF, east column up from IDF 1E: each IDF to the one under it, never a hop across a floor.
    expect(links).toEqual(expect.arrayContaining(["IDF 2W>MDF", "IDF 3W>IDF 2W", "IDF 1E>MDF", "IDF 2E>IDF 1E", "IDF 3E>IDF 2E"]));
    expect(links).toHaveLength(5);
    // A job name with a space is quoted, so the command pastes.
    expect(chain!.hint).toContain('plot riser backbone edit "F job" --from');
    expect((await ok("riser", "show", "F")).fiberChain.links).toHaveLength(5);
  });
});

/** A word on the plan centered at x,y, in Viewport inches. */
const word = (text: string, x: number, y: number): PlanWord => ({ text, x0: x - 0.4, y0: y - 0.05, x1: x + 0.4, y1: y + 0.05 });

describe("a camera covers a place it sees, or hangs on (job 03 bug 5)", { timeout: 240_000 }, () => {
  async function lobby(job: string, x: number, deg: number): Promise<ReturnType<typeof uncoveredPlaces>> {
    await ok("job", "new", job, "--name", job);
    await ok("sheet", "plan", job, "B01", "--file", PLAN, "--page", "1");
    // 1 in of plan is 20 ft.
    await ok("sheet", "scale", job, "B01", "--from", "10,10", "--to", "11,10", "--length", "20'");
    await ok("block", "add", job, "--name", "Axis P3245-LV", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N50");
    await ok("device", "add", job, "--block", "Axis P3245-LV", "--sheet", "B01", "--at", `${x},10`, "--location", "Elevator Lobby 1");
    await ok("device", "aim", job, "C-1-01", "--deg", String(deg));
    const plot = doc(job);
    const sheet = allSheets(plot).find((one) => one.id === "B1")!;
    const cameras = plot.devices.filter((device) => device.placement.kind === "placed");
    return uncoveredPlaces(sheet, cameras, cameraSpots(plot as never, sheet), [word("ELEV. LOBBY", 10, 10)]);
  }

  it("lists a lobby whose camera 3 ft off faces away, with the heading that turns it there", async () => {
    // 0.15 in at 1" = 20' is 3 ft, the camera east of the name and aimed east (90): the name is behind it.
    const away = await lobby("Aw", 10.15, 90);
    expect(away.map((one) => one.name)).toEqual(["ELEV. LOBBY"]);
    expect(away[0]!.turn).toEqual({ tag: "C-1-01", deg: 270, ft: 3 });
  });

  it("counts it once it faces the lobby, or when it hangs within 2 ft whichever way it faces", async () => {
    expect(await lobby("To", 10.15, 270)).toEqual([]);
    expect(VERY_NEAR_FT).toBe(2);
    expect(await lobby("On", 10.05, 90)).toEqual([]);
  });
});

describe("a camera moved to a library Typical takes its camera (job 04 gap 4)", { timeout: 240_000 }, () => {
  it("drops the old Model for R28's FA1105, unless a Model comes in the same command", async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("device", "add", "M", "--block", "C", "--sheet", "B01", "--at", "5,5", "--model", "Axis M3045-V");
    await ok("device", "add", "M", "--block", "C", "--sheet", "B01", "--at", "7,5", "--model", "Axis M3045-V");
    await ok("device", "add", "M", "--block", "C", "--sheet", "B01", "--at", "9,5", "--model", "Axis FA1105");
    const reply = await ok("device", "set", "M", "C-1-01", "--typical", "library:R28");
    expect(reply.models).toEqual(["C-1-01 takes its Typical's camera, Axis FA1105, in place of the Model Axis M3045-V. To keep Axis M3045-V, type it again with --model."]);
    await ok("device", "set", "M", "C-1-02", "--typical", "library:R28", "--model", "Axis M3045-V");
    const kept = await ok("device", "set", "M", "C-1-03", "--typical", "library:R28");
    expect(kept.models).toBeUndefined();
    const model = (tag: string): string | undefined => doc("M").devices.find((one) => one.name === tag)?.fields?.model;
    expect(model("C-1-01")).toBeUndefined();
    expect(model("C-1-02")).toBe("Axis M3045-V");
    expect(model("C-1-03")).toBe("Axis FA1105");
  });
});

describe("a pole on a roof or parking deck (job 01 bug 2)", { timeout: 240_000 }, () => {
  it("asks no hand-hole for roof poles, and still asks one for a pole on grade", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("sheet", "add", "P", "--section", "B", "--name", "Roof", "--floor", "R");
    await ok("block", "add", "P", "--name", "Camera pole", "--figure", "cameraPole", "--category", "Cameras", "--prefix", "POLE");
    await ok("device", "add", "P", "--block", "Camera pole", "--sheet", "B02", "--at", "5,5");
    const roof = await ok("pathway", "gc", "P");
    expect(roof.hint).toBeUndefined();
    expect(roof.note).toBe("Your poles stand on a roof or parking deck, so they take no hand-hole: their conduit runs on the slab.");
    await ok("device", "add", "P", "--block", "Camera pole", "--sheet", "B01", "--at", "5,5");
    const grade = await ok("pathway", "gc", "P");
    expect(grade.hint).toContain("Place one at each pole on grade");
    expect(grade.note).toBeUndefined();
  });
});
