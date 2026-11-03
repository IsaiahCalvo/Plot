// The test site's sample jobs (docs/ui/build-v4/BUGHUNT-11.md, left items 1 to 3).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleSchool, sampleTwoStory } from "../scripts/demo/make-site-jobs.ts";
import { typicalGaps, libraryCodeOf } from "../src/document/typical-numbers.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { landAllPlans } from "../src/document/land-all.ts";
import type { PlotDocument } from "../src/document/index.ts";

const plan = readFileSync("scripts/demo/demo-floor-plan.pdf");
const aerial = readFileSync("scripts/demo/demo-aerial.png");
let school: PlotDocument | null = null;
let twoStory: PlotDocument | null = null;
const one = () => (school ??= sampleSchool(plan, aerial));
const two = () => (twoStory ??= sampleTwoStory(plan, plan));
const sheetIds = (doc: PlotDocument) => doc.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id));

describe("the sample jobs' Typicals", () => {
  it("are numbered with no gaps, so Issue shows no skip box", () => {
    for (const doc of [one(), two()]) {
      expect(typicalGaps(doc.typicals)).toEqual([]);
      const codes = doc.typicals.map(typicalCode).sort();
      expect(codes).toEqual(expect.arrayContaining(["A1", "A2", "N1", "N2"]));
    }
  }, 120000);

  it("keep their library links, so a library code still finds each one", () => {
    const doc = one();
    const byLibrary = new Map(doc.typicals.map((item) => [libraryCodeOf(item), typicalCode(item)]));
    // The main entry is a plain A1 door since 2026-11-03, so the intercom door (library A9) closes up to A2.
    expect(byLibrary.get("A9")).toBe("A2");
    expect(byLibrary.get("A5")).toBeUndefined();
    // The lot's pole camera (library N12) closes up to N2, ahead of the CD53 dome (N14), since UI audit 19.
    expect(byLibrary.get("N12")).toBe("N2");
    expect(byLibrary.get("N14")).toBe("N3");
    expect(byLibrary.get("Q1")).toBe("Q1");
    for (const item of doc.typicals) expect(item.library?.id, typicalCode(item)).toBeTruthy();
  });
});

describe("the sample school's cameras", () => {
  it("mix Verkada CD53, CB53 and CH53 with the Axis N1", () => {
    const doc = one();
    const count = (blockId: string) => doc.devices.filter((device) => device.blockId === blockId).length;
    expect(count("block-c")).toBeGreaterThan(1);
    for (const blockId of ["block-vk-cd53", "block-vk-cb53", "block-vk-ch53"]) expect(count(blockId), blockId).toBeGreaterThan(1);
    expect(doc.typicals.map(libraryCodeOf)).toEqual(expect.arrayContaining(["N2", "N14", "Q1", "R1"]));
    expect(landAllPlans(doc)).toEqual([]);
  });
});

describe("the two-story sample", () => {
  it("has the Cover, Legend and Drawing List the one-story sample has", () => {
    const front = (doc: PlotDocument) => sheetIds(doc).filter((id) => id.startsWith("A"));
    expect(front(two())).toEqual(front(one()));
    expect(front(two()).length).toBeGreaterThanOrEqual(3);
    expect(landAllPlans(two())).toEqual([]);
  });
});
