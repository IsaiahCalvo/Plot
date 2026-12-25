import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// One ACP, as these tests were written for (bughunt 36 hung a second in IDF 1).
import { onePanel } from "./sample-one-panel.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { backboneFeet, closetPointOn, estimateFeet, namesCloset, FLOOR_TO_FLOOR_FT } from "../src/document/set-schedules/route-estimate.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { onwardText } from "../src/document/riser/riser-draw-backbones.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { allSheets } from "../src/document/sheet.ts";
import { layoutSchedule, schedulePageItems } from "../src/document/set-schedules/layout.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { sheetIn } from "../src/document/paper-tokens.ts";
import { tagChanges, tagChangeText } from "../src/document/cable-tag-changes.ts";
import { demoSchedule } from "../src/document/set-schedules/demo.ts";

/** UI audit 16: round 15's Left list (docs/ui/audit-ui/ROUND-16.md). */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))));

beforeAll(() => {
  sample();
}, 180000);

describe("UI audit 16", { timeout: 60000 }, () => {
  it("gives every placed cable on the sample a length, and marks the estimates", () => {
    const runs = cableRunsOf(sample() as never);
    expect(runs.length).toBeGreaterThan(50);
    for (const run of runs) {
      expect(run.length, run.tag).toMatch(/^\d+ ft$/);
      expect(run.pathway, run.tag).toMatch(/^(Home run to |Estimate: )/);
    }
    const drawn = runs.filter((run) => run.pathway.startsWith("Home run"));
    const estimated = runs.filter((run) => run.pathway.startsWith("Estimate: "));
    expect(drawn.length).toBeGreaterThan(0);
    expect(estimated.length).toBeGreaterThan(drawn.length);
    // An estimate claims no foot: it reads in 5 ft steps.
    for (const run of estimated) expect(run.feet! % 5, run.tag).toBe(0);
    expect([estimateFeet(55), estimateFeet(55.05), estimateFeet(55.2), estimateFeet(0)]).toEqual([65, 65, 70, 10]);
  });

  it("measures CR-1-06's cables on over the backbone to the MDF, where its panel is", () => {
    const doc = sample();
    const runs = cableRunsOf(doc as never).filter((run) => run.device === "CR-1-06");
    expect(runs.length).toBe(4);
    const [idf, mdf] = ["IDF 1", "MDF"].map((name) => closetsOf(doc).find((closet) => closet.name === name)!);
    const leg = backboneFeet(doc as never, idf!, mdf!)!;
    expect(leg).toBeGreaterThan(50);
    for (const run of runs) {
      expect(run.closet).toBe("MDF (120)");
      expect(run.pathway).toBe("Home run to IDF 1, backbone to MDF");
      // Round 15 printed 26 ft, the home run alone; the backbone leg adds on.
      expect(run.feet!).toBeGreaterThanOrEqual(26 + Math.floor(leg));
    }
  });

  it("finds a closet on a plan by its home run's end, and stacks floors 14 ft apart", () => {
    const doc = sample();
    const mdf = closetsOf(doc).find((closet) => closet.name === "MDF")!;
    const plan = allSheets(doc).find((sheet) => sheet.pathways?.some((p) => p.id === "path-office"))!;
    const end = plan.pathways!.find((p) => p.id === "path-office")!.points.at(-1)!;
    expect(closetPointOn(doc as never, mdf, plan)).toEqual(end);
    expect(namesCloset("IDF-1", { name: "IDF 1", room: "110" })).toBe(true);
    expect(namesCloset("MDF (120)", { name: "MDF", room: "120" })).toBe(true);
    expect(namesCloset("IDF 2", { name: "IDF 1", room: "110" })).toBe(false);
    const up = { ...mdf, id: "up", name: "IDF 3", buildingFloor: 3 };
    expect(backboneFeet({ ...doc, closets: [...closetsOf(doc), up] } as never, mdf, up)).toBe(2 * FLOOR_TO_FLOOR_FT);
  });

  it("carries a door's cables on over the riser's backbone to its panel's closet", () => {
    const model = buildRiserModel(sample() as never);
    const idf = model.closets.find((info) => info.closet.name === "IDF 1")!;
    expect(idf.onward?.map((item) => item.closet.name)).toEqual(["MDF"]);
    expect(onwardText(idf.onward, sample())).toBe("(1) L on to MDF (120)");
    expect(model.closets.find((info) => info.closet.name === "MDF")!.onward).toBeUndefined();
  });

  it("starts a left-set word past the rule's inside edge, not on it", () => {
    const layout = layoutSchedule(setScheduleOf(sample(), "camera"), { w: 33, h: 21 });
    const items = schedulePageItems(layout, 0);
    const word = items.find((item) => item.kind === "text" && item.text === "Mini-Dome Camera")!;
    const rules = items.filter((item) => item.kind === "rule" && item.x1 === item.x2 && item.x1 <= (word as { x: number }).x);
    const rule = Math.max(...rules.map((item) => (item as { x1: number }).x1));
    // 1.9 pt of padding plus half the 0.75 pt rule, at least, on 11x17.
    expect((word as { x: number }).x - rule).toBeCloseTo(sheetIn(1.9) + sheetIn(0.75) / 2, 6);
  });

  it("ends an unlanded camera in its own closet, not at the panel on its floor", () => {
    const doc = sample();
    const camera = doc.devices.find((device) => device.name === "C-1-21")!;
    const pole = { id: "enc-1", name: "ENC-1", room: "Pole P1", buildingFloor: 1, building: "Parking Lot", kind: "pole" as const };
    const moved = {
      ...doc,
      closets: [...closetsOf(doc), pole],
      devices: doc.devices.map((device) => (device.id === camera.id ? { ...device, homeClosetId: "enc-1" } : device)),
      cableRuns: (doc.cableRuns ?? []).filter((run) => !(run.a.kind === "device" && run.a.deviceId === camera.id)),
    };
    const run = cableRunsOf(moved as never).find((item) => item.device === "C-1-21")!;
    expect(run.closet).toBe("ENC-1 (Pole P1)");
  });

  it("says a cable left the schedule when its Device is now Existing, with no relabel", () => {
    const device = { ...sample().devices[0]!, status: "existing" } as never;
    const [change] = tagChanges({ [sample().devices[0]!.id]: ["C-01-02"] }, {}, [device]);
    expect(change!.off).toBe("Existing to remain");
    expect(tagChangeText(change!)).toBe(`C-01-02 is off the Cable Schedule: ${sample().devices[0]!.name} is now Existing to remain`);
    const gone = tagChanges({ [sample().devices[0]!.id]: ["C-01-02"] }, {}, [sample().devices[0]!]);
    expect(tagChangeText(gone[0]!)).toMatch(/is gone/);
  });

  it("names the Device in words on the Demolition List", () => {
    const doc = sample();
    const wap = doc.devices.find((device) => device.name.startsWith("WAP-"))!;
    const marked = { ...doc, devices: doc.devices.map((device) => (device.id === wap.id ? { ...device, status: "remove" } : device)) };
    const table = demoSchedule(marked as never);
    expect(table.groups[0]!.rows[0]!.cells[3]).toBe("Wireless Access Point");
  });
});
