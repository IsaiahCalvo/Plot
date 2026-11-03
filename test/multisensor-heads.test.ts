import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { lensForProduct } from "../src/document/typical-gen/camera-lens.ts";
import { headHeadingsDeg, parseDeviceView, patchDeviceView } from "../src/document/view-cone.ts";
import { viewCone } from "../src/document/view-cone-geometry.ts";
import { parsePlot } from "../src/document/index.ts";

/**
 * YMCA Camp Mason 6: the survey aims each of a CH53-E's four sensors on its own; Plot spread them evenly
 * round one heading. Each head now takes its own heading, kept as a turn from the camera's heading.
 */
const ch53 = lensForProduct("Verkada CH53-E")!;

/** The compass heading of a fan's middle arc point from the apex (0 up the page, 90 right). */
function aimOf(ring: readonly { xIn: number; yIn: number }[], apex: { xIn: number; yIn: number }): number {
  const mid = ring[Math.floor(ring.length / 2)]!;
  const deg = (Math.atan2(mid.xIn - apex.xIn, -(mid.yIn - apex.yIn)) * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360);
}

describe("a multisensor's heads, each on its own aim", () => {
  it("spreads the heads evenly until he aims them, then keeps each one's aim", () => {
    expect(headHeadingsDeg(ch53, { headingDeg: 30 })).toEqual([30, 120, 210, 300]);
    const view = patchDeviceView(undefined, { headsDeg: [10, 95, 180, 300] });
    expect(view).toEqual({ headingDeg: 10, headOffsetsDeg: [0, 85, 170, 290] });
    expect(headHeadingsDeg(ch53, view)).toEqual([10, 95, 180, 300]);
    // Turning the camera turns every head with it.
    expect(headHeadingsDeg(ch53, patchDeviceView(view, { headingDeg: 20 }))).toEqual([20, 105, 190, 310]);
    expect(headHeadingsDeg(ch53, patchDeviceView(view, { headsDeg: null }))).toEqual([10, 100, 190, 280]);
    expect(parseDeviceView(JSON.parse(JSON.stringify(view)))).toEqual(view);
  });

  it("draws one fan per head on its own heading", () => {
    const apex = { xIn: 5, yIn: 5 };
    const cone = viewCone({ lens: ch53, view: patchDeviceView(undefined, { headsDeg: [10, 95, 180, 300] }), heightM: 3, paperInPerWorldIn: 1 / 96, apex })!;
    // The middle arc point sits within a degree of the head's aim (the arc's points are a few degrees apart).
    cone.polygons.forEach((ring, k) => expect(Math.abs(aimOf(ring, apex) - [10, 95, 180, 300][k]!)).toBeLessThanOrEqual(1.5));
  });

  it("takes --heads on the command line, one per head, and prints them in the Camera Schedule", async () => {
    const { runCommand } = await import("../src/agent/commands.ts");
    const { cameraSchedule } = await import("../src/document/set-schedules/camera.ts");
    const root = mkdtempSync(path.join(tmpdir(), "heads-"));
    try {
      const run = async (...argv: string[]) => runCommand(root, argv);
      await run("job", "new", "H", "--name", "H");
      await run("device", "add", "H", "--block", "Verkada CH53-E", "--floor", "1");
      const wrong = await run("device", "view", "H", "C-1-01", "--heads", "10,95");
      expect(wrong.ok).toBe(false);
      expect(wrong.ok ? "" : wrong.error).toMatch(/4 headings/);
      const reply = await run("device", "view", "H", "C-1-01", "--heads", "10,95,180,300");
      expect(reply.ok && (reply.result as { headsDeg: number[] }).headsDeg).toEqual([10, 95, 180, 300]);
      const doc = parsePlot(readFileSync(path.join(root, "H", "H.plt"), "utf8"));
      const schedule = cameraSchedule(doc as never);
      const col = schedule.columns.findIndex((c) => c.key === "heading");
      expect(schedule.groups[0]!.rows[0]!.cells[col]).toBe("10°, 95°, 180°, 300°");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
