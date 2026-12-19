// KAL-612 fixes 122: blind test set 7 round 3, which camera kind and Typical the coverage hints offer indoors.
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { multiSensorFor } from "../src/agent/camera-rooms-row.ts";
import { indoorDome, indoorFisheye, indoorScorer } from "../src/document/camera-indoor-pick.ts";
import { parsePlot } from "../src/document/model.ts";
import { lensForProduct } from "../src/document/typical-gen/camera-lens.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

type Ok = (...argv: string[]) => Promise<any>;

async function inJob(run: (ok: Ok, doc: () => ReturnType<typeof parsePlot>) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-f122-"));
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
async function hang(ok: Ok, name: string, code: string, at: string, location?: string) {
  await ok("block", "add", "N", "--name", name, "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", code);
  await ok("device", "add", "N", "--block", name, "--sheet", "B01", "--at", at, ...(location ? ["--location", location] : []));
}

const AV = (model: string) => `Avigilon ${model}`;

describe("an indoor place gets the job's indoor camera (job 03, gaps 1 and 2)", () => {
  it("offers the dome the job hangs on a ceiling, not the outdoor IR dome it hangs first", async () => {
    await inJob(async (ok, doc) => {
      await hang(ok, "CM2", "N61", "3,4");
      await hang(ok, "CM1", "N60", "6,4");
      expect(indoorDome(doc(), [AV("6.0C-H6A-DO1-IR"), AV("4.0C-H6A-D1")])).toBe(AV("4.0C-H6A-D1"));
    });
  });

  it("offers an indoor dome the job holds as a Typical, and nothing when it has none, so the old pick stands", async () => {
    await inJob(async (ok, doc) => {
      await hang(ok, "CM2", "N61", "3,4");
      expect(indoorDome(doc(), [AV("6.0C-H6A-DO1-IR")])).toBeNull();
      await ok("typical", "new", "N", "--from-library", "N60");
      expect(indoorDome(doc(), [AV("6.0C-H6A-DO1-IR")])).toBe(AV("4.0C-H6A-D1"));
    });
  });

  it("names the 3-sensor the library hangs on a ceiling at a T, not the 15 MP the job hangs outside", async () => {
    await inJob(async (ok, doc) => {
      await hang(ok, "CM6", "R43", "3,4");
      await hang(ok, "CM3", "R40", "6,4");
      const score = indoorScorer(doc());
      expect(score(AV("15.0C-H5A-3MH"))).toBeGreaterThan(score(AV("9.0C-H5A-3MH")));
      expect(multiSensorFor(doc() as never, 3)).toBe(AV("9.0C-H5A-3MH"));
      expect(multiSensorFor(doc() as never, 4)).toBe(AV("12C-H5A-4MH"));
    });
  });
});

describe("the corridor's dual head hangs inside (job 04)", () => {
  it("offers the job's ceiling dual head, not the 10 MP one it hangs on an exterior wall", async () => {
    await inJob(async (ok, doc) => {
      await hang(ok, "CM4", "R41", "3,4");
      await hang(ok, "CM3", "R40", "6,4", "Corridor D208");
      expect(multiSensorFor(doc() as never, 2)).toBe(AV("6.0C-H5DH-DO1-IR"));
    });
  });

  it("has the 10 MP dual head on a ceiling in the library (R48), with a cone per head", async () => {
    const r48 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-camera-avc-r48");
    expect(r48?.parts.map((p) => p.partNumber)).toContain("10.0C-H5DH-DO1-IR");
    expect(r48?.subtitle).toMatch(/Surface Ceiling/);
    expect(lensForProduct(AV("10.0C-H5DH-DO1-IR"))).toMatchObject({ layout: "heads", sensors: 2 });
  });
});

describe("a fisheye at stairs and ways in (job 04)", () => {
  it("offers the fisheye the job holds for a ceiling, and none on a job with no fisheye", async () => {
    await inJob(async (ok, doc) => {
      await hang(ok, "CM1", "N60", "3,4");
      expect(indoorFisheye(doc())).toBeNull();
      await ok("typical", "new", "N", "--from-library", "P30");
      expect(indoorFisheye(doc())).toBe(AV("8.0C-H5A-FE-DO1"));
    });
  });
});

describe("Axis M3085-V wide view dome (job 01, servery counters)", () => {
  it("has a library ceiling Typical with the maker's lens figures", async () => {
    const n55 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-camera-ax-n55");
    expect(n55?.parts.map((p) => p.partNumber)).toContain("M3085-V");
    expect(lensForProduct("Axis M3085-V")).toMatchObject({ hfovDeg: 102, hPixels: 1920, layout: "single" });
    await inJob(async (ok) => {
      expect(String((await ok("block", "find", "N", "M3085-V")).hint)).toContain("--typical N55");
    });
  });
});

/**
 * A 36 x 24 in plan at 1/8" = 1'-0": a 200 ft corridor with a stem corridor off it at a T (as fixes 118's test draws it),
 * and a STAIR word away from both.
 */
async function schoolPlan(file: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([36 * 72, 24 * 72]);
  page.drawText(`FIRST FLOOR PLAN   SCALE: 1/8" = 1'-0"`, { x: 216, y: 1600, size: 28, font });
  const wall = (x0: number, y0: number, x1: number, y1: number) => page.drawLine({ start: { x: x0, y: y0 }, end: { x: x1, y: y1 }, thickness: 2 });
  wall(300, 872, 2100, 872);
  wall(300, 800, 1500, 800);
  wall(1572, 800, 2100, 800);
  wall(1500, 800, 1500, 300);
  wall(1572, 800, 1572, 300);
  page.drawText("CORRIDOR", { x: 700, y: 840, size: 12, font });
  page.drawText("CORRIDOR", { x: 1508, y: 500, size: 10, font });
  page.drawText("STAIR", { x: 400, y: 300, size: 12, font });
  writeFileSync(file, await pdf.save());
  return file;
}

describe("camera coverage on a school plan names indoor cameras (jobs 03 and 04)", () => {
  it("offers the ceiling dome, the ceiling 3-sensor at the T and the job's fisheye beside the dome at the stair", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-f122-plan-"));
    try {
      const ok: Ok = async (...argv) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
        return reply.result;
      };
      await ok("job", "new", "N", "--name", "N");
      await ok("sheet", "plan", "N", "B01", "--file", await schoolPlan(path.join(root, "plan.pdf")));
      await ok("sheet", "scale", "N", "B01", "--printed", `1/8" = 1'-0"`);
      const plan = (await ok("sheet", "list", "N")).find((one: any) => one.sheet === "B01").plan;
      const at = (x: number, y: number) => `${(plan.box.x + x * plan.pointIn).toFixed(3)},${(plan.box.y + (24 * 72 - y) * plan.pointIn).toFixed(3)}`;
      // The outdoor dome and the outdoor 15 MP 3-sensor go on first, far from the corridors and the stair.
      await hang(ok, "CM2", "N61", at(2400, 1500), "Exterior wall, north side");
      await hang(ok, "CM6", "R43", at(2300, 1500), "Exterior wall, north side");
      await hang(ok, "CM1", "N60", at(2400, 1300), "Office 120");
      await ok("typical", "new", "N", "--from-library", "P30");
      const reply = await ok("camera", "coverage", "N", "B01");
      const stair = reply.mustSee.places.find((one: any) => one.kind === "stair");
      expect(stair).toMatchObject({ camera: AV("4.0C-H6A-D1"), or: { camera: AV("8.0C-H5A-FE-DO1") } });
      expect(reply.mustSee.hint).toMatch(/A fisheye \(Avigilon 8\.0C-H5A-FE-DO1\) on the ceiling sees a whole stair landing or vestibule/);
      const corridors = reply.rooms.places.filter((one: any) => one.kind === "corridor");
      expect(corridors.length).toBeGreaterThan(0);
      for (const one of corridors) expect(one.camera).toBe(AV("4.0C-H6A-D1"));
      expect(reply.rooms.crossings[0]).toMatchObject({ ways: 3, camera: AV("9.0C-H5A-3MH") });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 120_000);
});
