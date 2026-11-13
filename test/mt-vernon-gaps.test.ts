// Mt Vernon (ClickUp job 37) gaps 9 and 10, Nov 13.
import { describe, expect, it } from "vitest";
import { mountHeightProblem } from "../src/document/systems/clock-heights.ts";
import { fits } from "../src/shell/field-kinds.ts";

/** Mt Vernon gap 10 (Nov 13): a future-use outlet's Mount Height reads "Above ceiling, 10 ft coil". */
describe("Mount Height takes a place in words", () => {
  it.each(["Above ceiling, 10 ft coil", "Above ceiling", "In ceiling", "On roof", "At the slab", "Field verify"])("takes %s", (words) => {
    expect(mountHeightProblem(words)).toBeNull();
    expect(fits("height", words)).toBe(true);
  });

  it("still refuses words that say no place", () => {
    expect(mountHeightProblem("high up")).toMatch(/a place like "Above ceiling"/);
    expect(mountHeightProblem("-3")).not.toBeNull();
    expect(fits("height", "hello")).toBe(false);
  });
});

describe("typical show's wiring summary sent back as wiring (Mt Vernon gap 9)", () => {
  it("says to use spec from", async () => {
    const { notWiringWords } = await import("../src/agent/commands-typical.ts");
    const summary = { context: "door", parts: [{ id: "IC", kind: "intercom", terminals: ["RJ45 [data]"] }], cables: [] };
    expect(notWiringWords(summary)).toMatch(/summary `plot typical show` prints.*plot spec from/);
    expect(notWiringWords({ ok: true, result: { wiring: summary } })).toMatch(/summary/);
    expect(notWiringWords({ parts: 3 })).toMatch(/^That is not wiring/);
  });
});
