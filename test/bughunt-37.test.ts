// Bughunt 37: bughunt 36's left item 1, then a fresh workflow (docs/ui/build-v4/BUGHUNT-37.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { closetsOf, type WallFieldHost } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const wallHost = (document: PlotDocument) => document as unknown as WallFieldHost;

/** Every tag a closet's wall layout prints, on the plywood and in the rack. */
function closetTags(document: PlotDocument): Map<string, string[]> {
  const all = closetsOf(wallHost(document));
  return new Map(all.map((closet) => {
    const gear = closetGear(wallHost(document), closet, all.length, all);
    return [closet.name, [...gear.wall, ...(gear.rack?.items ?? [])].map((item) => item.tag).filter(Boolean)];
  }));
}

describe("bughunt 36's left item 1: one NVR tag per closet", () => {
  beforeAll(() => {
    sample();
  }, 180000);

  it("numbers each closet's recorder, so no two wall layouts print NVR-1", () => {
    const tags = closetTags(sample());
    const nvrs = [...tags.values()].flatMap((list) => list.filter((tag) => tag.startsWith("NVR")));
    expect(nvrs).toEqual(["NVR-1", "NVR-2"]);
    expect(tags.get("MDF (120)")).toContain("NVR-1");
    expect(tags.get("IDF 1 (110)")).toContain("NVR-2");
  });
});
