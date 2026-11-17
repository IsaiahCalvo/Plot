import { describe, expect, it } from "vitest";
import { edcVisioMarkersOf, hueName, joinRuns, joinSplitTags } from "../src/agent/edc-visio.ts";

/**
 * ClickUp rebuild job 169 (Black Horse Pike) gap 13: EDC's WilsonPro design page writes each antenna's tag on two
 * lines ("DM-" over "ANT-12"), draws domes as 26 pt crosses (blue, or purple for the low-profile ones), panels as
 * 36 pt triangles, and a 19 x 7 pt tap box beside most antennas, nearer the label than the antenna is.
 */

const fill = (color: string, cx: number, cy: number, w: number, h: number) => ({ color, alpha: 1, x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 });
/** A tag as pdf.js hands it over: "DM", "-" on one line, "ANT", "-", "12" on the next, the label's center at x, y. */
const label = (head: string, rest: string, x: number, y: number) => {
  const [word, number] = rest.split("-") as [string, string];
  return [
    { text: head, x: x - 2, y: y - 4.8 }, { text: "-", x: x + 5.2, y: y - 4.8 },
    { text: word, x: x - 4, y: y + 4.8 }, { text: "-", x: x + 4.3, y: y + 4.8 }, { text: number, x: x + 7.5 + (number.length - 1) * 2, y: y + 4.8 },
  ];
};
const BLUE = "#0070c0";
const PURPLE = "#7e649e";
const NAVY = "#002060";

describe("rebuild gap 169-13: --edc-visio on a WilsonPro design", () => {
  it("joins a tag split over two lines, or beside its rest, and leaves a lone head alone", () => {
    const words = joinSplitTags(joinRuns(label("DM", "ANT-12", 100, 100)));
    expect(words.map((w) => w.text)).toEqual(["DM-ANT-12"]);
    expect(words[0]!.x).toBeGreaterThan(95);
    expect(words[0]!.y).toBeCloseTo(100, 0);
    expect(joinSplitTags([{ text: "PAN-", x: 50, y: 20 }, { text: "ANT-7", x: 66, y: 20 }]).map((w) => w.text)).toEqual(["PAN-ANT-7"]);
    // Too far below, or a head with a digit: not one tag.
    expect(joinSplitTags([{ text: "DM-", x: 50, y: 20 }, { text: "ANT-7", x: 50, y: 60 }]).map((w) => w.text)).toEqual(["DM-", "ANT-7"]);
    expect(joinSplitTags([{ text: "B2-", x: 50, y: 20 }, { text: "ANT-7", x: 50, y: 29 }]).map((w) => w.text)).toEqual(["B2-", "ANT-7"]);
  });

  it("names colors by hue", () => {
    expect([BLUE, PURPLE, "#ff0000", "#ffff00", "#92d050", "#808080"].map(hueName)).toEqual(["blue", "purple", "red", "yellow", "green", "gray"]);
  });

  it("keeps full tags, puts each on its icon past a nearer tap box or red dot, and tells domes, low-profile domes and panels apart", () => {
    const fills = [
      fill(BLUE, 126, 90, 26, 26), fill(NAVY, 112, 110, 19, 7), // DM-ANT-1, its tap nearer the label
      fill(BLUE, 326, 90, 26, 26), fill("#ff0000", 300, 160, 10, 10), // DM-ANT-2, a red mark 60 pt off
      fill(PURPLE, 526, 90, 26, 26), fill(PURPLE, 726, 90, 26, 26), // DM-ANT-13 and DM-ANT-14, low profile
      fill(BLUE, 130, 300, 36, 31), fill(BLUE, 330, 300, 31, 36), // PAN-ANT-7, PAN-ANT-13: one triangle, turned
    ];
    const words = [
      ...label("DM", "ANT-1", 100, 104), ...label("DM", "ANT-2", 300, 104), ...label("DM", "ANT-13", 500, 104),
      ...label("DM", "ANT-14", 700, 104), ...label("PAN", "ANT-7", 100, 310), ...label("PAN", "ANT-13", 300, 310),
    ];
    const points = edcVisioMarkersOf(fills, words);
    expect(points.map((p) => [p.tag, p.category, Math.round(p.x), Math.round(p.y)])).toEqual([
      ["DM-ANT-1", "DM-ANT blue", 126, 90],
      ["DM-ANT-2", "DM-ANT blue", 326, 90],
      ["DM-ANT-13", "DM-ANT purple", 526, 90],
      ["DM-ANT-14", "DM-ANT purple", 726, 90],
      ["PAN-ANT-7", "PAN-ANT", 130, 300],
      ["PAN-ANT-13", "PAN-ANT", 330, 300],
    ]);
  });
});
