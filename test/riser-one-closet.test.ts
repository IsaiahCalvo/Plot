import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { riserWants } from "../src/document/riser/riser-sheets.ts";
import type { RiserHost } from "../src/document/riser/riser-model.ts";
import { titleFieldFit, titleBlockOverflows, clampedDrawingTitle } from "../src/document/title-block-fit.ts";

/** Shared gaps from the ClickUp rebuilds: S13, S16-13 and S27 (one-closet risers), S25-18 (two-line riser titles). */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));

describe("a one-closet job gets a riser (a Schneider set draws one even for one AC42)", { timeout: 60_000 }, () => {
  it("draws the riser for one closet with Devices on the plans", () => {
    const doc = sample();
    const one = { ...doc, closets: [doc.closets!.find((closet) => closet.id === "closet-mdf")!] } as unknown as RiserHost;
    expect(riserWants(one).length).toBeGreaterThan(0);
  });

  it("draws none for one closet with nothing placed", () => {
    const doc = sample();
    const bare = { ...doc, closets: [doc.closets!.find((closet) => closet.id === "closet-mdf")!], devices: [] } as unknown as RiserHost;
    expect(riserWants(bare)).toEqual([]);
  });
});

describe("a riser title that fits on two lines is not over the next box", () => {
  const title = "Security Systems Riser, Glenbrook Field House";
  it("prints on two lines at 70% and is not listed as running over", () => {
    expect(titleFieldFit("drawingTitle", title)).toEqual({ scale: 0.7, overflows: false, lines: 2 });
    expect(clampedDrawingTitle(title).split("\n")).toHaveLength(2);
    expect(clampedDrawingTitle(title)).not.toContain("…");
    const sheet = { id: "C5", titleBlock: { systemsDescription: "", drawingTitle: title, projectName: "", site: "", address: "" }, name: title, viewport: { drawingScale: null } };
    expect(titleBlockOverflows([sheet as never]).map((row) => row.field)).not.toContain("drawingTitle");
  });

  it("still flags a title too long for two lines", () => {
    expect(titleFieldFit("drawingTitle", "Security Systems Riser, ".repeat(5)).overflows).toBe(true);
  });
});
