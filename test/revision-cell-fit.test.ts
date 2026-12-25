import { describe, expect, it } from "vitest";
import { revisionCellFit, revisionCellWidthIn } from "../src/document/revision-cell-fit.ts";
import { widthIn } from "../src/document/print-title-block-css.ts";

describe("a revision row's words stay on its one line", () => {
  it("leaves short words alone", () => {
    expect(revisionCellFit("Submittal", 2)).toMatchObject({ text: "Submittal", scale: 1 });
  });
  it("shrinks a long description and keeps every word", () => {
    const fit = revisionCellFit("Design, Locker Room Wireless Locks Add-On", 2);
    expect(fit.text).toBe("Design, Locker Room Wireless Locks Add-On");
    expect(fit.scale).toBeLessThan(1);
    expect(widthIn(fit.text, fit.style)).toBeLessThanOrEqual(revisionCellWidthIn(2));
  });
  it("cuts what will not fit at 60%", () => {
    const fit = revisionCellFit("Design, Locker Room Wireless Locks Add-On, with the gym doors and the pool doors and the field house", 2);
    expect(fit.scale).toBe(0.6);
    expect(fit.text.endsWith("…")).toBe(true);
    expect(widthIn(fit.text, fit.style)).toBeLessThanOrEqual(revisionCellWidthIn(2));
  });
});
