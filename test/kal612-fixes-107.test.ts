import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { garageSheet, roomKind, roomSizeOf, roomTakes } from "../src/document/camera-room-rules.ts";

/** KAL-612 blind test set 6, fixes 107: camera counts for corridors, studios, rack rooms, lockers and parking decks. */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f107-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const run = async (...argv: string[]): Promise<Record<string, unknown>> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return (reply as unknown as { result: Record<string, unknown> }).result;
};

type Rooms = { places?: { place: string; kind: string; takes?: number; has: number; otherCameras?: number }[]; toOutline?: unknown[]; hint: string };

describe("room kinds", () => {
  it("reads the rooms the rules count, and leaves the rest", () => {
    expect(["CORRIDOR", "CORRIDOR WEST", "RESTROOM CORRIDOR", "Corridor 2", "HALLWAY"].map((name) => roomKind(name))).toEqual(Array(5).fill("corridor"));
    expect(["STUDIO A - KELLY & RYAN", "STUDIO 4M", "TV Studio"].map((name) => roomKind(name))).toEqual(Array(3).fill("studio"));
    expect(["3W.CER", "Data Center", "SERVER ROOM"].map((name) => roomKind(name))).toEqual(Array(3).fill("rack room"));
    expect(["LOCKERS", "LOCKERS C1N08", "Locker Room"].map((name) => roomKind(name))).toEqual(Array(3).fill("lockers"));
    // A bare STUDIO is often the first line of a longer name; an art room is a classroom; a closet is no rack room.
    for (const name of ["STUDIO", "Art Studio 2", "Dance Studio", "CER TECH", "MDF", "IDF 2", "Office 201", "Stair A", "Elevator Lobby"]) expect(roomKind(name)).toBeNull();
  });

  it("reads open deck only on a garage's Sheet", () => {
    expect(roomKind("Level 2 deck")).toBeNull();
    expect(roomKind("Level 2 deck", true)).toBe("parking deck");
    expect(garageSheet({ name: "Second Level - Garage Addition", titleBlock: {} as never })).toBe(true);
    expect(garageSheet({ name: "Burke Elementary Floor Plans", titleBlock: {} as never })).toBe(false);
    expect(garageSheet({ name: "Site Plan", titleBlock: {} as never }, "Battery Parking Garage Security Camera System")).toBe(true);
  });

  it("counts by the rules: corridor length, studio area, two cameras an aisle, 360s a deck", () => {
    const rect = (w: number, h: number) => [{ xIn: 0, yIn: 0 }, { xIn: w, yIn: 0 }, { xIn: w, yIn: h }, { xIn: 0, yIn: h }];
    // 1 in = 1 ft here.
    expect(roomSizeOf(rect(200, 8), 1)).toEqual({ sqFt: 1600, longFt: 200 });
    // An L of one width measures near its center line.
    const ell = [{ xIn: 0, yIn: 0 }, { xIn: 100, yIn: 0 }, { xIn: 100, yIn: 8 }, { xIn: 8, yIn: 8 }, { xIn: 8, yIn: 100 }, { xIn: 0, yIn: 100 }];
    expect(roomSizeOf(ell, 1).longFt).toBeGreaterThanOrEqual(185);
    expect(roomTakes("corridor", { sqFt: 1166, longFt: 199 })).toBe(4);
    // Schneider's 3W.CER, about 195 ft long: 58 cameras.
    expect(roomTakes("rack room", { sqFt: 9764, longFt: 194 })).toBe(56);
    expect(roomTakes("studio", { sqFt: 6700, longFt: 112 })).toBe(7);
    expect(roomTakes("studio", { sqFt: 2250, longFt: 52 })).toBe(2);
    expect(roomTakes("studio", { sqFt: 630, longFt: 27 })).toBe(1);
    expect(roomTakes("lockers", { sqFt: 900, longFt: 40 })).toBe(1);
    expect(roomTakes("parking deck", { sqFt: 60_000, longFt: 400 })).toBe(8);
    expect(roomTakes("parking deck", { sqFt: 72_000, longFt: 400 })).toBe(9);
  });
});

/** A plan under the Sheet, scaled so one Viewport inch is `feet` (a plan with no PDF has no scale Plot can measure). */
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const plan = async (job: string, feet: string) => {
  await run("sheet", "plan", job, "B01", "--file", PLAN, "--page", "1");
  await run("sheet", "scale", job, "B01", "--from", "10,10", "--to", "11,10", "--length", feet);
};
/** The rows from rooms you outlined (the demo plan's own words may add more). */
const outlined = (rooms: Rooms) => (rooms.places ?? []).filter((one) => (one as { from?: string }).from === "a room or area you named");

/** An Axis camera's Block, made as `block find` says. */
const axisBlock = (job: string, model: string, code: string) => run("block", "add", job, "--name", `Axis ${model}`, "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", code);

describe("camera coverage lists rooms short of cameras", () => {
  it("counts an outlined corridor and rack room, drops them once they hold enough, and leaves an office alone", async () => {
    await run("job", "new", "Rm", "--name", "Rm");
    await axisBlock("Rm", "P3245-LV", "N50");
    await plan("Rm", "20'");
    // 200 ft by 8 ft, and a rack room 70 ft long.
    await run("paging", "room", "Rm", "B01", "--name", "Corridor 2", "--area", "1,1 11,1.4");
    await run("paging", "room", "Rm", "B01", "--name", "Data Center", "--area", "1,3 4.5,5");
    await run("paging", "room", "Rm", "B01", "--name", "Office 201", "--area", "6,3 8,5");
    const rooms = (await run("camera", "coverage", "Rm", "B01"))["rooms"] as Rooms;
    expect(outlined(rooms).map((one) => [one.place, one.kind, one.takes, one.has])).toEqual([["Corridor 2", "corridor", 4, 0], ["Data Center", "rack room", 20, 0]]);
    expect(rooms.hint).toContain("takes 4 domes and has 0. A corridor takes one camera for each 50 ft of its length");
    expect(rooms.hint).toContain("plot device add --at");
    const area = (await run("camera", "coverage", "Rm", "B01", "--area", "Corridor 2"))["room"] as { kind: string; takes: number; has: number };
    expect([area.kind, area.takes, area.has]).toEqual(["corridor", 4, 0]);
    for (const x of ["2", "4.5", "7", "9.5"]) await run("device", "add", "Rm", "--block", "Axis P3245-LV", "--sheet", "B01", "--at", `${x},1.2`);
    const after = (await run("camera", "coverage", "Rm", "B01"))["rooms"] as Rooms;
    expect(outlined(after).map((one) => one.place)).toEqual(["Data Center"]);
  }, 60_000);

  it("on a garage's Sheet says to outline a deck, then counts its 360 cameras apart from its domes", async () => {
    await run("job", "new", "Gar", "--name", "Parking Garage Cameras");
    await plan("Gar", "40'");
    await run("device", "add", "Gar", "--block", "i-PRO WV-S4576L", "--sheet", "B01", "--at", "3,3");
    await run("device", "add", "Gar", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "5,3");
    const before = (await run("camera", "coverage", "Gar", "B01"))["rooms"] as Rooms;
    expect(outlined(before)).toEqual([]);
    expect(before.hint).toContain("This Sheet shows a parking garage");
    expect(before.hint).toContain("--name \"Level deck\"");
    // 300 ft by 200 ft: 60,000 sq ft takes 8.
    await run("paging", "room", "Gar", "B01", "--name", "Level 2 deck", "--area", "1,1 8.5,6");
    const rooms = (await run("camera", "coverage", "Gar", "B01"))["rooms"] as Rooms;
    expect(outlined(rooms).map((one) => [one.place, one.kind, one.takes, one.has, one.otherCameras])).toEqual([["Level 2 deck", "parking deck", 8, 1, 1]]);
    expect(rooms.hint).not.toContain("This Sheet shows a parking garage");
  }, 60_000);

  it("gives a site with only outdoor cameras and no garage no rooms row", async () => {
    await run("job", "new", "Park", "--name", "Marine Park Cameras");
    await plan("Park", "40'");
    await run("paging", "room", "Park", "B01", "--name", "Level 2 deck", "--area", "1,1 8.5,6");
    await run("device", "add", "Park", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "5,3");
    expect((await run("camera", "coverage", "Park", "B01"))["rooms"]).toBeUndefined();
  }, 60_000);
});
