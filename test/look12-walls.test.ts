import { describe, expect, it } from "vitest";
import { existingWallColumn } from "../src/document/wall-fields/columns.ts";
import { ALTRONIX_TROVE1_KIT } from "../src/document/panel-layout/catalog.ts";

// Look pass 12 (Nov 10): what two wall Sheets printed under "Max. Amps".
const box = (tag: string, more: object) => ({ id: tag, tag, partNumber: "", label: tag, kind: "controller", description: tag, lands: [], size: { h: 8.4, w: 14.2, d: 3.6 }, ...more });
const wordsOf = (wall: object[]) =>
  existingWallColumn({ id: `closet-${wall.length}-${Math.random()}:existing`, kind: "existing", title: "Wall Layout MDF, Existing Conditions", gear: { wall, rack: undefined, closet: {} } } as never).column.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : []));

describe("an existing wall's tables", () => {
  it("leaves a box that is already there out of Equipment to fit and Current (Hazlet G01)", () => {
    const words = wordsOf([box("PA-1-01", { power: "Existing", description: "Existing paging head end (existing to remain)" })]);
    expect(words).not.toContain("Equipment to fit");
    expect(words).not.toContain("Current (120 VAC)");
    expect(words).not.toContain("Existing");
    expect(words).toContain("Existing equipment to remain.");
    expect(words).not.toContain("Fit the equipment listed below.");
  });

  it("still lists a new box beside an existing one", () => {
    const words = wordsOf([box("PA-1-01", { power: "Existing" }), box("LPS-1-01", { partNumber: "AL600ULACM", amps: 3.5 })]);
    expect(words).toContain("Equipment to fit");
    expect(words).toContain("Fit the equipment listed below.");
    expect(words.some((s) => s.startsWith("LPS-1-01, AL600ULACM"))).toBe(true);
    expect(words.some((s) => s.startsWith("PA-1-01,"))).toBe(false);
    expect(words).toContain("3.50 A");
  });
});

describe("the Trove1 kit's input", () => {
  it("says only that the figure is not published: the cell sits under Max. Amps (South Amboy G02)", () => {
    expect(ALTRONIX_TROVE1_KIT.inputWords).toBe("Not published");
  });
});
