import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { defaultLevel, levelOf, planSpots } from "../src/document/camera-plan.ts";
import { parsePlot } from "../src/document/model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { enclosurePrims } from "../src/document/wall-fields/draw-enclosure.ts";
import { boardsFit, boardSize, nemaBoxFor } from "../src/document/wall-fields/enclosure-fit.ts";

/**
 * KAL-612 fixes 74: blind test 5 job 01, Red Bank Marine Park, round 2 (round-2-summary.md "Outdoor cameras"), items
 * 1 to 5: camera coverage by level with a mix and spots, --area by name, what fits a NEMA box, the ISP router on G02,
 * and closet list's switch maker as it prints. Each test names the item it closes.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-74-"));
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
beforeAll(() => void setNightlyForRun(true));
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => {
  const reply = await run(...argv);
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const boxes = async (job: string, closet: string) => (await ok("gear", "list", job, closet)).closets[0].boxes as { slot: string; tag: string; kind: string; model: string; description: string }[];
const failing = async (job: string): Promise<string[]> => (await ok("job", "check", job)).checks.issue?.failing ?? [];

describe("what fits a NEMA box (item 3)", () => {
  const POE360 = boardSize("ALT-POE360")!;
  const NETWAY = boardSize("ALT-NETWAY5BTQ")!;
  const WP3 = { h: 10.25, w: 8.25 };
  it("lays one supply and one NetWay board in a WP3, as Altronix's chart and EDC's field box hold, not two", () => {
    expect(boardsFit([POE360, NETWAY], WP3)).toBe(true);
    expect(boardsFit([POE360, NETWAY, NETWAY], WP3)).toBe(false);
    expect(boardsFit([POE360, NETWAY, NETWAY], { h: 16.75, w: 14.875 })).toBe(true);
  });

  it("picks the smallest box that holds the boards", () => {
    expect(nemaBoxFor(["ALT-POE360", "ALT-NETWAY5BTQ"]).partNumber).toBe("ALT-WP3");
    expect(nemaBoxFor(["ALT-POE360", "ALT-NETWAY5BTQ", "ALT-NETWAY5BTQ"]).partNumber).toBe("ALT-WP5");
    // A box with no size Plot knows is not counted.
    expect(nemaBoxFor(["NETWAYSP8WP"]).partNumber).toBe("ALT-WP3");
  });
});

describe("six pole multisensors on one outdoor enclosure (items 1, 2, 3, 4 and 5)", () => {
  const JOB = "Park";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance");
    await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
    await ok("sheet", "scale", JOB, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "Camera Enclosure", "--kind", "outdoor", "--room", "At the cabinet");
    await ok("closet", "spot", JOB, "Camera Enclosure", "--sheet", "B01", "--at", "20,12");
    await ok("device", "add", JOB, "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "17,8", "--at", "22,6", "--at", "18,14", "--at", "12,6", "--at", "26,10", "--at", "13,15");
  }, 180_000);

  it("puts two NetWay boards and a supply in a WP5, and the 1500 VA UPS indoors (item 3)", async () => {
    const all = await boxes(JOB, "Camera Enclosure");
    expect(all.filter((box) => box.kind === "outdoorEnclosure").map((box) => box.model)).toEqual(["ALT-WP5"]);
    expect(all.filter((box) => box.kind === "networkSwitch")).toHaveLength(2);
    // Normal case in the app's own sentence (docs/ui/writing-rules.md, the owner's rules of 2026-10-02; owner OK 2026-12-02).
    expect(all.find((box) => box.kind === "ups")?.description).toBe("1500 VA UPS, indoors, feeds the enclosure");
    expect((await failing(JOB)).filter((text) => /don't fit/.test(text))).toEqual([]);
  }, 120_000);

  it("fails job check when the box is swapped to a WP3, and names the WP5 (item 3)", async () => {
    const tag = (await boxes(JOB, "Camera Enclosure")).find((box) => box.kind === "outdoorEnclosure")!.tag;
    await ok("gear", "set", JOB, "Camera Enclosure", tag, "--model", "WP3");
    const full = (await failing(JOB)).filter((text) => /don't fit/.test(text));
    expect(full).toHaveLength(1);
    expect(full[0]).toMatch(/: 3 boards \(.+\) don't fit one Altronix WP3\. Use an Altronix WP5: plot gear set <job> "Camera Enclosure" ".+" --model WP5\.$/);
    await ok("undo", JOB);
    expect((await failing(JOB)).filter((text) => /don't fit/.test(text))).toEqual([]);
  }, 120_000);

  it("draws every keyed box: the ISP router in the box, the UPS beside it (item 4)", async () => {
    await ok("gear", "add", JOB, "Camera Enclosure", "ISP");
    const gear = wallFieldPlan(docOf(JOB) as never).gear.find((one) => one.closet.enclosure === "outdoor")!;
    const isp = gear.wall.find((g) => g.kind === "gateway")!;
    expect(isp).toBeDefined();
    const prims = enclosurePrims(gear, () => 1);
    const words = prims.flatMap((prim) => (prim.t === "text" ? [prim.s] : []));
    expect(words.some((s) => s.startsWith(`${isp.tag}: `))).toBe(true);
    const frame = prims.find((prim) => prim.t === "rect" && prim.tag === "enclosure");
    const ups = prims.find((prim) => prim.t === "rect" && prim.tag === "ups");
    if (frame?.t !== "rect" || ups?.t !== "rect") throw new Error("no frame or UPS");
    expect(ups.x).toBeGreaterThan(frame.x + frame.w);
    await ok("undo", JOB);
  }, 120_000);

  it("says closet list's switches as they print: Altronix boards, not aruba (item 5)", async () => {
    const list = (await ok("closet", "list", JOB)).closets as { name: string; switches: string }[];
    expect(list.find((one) => one.name === "Camera Enclosure")?.switches).toBe("Altronix");
  }, 120_000);

  it("measures an outdoor area at Detect, with each level's share, a dome from the library and the rest (item 1)", async () => {
    const area = await ok("camera", "coverage", JOB, "B01", "--area", "8,2 30,18");
    expect(area.level).toBe("Detect");
    expect(area.levelWhy).toMatch(/open outdoor area/);
    expect(area.levels.map((one: any) => one.level)).toEqual(["Detect", "Observe", "Recognize", "Identify"]);
    const share = area.levels.map((one: any) => one.coveredPercent);
    expect(share[0]).toBeGreaterThan(share[1]);
    expect(area.mix.map((one: any) => [one.camera, one.onJob])).toEqual([["Verkada CH63-E", true], ["Verkada CD63-E", false]]);
    expect(area.plan).toMatch(/^At Detect \(see that someone is there\)/);
  }, 120_000);

  it("suggests multisensor spots for what no camera sees, and domes for the gaps left (item 1)", async () => {
    const area = await ok("camera", "coverage", JOB, "B01", "--area", "8,2 30,18", "--level", "observe");
    expect(area.level).toBe("Observe");
    expect(area.levelWhy).toBe("Observe, as you picked");
    expect(area.spots.length).toBeGreaterThan(0);
    expect(area.spots[0]).toMatchObject({ camera: "Verkada CH63-E" });
    expect(area.spots[0].at).toMatch(/^\d+(\.\d+)?,\d+(\.\d+)?$/);
    expect(area.plan).toMatch(/A mix: \d+ Verkada CH63-Es? at the spots under "spots"/);
    expect((await run("camera", "coverage", JOB, "B01", "--level", "far")).error).toMatch(/--level is detect, observe, recognize or identify/);
  }, 120_000);

  it("takes a room or Sheet area by name for --area (item 2)", async () => {
    await ok("sheet", "area", "add", JOB, "B01", "--rect", "8,2,22,16", "--floor", "1", "--name", "Park and lots");
    const named = await ok("camera", "coverage", JOB, "B01", "--area", "park and lots");
    expect(named.areaName).toBe("Park and lots");
    const typed = await ok("camera", "coverage", JOB, "B01", "--area", "8,2 30,18");
    expect(named.area.sqFt).toBe(typed.area.sqFt);
    expect((await run("camera", "coverage", JOB, "B01", "--area", "Boat ramp")).error).toMatch(/B01 has no room or area named "Boat ramp"\. Its rooms and areas: Park and lots\./);
  }, 120_000);
});

describe("levels and spots (item 1)", () => {
  it("reads a level and picks Detect only for outdoor cameras", () => {
    expect(levelOf("Recognize")).toBe("recognize");
    expect(levelOf("far")).toBeNull();
    expect(defaultLevel(["Verkada CH63-E", "Verkada CD63-E"]).level).toBe("detect");
    expect(defaultLevel(["Verkada CH63-E", "Verkada CD43"]).level).toBe("observe");
    expect(defaultLevel([]).level).toBe("observe");
  });

  it("puts a multisensor where it sees the most, and stops when a dome would do", () => {
    const missed = Array.from({ length: 100 }, (_, i) => ({ xIn: (i % 10) * 0.1, yIn: Math.floor(i / 10) * 0.1 }));
    const disc = { product: "M", heightFt: 20, reachFt: 10, sqFtEach: 300, sweepDeg: 360, onJob: true };
    const one = planSpots(missed, 1, 1, disc, 50);
    expect(one.spots).toHaveLength(1);
    expect(one.restSqFt).toBeLessThan(50);
    expect(planSpots(missed, 1, 1, disc, 500).spots).toEqual([]);
  });
});
