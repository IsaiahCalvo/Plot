// KAL-612 fixes 130: blind test set 8 camera gaps (job 01 Fox Lane HS, job 02 Washington Irving, job 04 DEP Waterfowl).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { inOutWord } from "../src/document/set-schedules/camera.ts";
import { viewAngleNote } from "../src/document/view-cone.ts";

type Ok = (...argv: string[]) => Promise<any>;

async function inJob(run: (ok: Ok) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-f130-"));
  try {
    const ok: Ok = async (...argv) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "N", "--name", "N");
    await run(ok);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

describe("Axis multi-head cameras (job 01 gap 1)", () => {
  it("has the P3737-PLE four-lens and the P4705-PLVE two-lens on a ceiling, each head with its own cone", async () => {
    await inJob(async (ok) => {
      expect((await ok("block", "find", "N", "P3737-PLE")).library.map((one: { code: string }) => one.code)).toContain("R50");
      expect((await ok("block", "find", "N", "P4705-PLVE")).library.map((one: { code: string }) => one.code)).toContain("R51");
      await ok("block", "add", "N", "--name", "Axis P3737-PLE", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "R50");
      await ok("block", "add", "N", "--name", "Axis P4705-PLVE", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "R51");
      await ok("device", "add", "N", "--block", "Axis P3737-PLE", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "N", "--block", "Axis P4705-PLVE", "--sheet", "B01", "--at", "9,5");
      const four = await ok("device", "view", "N", "C-1-01");
      expect(four.headsDeg).toHaveLength(4);
      expect(four.angleDeg).toBe(99);
      const two = await ok("device", "view", "N", "C-1-02");
      expect(two.headsDeg).toHaveLength(2);
      expect(two.angleDeg).toBe(107);
      expect(JSON.stringify(await ok("typical", "show", "N", "R50"))).toContain("Axis, Panoramic Camera, P3737-PLE");
    });
  }, 60_000);

  it("counts their heads for the coverage hints (lens figures per head)", () => {
    expect(lensForModel("P3737-PLE")).toMatchObject({ layout: "heads", sensors: 4, hfovDeg: [99, 37] });
    expect(lensForModel("Axis P4705-PLVE")).toMatchObject({ layout: "heads", sensors: 2, hfovDeg: [107, 39] });
  });
});

describe("Pelco Optera 270 cameras (job 04 gap 11)", () => {
  it("has the pendant on a corner with WMVE-SR and IMM-CM, and the in-ceiling camera with IMM-DF5", async () => {
    await inJob(async (ok) => {
      expect((await ok("block", "find", "N", "IMM12027-1EP")).library.map((one: { code: string }) => one.code)).toContain("R52");
      const pendant = JSON.stringify(await ok("typical", "show", "N", "library:R52"));
      for (const part of ["IMM12027-1EP", "WMVE-SR", "IMM-CM", "IMMBB0-EP"]) expect(pendant).toContain(part);
      expect(pendant).not.toContain("SBP-");
      const ceiling = JSON.stringify(await ok("typical", "show", "N", "library:R53"));
      expect(ceiling).toContain("IMM12027-1EI");
      expect(ceiling).toContain("IMM-DF5");
      expect(ceiling).not.toContain("TP3202");
    });
  }, 60_000);

  it("buys the camera and its mounts, not the back box that comes on the camera", async () => {
    await inJob(async (ok) => {
      await ok("block", "add", "N", "--name", "Pelco IMM12027-1EP", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "R52");
      await ok("device", "add", "N", "--block", "Pelco IMM12027-1EP", "--sheet", "B01", "--at", "5,5");
      const bom = JSON.stringify(await ok("schedule", "show", "N", "bom"));
      for (const part of ["IMM12027-1EP", "WMVE-SR", "IMM-CM"]) expect(bom).toContain(part);
      expect(bom).not.toContain("IMMBB0-EP");
    });
  }, 60_000);
});

describe("a 270 degree view draws 270 degrees, and a clamp is said (job 04 bug 5)", () => {
  it("draws a Pelco Optera 270 at 270 degrees", async () => {
    await inJob(async (ok) => {
      await ok("block", "add", "N", "--name", "Pelco IMM12027-1EP", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "R52");
      await ok("device", "add", "N", "--block", "Pelco IMM12027-1EP", "--sheet", "B01", "--at", "5,5");
      const view = await ok("device", "view", "N", "C-1-01", "--angle", "270");
      expect(view.angleDeg).toBe(270);
      expect(view.angleNote).toBeUndefined();
    });
  }, 60_000);

  it("says why when the drawn angle is not the typed one, in device view and in act", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "N", "--block", "C", "--sheet", "B01", "--at", "5,5");
      const view = await ok("device", "view", "N", "C-1-01", "--angle", "270");
      expect(view.angleDeg).toBeLessThan(270);
      expect(view.angleNote).toMatch(/^This lens sees .*, not the 270° you typed\.$/);
      const list = await ok("device", "list", "N", "--block", "C");
      const acted = await ok("act", "N", "--action", JSON.stringify({ type: "setDeviceView", deviceId: list[0].id, view: { zoomDeg: 200 } }));
      expect(acted.notes?.[0]).toMatch(/^C-1-01: .*not the 200° you typed/);
    });
  }, 60_000);

  it("words each kind of clamp plainly", () => {
    expect(viewAngleNote(lensForModel("Pelco IMM12027-1EI")!, { zoomDeg: 90 })).toBe("This camera sees a fixed 270°, so Plot draws 270°, not the 90° you typed.");
    expect(viewAngleNote(lensForModel("P3737-PLE")!, { zoomDeg: 270 })).toMatch(/37° to 99° a head, so Plot draws 99°.*--heads or --outward/);
    expect(viewAngleNote(lensForModel("P3737-PLE")!, { zoomDeg: 60 })).toBeNull();
    expect(viewAngleNote({ hfovDeg: 90, hPixels: 1920, layout: "single" }, { zoomDeg: 270 }, true)).toMatch(/^Plot has no lens figures for this camera, so it draws a 90° stand-in, not the 270° you typed\./);
  });
});

describe("outdoor 360 heads on a building face price as outdoor (job 02 bug B6)", () => {
  it("reads a building face or corner as outdoors, whatever room it names", () => {
    expect(inOutWord("Building Face, West (Cafeteria)", true)).toBe("Outdoor");
    expect(inOutWord("Building Corner, Northwest (Gym)", false)).toBe("Outdoor");
    expect(inOutWord("North wall (Gym)", true)).toBe("Outdoor");
    // Room words outside the brackets still say indoors.
    expect(inOutWord("Stair (Sub-Basement)", true)).toBe("Indoor");
    expect(inOutWord("Gym (north wall)", true)).toBe("Indoor");
  });

  it("prices an exterior wall multisensor on the ground floor at the outdoor row", async () => {
    await inJob(async (ok) => {
      await ok("block", "add", "N", "--name", "Avigilon 20C-H5A-4MH", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "R45");
      await ok("device", "add", "N", "--block", "Avigilon 20C-H5A-4MH", "--sheet", "B01", "--at", "5,5", "--location", "Building Corner, Northwest (Gym)");
      const labor = await ok("labor", "show", "N");
      const outdoor = labor.lines.find((line: { rate: string }) => line.rate === "ipro.outdoor");
      expect(outdoor?.devices).toContain("C-1-01");
    });
  }, 60_000);
});
