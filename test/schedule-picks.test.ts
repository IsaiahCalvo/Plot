import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gridViewOf } from "../src/sheet/schedule-grid-map.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));

describe("columns of fixed answers open a pick list (2026-10-21)", () => {
  it("gives each Termination row its own panel's board letters, and locks a door no board takes", () => {
    const view = gridViewOf(school, "termination");
    const boards = [...(view.boardsByRow?.values() ?? [])];
    expect(boards.length).toBeGreaterThan(0);
    for (const letters of boards) expect(letters.every((letter) => /^[A-Z]$/.test(letter))).toBe(true);
    const position = view.columns.find((column) => column.title === "Position")!.key;
    for (const id of view.ids) {
      if (!view.boardsByRow?.get(id)?.length && view.targets?.has(id)) expect(view.locked?.has(`${id}:${position}`)).toBe(true);
    }
  });

  it("offers the Typical codes in the Access Control and AV schedules", () => {
    for (const kind of ["access", "av"] as const) {
      const view = gridViewOf(school, kind);
      expect(view.typicalSource?.[0]).toBe("");
      expect(view.typicalSource).toContain("TBD");
      expect(view.typicalSource!.length).toBeGreaterThan(2);
    }
  });
});
