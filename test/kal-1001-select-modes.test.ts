import { describe, expect, it } from "vitest";
import type { PlanTextBox } from "../src/document/plan-text.ts";
import { WORD_MARK_PAINT, wordAt, wordMarkLine, wordsText, wordsUnder } from "../src/document/word-pick.ts";
import { onSelectMode, SELECT_MODES, selectMode, setPickMode } from "../src/sheet/select-mode.ts";
import { icon } from "../src/shell/icons.ts";
import { keyText } from "../src/shell/keymap.ts";

/** Lasso Select and Text Select, with Survey's keys (KAL-1001, row E74). */
const word = (text: string, x0: number, y0: number, x1 = x0 + text.length * 0.1, y1 = y0 + 0.1): PlanTextBox => ({ text, x0, y0, x1, y1 });

describe("the three ways to select", () => {
  it("are Survey's, with Survey's keys", () => {
    expect(SELECT_MODES.map((m) => m.label)).toEqual(["Rectangle Select", "Lasso Select", "Text Select"]);
    expect(keyText("select-lasso").replace(/\W/g, "")).toMatch(/AltV$/);
    expect(keyText("select-text")).toMatch(/V$/);
    for (const m of SELECT_MODES) expect(icon(m.icon)).toContain("<svg");
  });

  it("start on the box, and tell who listens when the way changes", () => {
    expect(selectMode()).toBe("box");
    let heard = 0;
    onSelectMode(() => (heard += 1));
    setPickMode("lasso");
    expect(selectMode()).toBe("lasso");
    setPickMode("lasso");
    expect(heard).toBe(1);
    setPickMode("box");
    expect(selectMode()).toBe("box");
  });
});

describe("words under a drag", () => {
  const words = [word("ROOM 101", 1, 1), word("LOBBY", 1, 1.3), word("OFFICE", 5, 5)];

  it("takes the letters the drag covers, whichever corner it starts from", () => {
    const down = wordsUnder({ xIn: 1.5, yIn: 0.95 }, { xIn: 2, yIn: 1.05 }, words);
    expect(down.map((p) => p.text)).toEqual(["101"]);
    expect(down[0]!.x0).toBeCloseTo(1.5, 6);
    expect(wordsUnder({ xIn: 2, yIn: 1.05 }, { xIn: 1.5, yIn: 0.95 }, words)).toEqual(down);
  });

  it("reads top to bottom, a line each", () => {
    expect(wordsText(wordsUnder({ xIn: 0.9, yIn: 0.9 }, { xIn: 3, yIn: 1.5 }, words))).toBe("ROOM 101\nLOBBY");
    expect(wordsText(wordsUnder({ xIn: 0.9, yIn: 0.9 }, { xIn: 3, yIn: 1.5 }, [word("B", 2, 1.02), word("A", 1, 1)]))).toBe("A B");
  });

  it("takes words set up the page whole, and never a Block's own words or an empty box", () => {
    const up = word("CORRIDOR", 1, 1, 1.1, 1.8);
    expect(wordsUnder({ xIn: 0.9, yIn: 1.5 }, { xIn: 1.2, yIn: 1.6 }, [up])).toEqual([{ text: "CORRIDOR", x0: 1, y0: 1, x1: 1.1, y1: 1.8 }]);
    expect(wordsUnder({ xIn: 0, yIn: 0 }, { xIn: 9, yIn: 9 }, [{ ...word("C-1", 1, 1), own: true }, word("", 1, 1, 2, 2)])).toEqual([]);
  });

  it("a double-click takes the one word under it, and the gap between two takes none", () => {
    expect(wordAt({ xIn: 1.6, yIn: 1.05 }, words)?.text).toBe("101");
    expect(wordAt({ xIn: 1.1, yIn: 1.05 }, words)?.text).toBe("ROOM");
    expect(wordAt({ xIn: 1.45, yIn: 1.05 }, words)).toBeNull();
    expect(wordAt({ xIn: 8, yIn: 8 }, words)).toBeNull();
  });
});

describe("a mark on the words", () => {
  const piece = { text: "LOBBY", x0: 1, y0: 1, x1: 1.5, y1: 1.1 };

  it("draws in Survey's first colors", () => {
    expect(WORD_MARK_PAINT.highlight).toEqual({ color: "#f5c229", opacity: 0.4 });
    expect(WORD_MARK_PAINT.underline.color).toBe("#ef3029");
    expect(WORD_MARK_PAINT.squiggly.color).toBe("#15803d");
    expect(WORD_MARK_PAINT.strikeout.color).toBe("#3d63dc");
  });

  it("a highlight covers the words, an underline sits below, a strike runs through", () => {
    const highlight = wordMarkLine("highlight", piece, 50 / 72);
    expect(highlight.weightIn).toBeGreaterThanOrEqual(0.1);
    expect(highlight.points.every((p) => Math.abs(p.yIn - 1.05) < 1e-9 && p.xIn > 1 && p.xIn < 1.5)).toBe(true);
    expect(wordMarkLine("underline", piece, 50 / 72).points).toEqual([{ xIn: 1, yIn: 1.1 }, { xIn: 1.5, yIn: 1.1 }]);
    expect(wordMarkLine("strikeout", piece, 50 / 72).points[0]!.yIn).toBeCloseTo(1.05, 9);
    const wave = wordMarkLine("squiggly", piece, 50 / 72).points;
    expect(wave.length).toBeGreaterThan(8);
    expect(new Set(wave.map((p) => p.yIn)).size).toBe(2);
  });

  it("follows words set up the page, and never goes past the heaviest line", () => {
    const up = wordMarkLine("strikeout", { text: "HALL", x0: 2, y0: 1, x1: 2.1, y1: 1.6 }, 50 / 72).points;
    expect(up[0]!.xIn).toBeCloseTo(2.05, 9);
    expect(up[1]!.yIn - up[0]!.yIn).toBeCloseTo(0.6, 9);
    expect(wordMarkLine("highlight", { text: "BIG", x0: 0, y0: 0, x1: 9, y1: 3 }, 50 / 72).weightIn).toBe(50 / 72);
  });
});
