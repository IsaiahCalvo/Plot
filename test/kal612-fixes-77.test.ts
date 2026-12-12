import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { gapMount, gapSpots, overlapOf, OVERLAP_TIMES } from "../src/document/camera-gaps.ts";
import { readerMountHint } from "../src/document/door-hardware-words.ts";
import { parsePlot } from "../src/document/model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { cameraOptics, POLE_CAMERA_IN } from "../src/document/view-cone-resolve.ts";
import { makerSize } from "../src/document/wall-fields/enclosure-fit.ts";

/**
 * KAL-612 fixes 77: blind test 5 round 3 (round-3-summary.md). Job 01, Red Bank Marine Park: pole cameras at the pole's
 * height (item 1), makers' sizes in gear list (item 2), a spot for each gap and the overlap at Detect (item 3), which
 * building holds the enclosure's UPS (item 4). Job 04, Avon ES: one line that sets every reader's mount (item 5).
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-77-"));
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
const camera = async (job: string, tag: string) => {
  const table = await ok("schedule", "show", job, "camera");
  return table.groups.flatMap((g: any) => g.rows).find((row: any) => row.devices.includes(tag)).cells as Record<string, string>;
};
const cable = async (job: string, tag: string) => {
  const table = await ok("schedule", "show", job, "cable");
  return table.groups.flatMap((g: any) => g.rows).find((row: any) => row.cells.From === tag).cells as Record<string, string>;
};

const PARK = "Park Poles";
describe("a camera on a pole takes the pole's height (item 1)", () => {
  beforeAll(async () => {
    await ok("job", "new", PARK, "--name", PARK, "--systems", "Video Surveillance");
    await ok("sheet", "plan", PARK, "B01", "--file", AERIAL);
    await ok("sheet", "scale", PARK, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
    await ok("closet", "add", PARK, "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", PARK, "MDF", "--sheet", "B01", "--at", "20,14");
    await ok("device", "add", PARK, "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "25,12", "--typical", "library:R17", "--closet", "MDF");
    await ok("device", "add", PARK, "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "12,6", "--typical", "library:R17", "--closet", "MDF");
    await ok("pathway", "add", PARK, "--sheet", "B01", "--kind", "homeRun", "--points", "25,12 25,14 20,14", "--to", "MDF", "--devices", "C-1-01");
  }, 180_000);

  it("prints 20 ft for a pole Typical that names no height of its own, not the 8 ft wall height", async () => {
    expect(POLE_CAMERA_IN).toBe(240);
    expect((await camera(PARK, "C-1-01"))["Mount Height"]).toBe("20 ft");
    const doc = docOf(PARK);
    const optics = cameraOptics(doc as never, doc.devices.find((d) => d.name === "C-1-01")!);
    expect(optics.kind === "lens" && Math.round(optics.heightM! / 0.0254)).toBe(240);
    // The cable climbs the 20 ft pole, 2 ft down and up at each end of the trench, and a 10 ft loop: 34 ft.
    expect((await cable(PARK, "C-1-01")).Pathway).toMatch(/plus 34 ft at the pole/);
  }, 120_000);

  it("takes a typed Mount Height on the camera pole Device beside it, and the coverage mix uses it", async () => {
    await ok("block", "add", PARK, "--name", "Camera pole", "--figure", "cameraPole", "--category", "Camera poles", "--prefix", "POLE");
    await ok("device", "add", PARK, "--block", "Camera pole", "--sheet", "B01", "--at", "25.1,12");
    expect((await camera(PARK, "C-1-01"))["Mount Height"]).toBe("20 ft");
    await ok("device", "set", PARK, "POLE-1-01", "--mountHeight", "18 ft");
    expect((await camera(PARK, "C-1-01"))["Mount Height"]).toBe("18 ft");
    // The camera far from the pole keeps its Typical's 20 ft.
    expect((await camera(PARK, "C-1-02"))["Mount Height"]).toBe("20 ft");
    expect((await cable(PARK, "C-1-01")).Pathway).toMatch(/plus 32 ft at the pole/);
    // A typed height on the camera still wins.
    await ok("device", "set", PARK, "C-1-01", "--mountHeight", "25 ft");
    expect((await camera(PARK, "C-1-01"))["Mount Height"]).toBe("25 ft");
  }, 120_000);

  it("gives a wall dome hung on a camera pole Device the pole's height and its climb", async () => {
    await ok("device", "add", PARK, "--block", "CD63", "--sheet", "B01", "--at", "25.1,12.1", "--closet", "MDF");
    await ok("pathway", "add", PARK, "--sheet", "B01", "--kind", "homeRun", "--points", "25.1,12.1 25,14 20,14", "--to", "MDF", "--devices", "C-1-03");
    // The pole still says 18 ft (the test above typed it).
    expect((await camera(PARK, "C-1-03"))["Mount Height"]).toBe("18 ft");
    expect((await cable(PARK, "C-1-03")).Pathway).toMatch(/plus 32 ft at the pole/);
  }, 120_000);

  it("keeps a height that is the Typical's own rule: the LPR camera's 9 ft", async () => {
    await ok("device", "add", PARK, "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "14,8", "--typical", "library:Q3", "--closet", "MDF");
    expect((await camera(PARK, "C-1-04"))["Mount Height"]).toBe("9 ft");
  }, 120_000);
});

const ENC = "Park Box";
describe("an outdoor enclosure: sizes in gear list (item 2) and where its UPS stands (item 4)", () => {
  beforeAll(async () => {
    await ok("job", "new", ENC, "--name", ENC, "--systems", "Video Surveillance");
    await ok("sheet", "plan", ENC, "B01", "--file", AERIAL);
    await ok("sheet", "scale", ENC, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
    await ok("closet", "add", ENC, "--floor", "1", "--name", "Camera Enclosure", "--kind", "outdoor", "--room", "At the cabinet");
    await ok("closet", "spot", ENC, "Camera Enclosure", "--sheet", "B01", "--at", "20,12");
    await ok("device", "add", ENC, "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "17,8", "--at", "22,6", "--at", "18,14", "--at", "12,6", "--at", "26,10", "--at", "13,15");
  }, 180_000);

  it("prints the makers' sizes for the WP5 and its boards, not 0 x 0 x 0", async () => {
    expect(makerSize("ALT-WP5")).toEqual({ h: 19.31, w: 17.32, d: 9.58 });
    expect(makerSize("ALT-POE360")).toEqual({ h: 7.75, w: 4.5, d: 1.375 });
    expect(makerSize("typed part")).toBeNull();
    const boxes = (await ok("gear", "list", ENC, "Camera Enclosure")).closets[0].boxes as { kind: string; model: string; size: string }[];
    const size = (model: string) => boxes.find((box) => box.model === model)!.size;
    expect(size("ALT-WP5")).toBe('19.3"x17.3"x9.6" (HxWxD)');
    expect(size("ALT-NETWAY5BTQ")).toBe('5.6"x4"x0.8" (HxWxD)');
    expect(size("ALT-POE360")).toBe('7.8"x4.5"x1.4" (HxWxD)');
  }, 120_000);

  it("asks which building holds the UPS, names the nearest indoor place, and goes once you say", async () => {
    const first = (await ok("job", "check", ENC)).checks.enclosureUps;
    expect(first.ok).toBe(true);
    expect(first.hints[0]).toMatch(/^UPS-Camera Enclosure stands indoors, but nothing says which building holds it/);
    expect(first.hints[0]).toContain("Nothing indoors is marked near it on the plan.");
    expect(first.hints[0]).toContain(`plot gear set "${ENC}" "Camera Enclosure" "UPS-Camera Enclosure" --description`);
    await ok("sheet", "area", "add", ENC, "B01", "--rect", "21,12,2,2", "--floor", "1", "--name", "Bathroom building");
    const named = (await ok("job", "check", ENC)).checks.enclosureUps.hints[0] as string;
    expect(named).toMatch(/The nearest indoor place on the plan is Bathroom building, about \d+ ft away\./);
    // Normal case in the app's own sentence (docs/ui/writing-rules.md, the owner's rules of 2026-10-02; owner OK 2026-12-02).
    expect(named).toContain('--description "1500 VA UPS, in Bathroom building, feeds the enclosure"');
    await ok("gear", "set", ENC, "Camera Enclosure", "UPS-Camera Enclosure", "--description", "1500 VA UPS, in Bathroom building, feeds the Enclosure");
    expect((await ok("job", "check", ENC)).checks.enclosureUps).toBeUndefined();
  }, 240_000);
});

describe("a spot for each gap, and the overlap an open area wants (item 3)", () => {
  const dome = { product: "Verkada CD63-E", heightFt: 12, reachFt: 100, sqFtEach: 5000, sweepDeg: 90, onJob: false };
  const square = (x: number, y: number) => Array.from({ length: 100 }, (_, i) => ({ xIn: x + (i % 10) * 0.05, yIn: y + Math.floor(i / 10) * 0.05 }));
  it("puts the dome on the nearest wall in reach, else a named area's edge, else a new pole", () => {
    const c = { xIn: 10, yIn: 10 };
    expect(gapMount(c, 2, [[{ xIn: 11, yIn: 9 }, { xIn: 11, yIn: 12 }]], [])).toEqual({ at: { xIn: 11, yIn: 10 }, mount: { kind: "wall" } });
    const lot = { name: "Parking lot", ring: [{ xIn: 8, yIn: 8 }, { xIn: 9, yIn: 8 }, { xIn: 9, yIn: 9 }, { xIn: 8, yIn: 9 }] };
    expect(gapMount(c, 2, [], [lot])).toEqual({ at: { xIn: 9, yIn: 9 }, mount: { kind: "area", name: "Parking lot" } });
    expect(gapMount(c, 1, [], [lot]).mount).toEqual({ kind: "pole" });
  });

  it("groups the gaps and names a spot for each big one, skipping specks", () => {
    // 1 in of plan is 10 ft (perFt 0.1); each sample stands for 25 sq ft. Two gaps far apart, and one lone speck.
    const left = [...square(2, 2), ...square(20, 20), { xIn: 40, yIn: 40 }];
    const spots = gapSpots(left, 25, 0.1, dome, [], []);
    expect(spots).toHaveLength(2);
    expect(spots.every((spot) => spot.mount.kind === "pole" && spot.seesSqFt === 2500)).toBe(true);
  });

  it("weighs the views against 2.4 times the area, as an open park layout does", () => {
    expect(OVERLAP_TIMES).toBe(2.4);
    const multi = { ...dome, product: "Verkada CH63-E", sqFtEach: 50_000, sweepDeg: 360 };
    // 2.4 x 274,000 = 657,600 sq ft of views; 300,000 leaves 357,600, 8 cameras of 50,000.
    expect(overlapOf(300_000, 274_000, multi)).toEqual({ timesOver: 1.1, more: 8 });
    expect(overlapOf(660_000, 274_000, multi)).toEqual({ timesOver: 2.4, more: 0 });
  });

  it("names the gap spots and the overlap in camera coverage at Detect", async () => {
    const area = await ok("camera", "coverage", ENC, "B01", "--area", "8,2 30,18");
    expect(area.level).toBe("Detect");
    expect(area.overlap.timesOver).toBeGreaterThan(0);
    expect(area.overlap.hint).toMatch(/^The cameras' views add up to about [\d.]+ times the area, and two cameras or more see \d+% of it\./);
    if (area.gapSpots) {
      expect(area.gapSpots[0].at).toMatch(/^\d+(\.\d+)?,\d+(\.\d+)?$/);
      expect(area.plan).toMatch(/aimed at the gaps( left)?, (the first )?on /);
    }
    const observe = await ok("camera", "coverage", ENC, "B01", "--area", "8,2 30,18", "--level", "observe");
    expect(observe.overlap).toBeUndefined();
  }, 180_000);
});

describe("one line sets every reader's mount (item 5)", () => {
  it("gives several readers one command with the job's own name", () => {
    const hint = readerMountHint(["CR-1-02", "CR-1-03", "CR-1-04", "CR-2-01"], "Avon ES")!;
    expect(hint).toContain('To set them all: plot device set "Avon ES" CR-1-02 CR-1-03 CR-1-04 CR-2-01 --wallType Mullion.');
    expect(hint).not.toContain("<job>");
    // More than six readers: the list is cut short, the command is not.
    const many = Array.from({ length: 8 }, (_, i) => `CR-1-0${i + 1}`);
    expect(readerMountHint(many, "Big School")).toContain(`plot device set "Big School" ${many.join(" ")} --wallType Mullion`);
  });
});
