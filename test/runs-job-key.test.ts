import { describe, expect, it } from "vitest";
import { jobKey, jobKeyLessPlotPages, sameJob } from "../src/document/job-key.ts";

/**
 * Watchung's page settle after an edit (537 Devices, 2026-11-10): the cable runs were worked out a second
 * time for the Next card, because laying Plot's own pages out made new Sections and the runs' key held them.
 */
describe("the cable runs' job key", () => {
  const plan = { id: "B1" };
  const schedule = { id: "G1", generated: { recipe: "schedule", key: "schedule:cable:1" } };
  const typicals: readonly object[] = [];
  const job = (sheets: readonly object[], devices: readonly object[]) => ({ devices, typicals, sections: [{ letter: "B", sheets }] });
  const devices = [{ id: "d1" }];

  it("holds when only a page Plot lays out is made anew", () => {
    const before = job([plan, schedule], devices);
    const after = job([plan, { ...schedule }], devices);
    expect(sameJob(jobKey(before), jobKey(after))).toBe(false);
    expect(sameJob(jobKeyLessPlotPages(before), jobKeyLessPlotPages(after))).toBe(true);
  });

  it("changes with a Sheet he drew, a Device, or a Sheet added", () => {
    const before = job([plan, schedule], devices);
    expect(sameJob(jobKeyLessPlotPages(before), jobKeyLessPlotPages(job([{ ...plan, shapes: [] }, schedule], devices)))).toBe(false);
    expect(sameJob(jobKeyLessPlotPages(before), jobKeyLessPlotPages(job([plan, schedule], [{ id: "d1" }])))).toBe(false);
    expect(sameJob(jobKeyLessPlotPages(before), jobKeyLessPlotPages(job([plan, { id: "B2" }, schedule], devices)))).toBe(false);
  });

  it("holds when only a drawn Sheet's Notes move (a plan's notes finding their corner on its first visit)", () => {
    const before = job([{ ...plan, notes: { xIn: 1 } }, schedule], devices);
    const after = job([{ ...plan, notes: { xIn: 2 } }, schedule], devices);
    expect(sameJob(jobKeyLessPlotPages(before), jobKeyLessPlotPages(after))).toBe(true);
  });
});
