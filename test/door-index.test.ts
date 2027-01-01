import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { findBlock } from "../src/document/device.ts";
import { doorIndexOf } from "../src/document/panel-layout/door-index.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelTypeSheet, panelTypeSheets } from "../src/document/panel-sheets.ts";

const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
const job = panelJob(doc as never);

describe("the door index answers as reading the panel layouts through does", () => {
  it("finds each Device's door, landing and panel", () => {
    const at = doorIndexOf(job);
    let landed = 0;
    for (const { id } of doc.devices) {
      const has = (door: { readonly members: readonly { readonly id: string }[] }): boolean => door.members.some((member) => member.id === id);
      expect(at.doorOf.get(id)).toBe(job.doors.find(has));
      expect(at.landingOf.get(id)).toBe(job.builds.flatMap((build) => build.landings).find((one) => has(one.door)));
      expect(at.buildOf.get(id)).toBe(job.builds.find((build) => build.landings.some((one) => has(one.door))));
      expect(at.radioOf.get(id)).toBe(job.builds.find((build) => build.wireless.some((one) => has(one.door))));
      if (at.landingOf.has(id)) landed += 1;
    }
    expect(landed).toBeGreaterThan(0);
  });

  it("names the same Sheet for each Panel Type, laid out once or once each", () => {
    const once = panelTypeSheets(doc as never, () => null);
    expect(job.types.length).toBeGreaterThan(0);
    for (const type of job.types) expect(once(type.letter)).toBe(panelTypeSheet(doc as never, type.letter, () => null));
  });

  it("finds a Block added to a list after the first ask", () => {
    const blocks = [...doc.stencil.blocks];
    const stencil = { ...doc.stencil, blocks };
    expect(findBlock(stencil, "late")).toBeUndefined();
    blocks.push({ ...blocks[0]!, id: "late" });
    expect(findBlock(stencil, "late")?.id).toBe("late");
  });
});
