import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { viewportCropToPaper } from "../src/agent/page-crop.ts";
import { namesAnotherRoom, roomCameras } from "../src/document/camera-room-rules.ts";
import { wallBetween, wallOffRing } from "../src/document/camera-room-words.ts";
import { onDemandCableTypes } from "../src/document/cable-types.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";
import { EDC_R29 } from "../src/document/typical-gen/presets/camera-library.ts";
import { coneClipBox } from "../src/document/view-cone-colors.ts";

/**
 * Blind test set 6 round 7 (KAL-612), fixes 110.
 * - A multi-sensor dropped on a covered parking deck hangs from the slab on a pipe (R29), not on its Block's pole
 *   Typical (job 01; MTA Battery Parking Garage detail C-1, p14).
 * - `camera room` and `camera coverage` count one set of cameras for a room; a camera past a traced wall, or whose
 *   Location names another room, is not the room's (jobs 02 and 03).
 * - Cones stop at a plan's crop edge that stands just inside the frame (job 03).
 * - The turnstile bank's control and power cables carry codes the BOM buys by the foot, and a power supply out of the
 *   closet's reach stands at the desk (job 04, SEC-T01 p73).
 * - `page render --viewport-crop` takes Viewport inches (job 02).
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} passed`);
  return reply.error;
}
type Group = { heading?: string; rows: { cells: Record<string, string> }[] };
async function groupsOf(job: string, kind: string): Promise<{ heading?: string; cells: Record<string, string>[] }[]> {
  const shown = (await ok("schedule", "show", job, kind)) as Group & { groups?: Group[] };
  return (shown.groups ?? [shown]).map((g) => ({ heading: g.heading, cells: g.rows.map((r) => r.cells) }));
}
const at = (...spots: string[]) => spots.flatMap((spot) => ["--at", spot]);

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f110-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

describe("a multi-sensor on a covered parking deck", { timeout: 300_000 }, () => {
  const JOB = "Deck";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", "Parking Garage");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Level 2", "--floor", "2");
    await ok("camera", "room", JOB, "B02", "--name", "Level 2 Parking", "--area", "2,2 20,2 20,12 2,12");
    await ok("camera", "room", JOB, "B01", "--name", "Ground Parking", "--area", "2,2 20,2 20,12 2,12");
  }, 300_000);

  it("draws R29 as i-PRO's pendant under a deck: the S8544L, its pipe mount and its bracket", () => {
    expect(EDC_R29.code).toBe("R29");
    const text = JSON.stringify(EDC_R29);
    for (const part of ["WV-S8544L", "WV-QCL101-W", "WV-QSR503F1-W", "Pendant Mounted - Under Deck", "Concrete Deck Above"]) expect(text).toContain(part);
  });

  it("hangs from the slab on R29 inside the deck's outline", async () => {
    const added = await ok("device", "add", JOB, "--block", "i-PRO WV-S8544L", "--sheet", "B02", "--at", "10,6");
    expect(JSON.stringify(added.changes)).toContain("Typical R29");
  });

  it("keeps its Block's Typical on a pole, at grade, outside the deck, or when he names one", async () => {
    const pole = await ok("device", "add", JOB, "--block", "i-PRO WV-S8544L", "--sheet", "B02", "--at", "11,6", "--location", "Pole 3", "--dry-run");
    expect(JSON.stringify(pole)).not.toContain("R29");
    const grade = await ok("device", "add", JOB, "--block", "i-PRO WV-S8544L", "--sheet", "B01", "--at", "10,6", "--dry-run");
    expect(JSON.stringify(grade)).not.toContain("R29");
    const outside = await ok("device", "add", JOB, "--block", "i-PRO WV-S8544L", "--sheet", "B02", "--at", "25,15", "--dry-run");
    expect(JSON.stringify(outside)).not.toContain("R29");
    const named = await ok("device", "add", JOB, "--block", "i-PRO WV-S8544L", "--sheet", "B02", "--at", "12,6", "--typical", "R3", "--dry-run");
    expect(JSON.stringify(named)).not.toContain("R29");
  });
});

describe("one count of a room's cameras", () => {
  const ring = [{ xIn: 0, yIn: 0 }, { xIn: 10, yIn: 0 }, { xIn: 10, yIn: 5 }, { xIn: 0, yIn: 5 }];
  const cam = (location: string, xIn: number, yIn: number) => ({ device: { fields: { location } } as never, p: { xIn, yIn } });

  it("reads a Location that names another room, and one that names this room or only where it hangs", () => {
    expect(namesAnotherRoom("Vestibule 04R24", "STUDIO 4D", "studio")).toBe(true);
    expect(namesAnotherRoom("Open Workspace 04Z41", "Corridor 4", "corridor")).toBe(true);
    expect(namesAnotherRoom("Studio 4D, NE corner", "STUDIO 4D", "studio")).toBe(false);
    expect(namesAnotherRoom("Corridor C2R28", "Corridor 2", "corridor")).toBe(false);
    expect(namesAnotherRoom("North wall", "STUDIO 4D", "studio")).toBe(false);
    expect(namesAnotherRoom("", "STUDIO 4D", "studio")).toBe(false);
    expect(namesAnotherRoom("Ramp", "Level 2 Parking", "parking deck")).toBe(false);
  });

  it("counts a camera inside, one named for the room, and one on its wall line, but not one past a wall or naming another room", () => {
    const inside = cam("", 5, 2);
    const named = cam("Studio 4D", 30, 30);
    const onLine = cam("", 10.5, 2);
    const vestibule = cam("Vestibule 04R24", 10.5, 3);
    const pastWall = cam("", 5, 5.6);
    const walls = [[{ xIn: -2, yIn: 5.3 }, { xIn: 12, yIn: 5.3 }]] as const;
    expect(roomCameras([inside, named, onLine, vestibule, pastWall], { name: "Studio 4D", ring }, "studio", 1, walls)).toEqual([inside, named, onLine]);
    // Where no walls are traced a camera on the edge band counts, as before.
    expect(roomCameras([pastWall], { name: "Studio 4D", ring }, "studio", 1, [])).toEqual([pastWall]);
  });

  it("tells a wall between two spots, and a wall between a spot and the room", () => {
    const wall = [[{ xIn: 0, yIn: 6 }, { xIn: 10, yIn: 6 }]] as const;
    expect(wallBetween({ xIn: 5, yIn: 5 }, { xIn: 5, yIn: 7 }, wall)).toBe(true);
    expect(wallBetween({ xIn: 5, yIn: 5 }, { xIn: 7, yIn: 5 }, wall)).toBe(false);
    expect(wallOffRing({ xIn: 5, yIn: 6.5 }, ring, wall, 1)).toBe(true);
    expect(wallOffRing({ xIn: 5, yIn: 5.5 }, ring, wall, 1)).toBe(false);
    expect(wallOffRing({ xIn: 5, yIn: 6.5 }, ring, [], 1)).toBe(false);
  });
});

describe("cones at a plan's crop", () => {
  const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
  it("stop at a crop edge just inside the frame, and keep to the frame past one farther in", () => {
    const sheet = allSheets(demo()).find((one) => one.id === "B1")!;
    const view = viewportBoxInches(sheet);
    const base = sheet.viewport.underlay!;
    const { width, height } = base.source;
    // The plan fills the frame; its crop keeps all but the top 0.4 in, then all but the top 3 in.
    const placed = { ...base, placement: { xIn: 0, yIn: 0, widthIn: view.w, heightIn: view.h }, display: { tone: "faded" as const, opacity: 1 } };
    const cropTop = (inches: number) => ({ ...sheet, viewport: { ...sheet.viewport, underlay: { ...placed, clip: { x0: 0, y0: (inches / view.h) * height, x1: width, y1: height } } } }) as typeof sheet;
    const near = coneClipBox(cropTop(0.4));
    expect(near.y).toBeCloseTo(0.4, 6);
    expect(near.h).toBeCloseTo(view.h - 0.4, 6);
    expect(coneClipBox(cropTop(3))).toEqual({ x: 0, y: 0, w: view.w, h: view.h });
  });
});

describe("a turnstile bank's cables on the Cable Schedule and the BOM", { timeout: 300_000 }, () => {
  const JOB = "Turnstiles";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 20'-0\"");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Security");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "24,10", "--location", "Security");
    await ok("block", "add", JOB, "--name", "Turnstile", "--figure", "cardReader", "--category", "Doors", "--prefix", "TS", "--typical", "T1");
    await ok("block", "add", JOB, "--name", "Desk", "--figure", "deskStation", "--category", "Access Control", "--prefix", "DS");
    await ok("device", "add", JOB, "--block", "Turnstile", "--sheet", "B01", ...at("4,4", "4.5,4", "5,4"), "--location", "Lobby");
    await ok("device", "add", JOB, "--block", "Desk", "--sheet", "B01", "--at", "5,6", "--location", "Lobby Desk");
  }, 300_000);

  it("seeds the control and power cables as cable codes a job asks for, not on a new job", () => {
    const seeds = onDemandCableTypes();
    expect(seeds.find((t) => t.code === "D5")).toMatchObject({ description: "22AWG – 16C" });
    expect(seeds.find((t) => t.code === "F2")).toMatchObject({ description: "12AWG – 3C" });
  });

  it("codes each control and power run, and stands a supply out of the closet's reach at the desk", async () => {
    const rows = (await groupsOf(JOB, "cable")).find((g) => g.heading === "Turnstile Bank")?.cells ?? [];
    const control = rows.filter((r) => /^TSC/.test(r["Cable Tag"]!));
    const power = rows.filter((r) => /^TSP/.test(r["Cable Tag"]!));
    expect(control.map((r) => r.Cable)).toEqual(["D5", "D5", "D5"]);
    expect(power.map((r) => r.Cable)).toEqual(["F2", "F2", "F2"]);
    // The closet is about 400 ft off and the desk about 40 ft: the supply stands at the desk, the maker's 75 ft kept.
    for (const row of power) {
      expect(row["Termination Location"]).toBe("Lobby Desk");
      expect(row.Pathway).toMatch(/^Estimate: to the desk at DS-1-/);
      expect(Number(/(\d+) ft/.exec(row.Length ?? "")?.[1])).toBeLessThanOrEqual(75);
    }
  });

  it("buys their footage under the BOM's Cables, not as TBD parts", async () => {
    const rows = (await groupsOf(JOB, "bom")).flatMap((g) => g.cells);
    const d5 = rows.find((r) => r.Item === "D5");
    const f2 = rows.find((r) => r.Item === "F2");
    expect(d5).toMatchObject({ Qty: "3", "Part Number": "22/16" });
    expect(f2).toMatchObject({ Qty: "3", "Part Number": "12/3" });
    expect(d5?.Where).toMatch(/^3 runs, \d+ ft; order \d+ ft/);
    expect(rows.some((r) => /Turnstile (Control|Power) Cable/.test(r.Description ?? "") && r.Item !== "D5" && r.Item !== "F2")).toBe(false);
  });
});

describe("the elevator controller's own row", { timeout: 300_000 }, () => {
  const JOB = "Lifts";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Roof", "--floor", "R");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("closet", "add", JOB, "--floor", "R", "--name", "IDF", "--room", "EMR");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at("3,4", "4,4"), "--typical", "G1");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
    await ok("panel", "set", JOB, "ACP-1-01", "--elevator-room", "IDF");
  }, 300_000);

  it("prints its room as the other rows do, the closet with its room", async () => {
    const elev = (await groupsOf(JOB, "cable")).find((g) => g.heading === "Elevator Controllers")?.cells ?? [];
    expect(elev).toEqual([expect.objectContaining({ Location: "IDF (EMR)", "Termination Location": "IDF (EMR)" })]);
  });
});

describe("page render's crop in Viewport inches", { timeout: 300_000 }, () => {
  const JOB = "Crops";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
  }, 300_000);

  it("works a Viewport box out on 11x17 and Arch D paper", () => {
    const sheet = { template: { paper: { widthIn: 36, heightIn: 24 } } } as never;
    const frame = viewportBoxInches(sheet);
    const half = viewportCropToPaper(sheet, { x: 0, y: 0, w: 24, h: 12 }, { widthIn: 17 });
    expect(half.x).toBeCloseTo(0.25 + frame.x * (11 / 24), 3);
    expect(half.y).toBeCloseTo(frame.y * (11 / 24), 3);
    expect(half.w).toBeCloseTo(11, 3);
    expect(viewportCropToPaper(sheet, { x: 0, y: 0, w: 24, h: 12 }, { widthIn: 36 }).w).toBeCloseTo(22, 3);
  });

  it("takes --viewport-crop, and says which flag a paper crop that runs off the page wants", async () => {
    const result = await ok("page", "render", JOB, "B01", "--viewport-crop", "14,10,6,6", "--png", path.join(root, "b01.png"), "--dpi", "40");
    expect(result.crop.w).toBeCloseTo(2.75, 3);
    expect(await fails("page", "render", JOB, "B01", "--crop", "14,10,6,6", "--png", path.join(root, "x.png"))).toMatch(/runs off the paper. The page is 17 x 11 in. --crop is paper inches; for Viewport inches, like a Device's spot, use --viewport-crop/);
    expect(await fails("page", "render", JOB, "B01", "--crop", "1,1,2,2", "--viewport-crop", "1,1,2,2")).toMatch(/not both/);
    expect(await fails("page", "render", JOB, "B01", "--viewport-crop", "30,20,10,10")).toMatch(/--viewport-crop 30,20,10,10 runs off the paper/);
  });
});

describe("a whole-job answer inside a watch, when nothing asks later what it read", () => {
  it("is worked out on the job itself, so each watch's copy shares it; the desk keeps its watched copy", async () => {
    const { askReadsLater, plainJob, watchDeviceReads } = await import("../src/document/set-schedules/device-reads.ts");
    const job = { devices: [], typicals: [] };
    try {
      askReadsLater(false);
      expect(watchDeviceReads(job, (watched) => plainJob(watched) === job).value).toBe(true);
      askReadsLater(true);
      expect(watchDeviceReads(job, (watched) => plainJob(watched) === watched && watched !== job).value).toBe(true);
    } finally {
      askReadsLater(true);
    }
  });
});
