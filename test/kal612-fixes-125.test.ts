// KAL-612 fixes 125: blind test set 7 round 4, corridor cameras: kinds, counts and spots.
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { headsDown, jobDualHead } from "../src/agent/camera-rooms-row.ts";
import { indoorWideView } from "../src/document/camera-indoor-pick.ts";
import { CORRIDOR_STUB_FT, corridorCounts, type CorridorCount } from "../src/document/corridor-cameras.ts";
import { dualSpots, dualSwap } from "../src/document/corridor-dual-heads.ts";
import type { MeasuredCorridor } from "../src/document/corridor-walk.ts";
import { parsePlot } from "../src/document/model.ts";
import type { ConePoint } from "../src/document/view-cone-geometry.ts";

/**
 * Blind test set 7 round 4, group 125: the school bid hangs dual heads down its corridors where Plot's domes stand in
 * pairs (jobs 03 and 04), short side stretches beside another corridor take no count (jobs 01 and 03), crossing cameras
 * come aimed (job 03), the servery counters get the job's wide view camera (job 01), and a vestibule's dome is offered the
 * job's fisheye (jobs 03 and 04). kal612-fixes-125-cli.test.ts runs them end to end.
 */

/** 1/8" = 1'-0": paper inches for each foot. */
const PER_FT = 0.125;
const p = (xIn: number, yIn: number): ConePoint => ({ xIn, yIn });
const run = (path: ConePoint[], widthFt = 8): MeasuredCorridor => {
  const lengthFt = Math.round(path.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.xIn - path[i]!.xIn, q.yIn - path[i]!.yIn), 0) / PER_FT);
  return { at: path[Math.floor(path.length / 2)]!, run: { path, lengthFt, widthFt } };
};
/** A 200 ft corridor along y 10.5. */
const main = run([p(5, 10.5), p(17.5, 10.5), p(30, 10.5)]);

describe("a short side stretch beside another corridor takes no count (item 3)", () => {
  it("makes a stub of a 19 ft stretch 20 ft from another corridor, as job 03's HALLWAY by CORR.", () => {
    // Wall to wall: 8 ft corridors, so 20 ft clear between them puts the lines 28 ft apart.
    const side = run([p(22, 10.5 + 28 * PER_FT), p(22, 10.5 + 47 * PER_FT)]);
    expect(side.run.lengthFt).toBeLessThan(CORRIDOR_STUB_FT);
    expect(corridorCounts([main, side], [], [], PER_FT, PER_FT)[1]).toMatchObject({ stub: true, heads: 0 });
  });

  it("keeps a short corridor of its own, 50 ft from any other, as job 04's T107A one with its fisheye", () => {
    const own = run([p(22, 10.5 + 58 * PER_FT), p(22, 10.5 + 80 * PER_FT)]);
    const [, short] = corridorCounts([main, own], [], [], PER_FT, PER_FT);
    expect(short!.stub).toBeUndefined();
    expect(short!.size).toBeDefined();
  });
});

/** A corridor count with two domes hung in it and a crossing camera's heads at its end. */
const counted = (domes: number, crossingHeads: number): CorridorCount => {
  const cam = (name: string, x: number, heads: number, hung: boolean) => ({ device: { id: name, name } as never, heads, at: p(x, 10.5), ...(hung ? { hung } : {}), ...(heads === 1 ? { single: true } : {}) });
  const cameras = [...Array.from({ length: domes }, (_, k) => cam(`C-${k + 1}`, 10 + k * 8, 1, true)), ...(crossingHeads ? [cam("C-X", 30, crossingHeads, false)] : [])];
  const line = Array.from({ length: 201 }, (_, k) => p(5 + k * PER_FT, 10.5));
  return { at: p(17.5, 10.5), size: { sqFt: 1600, longFt: 200 }, heads: domes + crossingHeads, cameras, line };
};

describe("a dual head in place of a corridor's domes (items 1 and 2)", () => {
  it("hangs one dual head alone in the middle, aimed along the corridor", () => {
    const line = Array.from({ length: 129 }, (_, k) => p(7, 2 + k * PER_FT));
    const [spot] = dualSpots(line, [], 1);
    expect(spot!.at.yIn).toBeCloseTo(2 + 64 * PER_FT, 1);
    expect(spot!.aimDeg).toBe(0);
  });

  it("hangs it in the middle of the rest when a crossing camera stands at one end, as T107B's CM3 beside its CM7", () => {
    const line = Array.from({ length: 129 }, (_, k) => p(7, 2 + k * PER_FT));
    const [spot] = dualSpots(line, [line[128]!], 1);
    expect(spot!.at.yIn).toBeCloseTo(2 + 64 * PER_FT, 1);
  });

  it("swaps two domes for one dual head when the crossing camera's head makes up the count", () => {
    // 129 ft takes 3 heads: two domes and one crossing head now, a dual head and the crossing head after.
    const swap = dualSwap(counted(2, 1), 3, () => true);
    expect(swap).toMatchObject({ for: ["C-1", "C-2"], takes: 1 });
    expect(swap!.spots).toHaveLength(1);
  });

  it("offers nothing when it saves no camera, when the corridor takes one head, or when a dome watches a stair", () => {
    expect(dualSwap(counted(2, 0), 4, () => true)).toBeNull();
    expect(dualSwap(counted(2, 0), 1, () => true)).toBeNull();
    expect(dualSwap(counted(2, 1), 3, (cam) => cam.device.name !== "C-2")).toBeNull();
  });

  it("swaps three domes for two dual heads down a 200 ft corridor with nothing at its ends", () => {
    expect(dualSwap(counted(3, 0), 4, () => true)).toMatchObject({ takes: 2 });
  });
});

describe("a crossing camera's heads look down each way (item 4)", () => {
  it("gives a 3-head at a T one head down each of its ways", () => {
    expect(headsDown([270, 90, 180], 3)).toEqual([90, 180, 270]);
  });

  it("turns a fourth head into the widest gap, and keeps three of four ways spread round", () => {
    expect(headsDown([90, 180, 270], 4)).toEqual([0, 90, 180, 270]);
    expect(headsDown([0, 90, 180, 270], 3)).toHaveLength(3);
  });
});

type Ok = (...argv: string[]) => Promise<any>;

async function inJob(run: (ok: Ok, doc: () => ReturnType<typeof parsePlot>) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-f125-"));
  try {
    const ok: Ok = async (...argv) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "N", "--name", "N");
    await run(ok, () => parsePlot(readFileSync(path.join(root, "N", "N.plt"), "utf8")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** A Block on a library Typical, and one camera of it on B01. */
async function hang(ok: Ok, name: string, code: string, at: string) {
  await ok("block", "add", "N", "--name", name, "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", code);
  await ok("device", "add", "N", "--block", name, "--sheet", "B01", "--at", at);
}

describe("which job names a dual head first, and a wide view camera at the counters (items 1 and 5)", () => {
  it("names the dual head first only when the job holds an indoor one, not Plot's catalog pick", async () => {
    await inJob(async (ok, doc) => {
      await hang(ok, "CM1", "N60", "3,4");
      await hang(ok, "CM5", "R42", "6,4");
      expect(jobDualHead(doc() as never)).toBeNull();
      await ok("typical", "new", "N", "--from-library", "R40");
      expect(jobDualHead(doc() as never)).toBe("Avigilon 6.0C-H5DH-DO1-IR");
    });
  });

  it("offers the job's M3085-V beside its P3245-LV domes, and none on a job with no wide view camera", async () => {
    await inJob(async (ok, doc) => {
      await hang(ok, "Axis P3245-LV", "N50", "3,4");
      expect(indoorWideView(doc() as never, "Axis P3245-LV")).toBeNull();
      await ok("typical", "new", "N", "--from-library", "N55");
      expect(indoorWideView(doc() as never, "Axis P3245-LV")).toBe("Axis M3085-V");
    });
  });
});
