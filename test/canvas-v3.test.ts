import { describe, expect, it } from "vitest";
import { placeTags, segmentHitsRect, tagPxFor } from "../src/sheet/device-tags.ts";
import { alignGuides } from "../src/sheet/smart-guides.ts";
import { bearingDeg, formatAngle, formatLength, parseTypedLength, segmentPillsSvg, snapGlyphSvg } from "../src/sheet/canvas-feedback.ts";

const glyph = (x: number, y: number, s = 26) => ({ left: x - s / 2, top: y - s / 2, right: x + s / 2, bottom: y + s / 2 });

function rectsOverlap(a: { left: number; top: number; right: number; bottom: number }, b: typeof a): boolean {
  return Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
}

describe("Device tags", () => {
  it("are smaller than the glyph and held between 8 and 11 px", () => {
    expect(tagPxFor(26)).toBeLessThan(26);
    expect(tagPxFor(4)).toBe(8);
    expect(tagPxFor(200)).toBe(11);
  });

  it("go below a lone Device", () => {
    const [place] = placeTags([{ glyph: glyph(100, 100), w: 40, h: 12 }]);
    expect(place?.side).toBe("below");
  });

  it("step off a Wall that runs under the Device", () => {
    // A long horizontal Wall just below the glyph: the tag must not sit on it.
    const wall = { a: { x: -500, y: 120 }, b: { x: 900, y: 120 } };
    const [place] = placeTags([{ glyph: glyph(100, 100), w: 40, h: 12 }], [wall], 2);
    expect(place?.side).not.toBe("below");
    const rect = { left: 100 + place!.dx - 2, top: 100 + place!.dy - 2, right: 100 + place!.dx + 42, bottom: 100 + place!.dy + 14 };
    expect(segmentHitsRect(wall, rect)).toBe(false);
  });

  it("never print over each other when Devices sit close together", () => {
    const items = [
      { glyph: glyph(100, 100), w: 40, h: 12 },
      { glyph: glyph(128, 104), w: 40, h: 12 },
      { glyph: glyph(100, 100), w: 40, h: 12 },
      { glyph: glyph(100, 100), w: 40, h: 12 },
    ];
    const places = placeTags(items);
    const rects = places.map((place, index) => {
      const g = items[index]!.glyph;
      const cx = (g.left + g.right) / 2;
      const cy = (g.top + g.bottom) / 2;
      return { left: cx + place.dx, top: cy + place.dy, right: cx + place.dx + 40, bottom: cy + place.dy + 12 };
    });
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        expect(rectsOverlap(rects[i]!, rects[j]!)).toBe(false);
      }
    }
  });
});

describe("a crowd of Device tags", () => {
  // Twelve cameras in a 3 x 4 knot, 14 px apart, as C-1-01..C-1-12 sat on B1.
  const items = Array.from({ length: 12 }, (_, i) => ({ glyph: glyph(200 + (i % 3) * 14, 200 + Math.floor(i / 3) * 14, 12), w: 34, h: 11 }));
  const places = placeTags(items);
  const rects = places.map((place, index) => {
    const g = items[index]!.glyph;
    const cx = (g.left + g.right) / 2;
    const cy = (g.top + g.bottom) / 2;
    return { left: cx + place.dx, top: cy + place.dy, right: cx + place.dx + 34, bottom: cy + place.dy + 11 };
  });

  it("never overlap each other or another Device", () => {
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = 0; j < rects.length; j += 1) {
        if (i !== j) {
          expect(rectsOverlap(rects[i]!, rects[j]!)).toBe(false);
          expect(rectsOverlap(rects[i]!, items[j]!.glyph)).toBe(false);
        }
      }
    }
  });

  it("stay near their Device and draw a leader when pushed away", () => {
    places.forEach((place) => {
      const far = Math.hypot(place.dx + 17, place.dy + 5.5);
      expect(far).toBeLessThan(160);
      if (place.side === "out") {
        expect(place.leader).toBeDefined();
      }
    });
    expect(places.some((place) => place.side === "out")).toBe(true);
    void rects;
  });
});

describe("smart guides", () => {
  it("pull a moving box onto another box's left edge and draw the guide", () => {
    const moving = { xIn: 2.03, yIn: 5, widthIn: 1, heightIn: 1 };
    const other = { xIn: 2, yIn: 1, widthIn: 2, heightIn: 1 };
    const result = alignGuides(moving, [other], 0.05);
    expect(result.dx).toBeCloseTo(-0.03, 6);
    expect(result.lines.some((line) => line.axis === "x" && Math.abs(line.at - 2) < 1e-6)).toBe(true);
  });

  it("leave a box alone when nothing is close", () => {
    const result = alignGuides({ xIn: 9, yIn: 9, widthIn: 1, heightIn: 1 }, [{ xIn: 0, yIn: 0, widthIn: 1, heightIn: 1 }], 0.05);
    expect(result).toEqual({ dx: 0, dy: 0, lines: [] });
  });
});

describe("draft feedback", () => {
  it("reads angles counter-clockwise from east", () => {
    expect(bearingDeg({ xIn: 0, yIn: 0 }, { xIn: 1, yIn: 0 })).toBeCloseTo(0, 6);
    expect(bearingDeg({ xIn: 0, yIn: 0 }, { xIn: 0, yIn: -1 })).toBeCloseTo(90, 6);
    expect(formatAngle(177)).toBe("177°");
    expect(formatAngle(12.54)).toBe("12.5°");
  });

  it("says feet and inches once there is a Drawing Scale, paper inches before", () => {
    expect(formatLength(1, 1 / 96)).toBe(`8'-0"`);
    expect(formatLength(2.5, null)).toBe(`2.50"`);
  });

  it("puts a length pill and an angle pill on a drafted segment", () => {
    const svg = segmentPillsSvg({ xIn: 1, yIn: 1 }, { xIn: 4, yIn: 1 }, 0.25, null);
    expect(svg.match(/class="draft-pill"/g)).toHaveLength(2);
    expect(svg).toContain("3.00&quot;".replace("&quot;", '"'));
  });

  it("draws Rayon's snap glyphs, not text labels", () => {
    const end = snapGlyphSvg({ kind: "endpoint", point: { xIn: 1, yIn: 1 }, distance: 0 }, 1);
    const mid = snapGlyphSvg({ kind: "midpoint", point: { xIn: 1, yIn: 1 }, distance: 0 }, 1);
    expect(end).toContain("<rect");
    expect(mid).toContain("<path");
    expect(end).not.toContain("END");
  });
});

describe("a typed distance", () => {
  const eighth = 1 / 8 / 12;
  it("reads a bare number as feet on a scaled Sheet and as paper inches without one", () => {
    expect(parseTypedLength("12", eighth)).toBeCloseTo(1.5, 6);
    expect(parseTypedLength("3", null)).toBe(3);
  });
  it("reads a tape measurement", () => {
    expect(parseTypedLength(`12'6"`, eighth)).toBeCloseTo(150 * eighth, 6);
    expect(parseTypedLength(`12' 6`, eighth)).toBeCloseTo(150 * eighth, 6);
    expect(parseTypedLength(`6"`, eighth)).toBeCloseTo(6 * eighth, 6);
  });
  it("refuses what is not a length", () => {
    expect(parseTypedLength("", eighth)).toBeNull();
    expect(parseTypedLength("abc", eighth)).toBeNull();
    expect(parseTypedLength("0", eighth)).toBeNull();
    expect(parseTypedLength("-4", null)).toBeNull();
  });
});
