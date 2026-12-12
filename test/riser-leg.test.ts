import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { FLOOR_TO_FLOOR_FT } from "../src/document/set-schedules/route-estimate.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { sampleTwoStory } from "../scripts/demo/make-site-jobs.ts";
import { preparePlotForSave } from "../src/document/files.ts";

/**
 * Davion gap 14: a Device on the mezzanine (floor 2) homed to the IDF on
 * floor 1. A home run drawn on its own floor to the riser counts the riser
 * too, 14 ft a floor; with none drawn, Issue says to draw one, not to move
 * the closet's tag onto the wrong floor.
 */
// Built here as the site build makes it (make-site-jobs.ts), not read from dist-site/, which only
// exists after npm run site:build: on a fresh checkout the test failed before it began.
let built: string | null = null;
const twoStory = (): PlotDocument => {
  if (built === null) {
    const dir = mkdtempSync(path.join(tmpdir(), "plot-riser-leg-"));
    try {
      const plan = (level: string) => {
        const file = path.join(dir, `${level}.pdf`);
        execFileSync(process.execPath, ["scripts/demo/make-school-plan.mjs", file, level]);
        return readFileSync(file);
      };
      built = JSON.stringify(preparePlotForSave(sampleTwoStory(plan("ground"), plan("upper"))));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return parsePlot(built);
};

async function mezzanine(): Promise<{ doc: PlotDocument; tag: string; id: string }> {
  const { mkdirSync, mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const { saveNewPlot } = await import("../src/document/files.ts");
  const { runCommand } = await import("../src/agent/commands.ts");
  const root = mkdtempSync(path.join(tmpdir(), "plot-riser-"));
  try {
    mkdirSync(path.join(root, "Two"));
    const start = twoStory();
    saveNewPlot({ document: start, path: path.join(root, "Two", "Two.plt") });
    const device = start.devices.find((d) => d.placement.kind === "placed" && d.placement.sheetId === "B2" && d.name.startsWith("C-"))!;
    // Home it to the MDF on floor 1, as Davion's mezzanine Devices home to the IDF downstairs.
    const reply = await runCommand(root, ["device", "set", "Two", device.name, "--closet", "MDF"]);
    if (!reply.ok) throw new Error(reply.error);
    return { doc: parsePlot(readFileSync(path.join(root, "Two", "Two.plt"), "utf8")), tag: device.name, id: device.id };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("a cable from another floor", () => {
  it("adds the riser to a home run drawn on its floor to a closet downstairs", async () => {
    let { doc, id } = await mezzanine();
    const p = doc.devices.find((d) => d.id === id)!.placement as { xIn: number; yIn: number };
    const before = cableRunsOf(doc as never).filter((run) => run.deviceId === id);
    expect(before.length).toBeGreaterThan(0);
    doc = applyAction({ document: doc, action: { type: "drawPathway", sheetId: "B2", id: "riser-run", kind: "homeRun", toLabel: "MDF", points: [{ xIn: p.xIn, yIn: p.yIn }, { xIn: p.xIn + 4, yIn: p.yIn }] } as never });
    const runs = cableRunsOf(doc as never).filter((run) => run.deviceId === id);
    expect(runs.length).toBeGreaterThan(0);
    for (const run of runs) {
      expect(run.pathway).toMatch(/home run to MDF.*down 1 floor/i);
      expect(Number.parseInt(run.length, 10)).toBeGreaterThanOrEqual(FLOOR_TO_FLOOR_FT);
    }
  }, 60_000);

  it("with no home run drawn, Issue says to draw one to the riser, not to move the tag", () => {
    const text = setWarningText({ kind: "noLength", sheetId: "B2", number: "B02", tags: ["C-02-01"], closets: ["IDF (Electric Room 144)"], deviceId: "d", otherFloor: true });
    expect(text).toBe("Cable C-02-01 on B02 prints no length on the Cable Schedule. IDF (Electric Room 144) is on another floor, and B02 shows no home run to it. Draw a home run to IDF (Electric Room 144) on B02, ending where the riser goes down; Plot adds 14 ft a floor.");
  });
});
