import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { cameraOptics } from "../src/document/view-cone-resolve.ts";
import { lensZooms } from "../src/document/typical-gen/camera-lens.ts";
import { viewConeSection } from "../src/sheet/view-cone-panel.ts";
import { CAMERA_COLUMNS } from "../src/document/tables/camera.ts";
import { settingCommands } from "../src/shell/setting-commands.ts";

/**
 * UI audit 23, round 22's Left 3: a camera's "Zoom 109°" is the lens's view
 * angle, so the rail, the desk's Camera Schedule, the printed one and Search
 * all call it View angle.
 */

let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
});

describe("a camera's View angle", () => {
  it("labels the varifocal lens's angle View angle on the rail, not Zoom", () => {
    const camera = school.devices.find((d) => {
      const optics = cameraOptics(school, d);
      return optics.kind === "lens" && lensZooms(optics.lens);
    });
    expect(camera).toBeDefined();
    const html = viewConeSection(school, camera!);
    expect(html).toContain(">View angle<");
    expect(html).toContain('aria-label="View angle"');
    expect(html).not.toMatch(/>Zoom</);
  });

  it("says View angle in a refusal", () => {
    const camera = school.devices.find((d) => cameraOptics(school, d).kind === "lens")!;
    expect(() => applyAction({ document: school, action: { type: "setDeviceView", deviceId: camera.id, view: { zoomDeg: -4 } } })).toThrow("Type a view angle in degrees");
  });

  it("heads the desk's and the printed Camera Schedule's column View angle", () => {
    expect(CAMERA_COLUMNS.find((c) => c.key === "angle")?.header).toBe("View angle");
    const printed = readFileSync("src/document/set-schedules/camera.ts", "utf8");
    expect(printed).toContain('{ key: "angle", header: "View Angle"');
    expect(printed).not.toContain('"Set To"');
  });

  it("finds the View angle field from Search", () => {
    const found = settingCommands().find((c) => c.label === "Camera view angle");
    expect(found?.words).toMatch(/zoom/);
  });
});
