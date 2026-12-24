import { describe, expect, it } from "vitest";
import { wordHighlight } from "../src/document/word-highlight.ts";
import type { PlanTextBox } from "../src/document/plan-text.ts";

const p = (xIn: number, yIn: number) => ({ xIn, yIn });

/** "ELEC 104 STORAGE" as one PDF run, 16 letters over 1.6 in: 0.1 in a letter. */
const run: PlanTextBox = { text: "ELEC 104 STORAGE", x0: 1, y0: 2, x1: 2.6, y1: 2.12 };
const below: PlanTextBox = { text: "CORRIDOR", x0: 1, y0: 2.5, x1: 1.8, y1: 2.62 };

describe("highlight the plan's words", () => {
  it("a wobbly swipe along a line of words becomes a level band over them", () => {
    const stroke = [p(0.9, 2.07), p(1.4, 2.04), p(2, 2.09), p(2.7, 2.05)];
    const band = wordHighlight(stroke, [run, below]);
    expect(band).not.toBeNull();
    expect(band!.a.yIn).toBeCloseTo(2.06, 5);
    expect(band!.b.yIn).toBeCloseTo(2.06, 5);
    expect(band!.weightIn).toBeCloseTo(0.15, 5);
    // Round ends pulled in by half the band, so the band itself spans the run.
    expect(band!.a.xIn - band!.weightIn / 2).toBeCloseTo(1, 5);
    expect(band!.b.xIn + band!.weightIn / 2).toBeCloseTo(2.6, 5);
  });

  it("stops at the word the stroke stopped in, not the end of the run", () => {
    // From inside "104" to inside "104": the band covers just that word.
    const band = wordHighlight([p(1.56, 2.06), p(1.72, 2.06)], [run]);
    expect(band).not.toBeNull();
    expect(band!.a.xIn - band!.weightIn / 2).toBeCloseTo(1.5, 5);
    expect(band!.b.xIn + band!.weightIn / 2).toBeCloseTo(1.8, 5);
  });

  it("leaves a stroke that crosses no words, or wanders off the line, as drawn", () => {
    expect(wordHighlight([p(4, 4), p(5, 4.02)], [run])).toBeNull();
    expect(wordHighlight([p(1, 2.06), p(1.6, 2.6), p(2.4, 2.06)], [run, below])).toBeNull();
    expect(wordHighlight([p(1, 2.06), p(2, 2.06)], [])).toBeNull();
  });

  it("skips words Plot prints itself", () => {
    expect(wordHighlight([p(1, 2.06), p(2.5, 2.06)], [{ ...run, own: true }])).toBeNull();
  });

  it("reads a run set up the page the same way, whole", () => {
    const up: PlanTextBox = { text: "MECH", x0: 3, y0: 1, x1: 3.12, y1: 1.4 };
    const band = wordHighlight([p(3.07, 0.95), p(3.05, 1.2), p(3.06, 1.45)], [up]);
    expect(band).not.toBeNull();
    expect(band!.a.xIn).toBeCloseTo(3.06, 5);
    expect(band!.b.xIn).toBeCloseTo(3.06, 5);
    expect(band!.a.yIn - band!.weightIn / 2).toBeCloseTo(1, 5);
    expect(band!.b.yIn + band!.weightIn / 2).toBeCloseTo(1.4, 5);
  });
});

describe("tall words", () => {
  it("never makes a band heavier than Plot's heaviest line", () => {
    // The heaviest line is 50 pt, as in Survey: a 0.4 inch title is covered whole, a taller one stops at 50 pt.
    const title: PlanTextBox = { text: "FIRST FLOOR", x0: 1, y0: 1, x1: 4, y1: 1.4 };
    const band = wordHighlight([{ xIn: 0.9, yIn: 1.2 }, { xIn: 4.1, yIn: 1.21 }], [title]);
    expect(band!.weightIn).toBeCloseTo(0.5, 9);
    const tall: PlanTextBox = { text: "FIRST FLOOR", x0: 1, y0: 1, x1: 4, y1: 2 };
    const capped = wordHighlight([{ xIn: 0.9, yIn: 1.5 }, { xIn: 4.1, yIn: 1.51 }], [tall]);
    expect(capped!.weightIn).toBe(50 / 72);
  });
});

describe("lone small words", () => {
  it("a long swipe that crosses only a scale bar's digits stays as drawn", () => {
    const digits: PlanTextBox[] = [0, 1.4, 2.8].map((x, i) => ({ text: String(i * 4), x0: 4.6 + x, y0: 20.5, x1: 4.66 + x, y1: 20.58 }));
    expect(wordHighlight([{ xIn: 3, yIn: 20.55 }, { xIn: 6, yIn: 20.56 }], digits)).toBeNull();
  });
});
