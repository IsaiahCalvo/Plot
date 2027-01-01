import { afterEach, describe, expect, it } from "vitest";
import { onAxis, segmentAxis } from "../src/sheet/draw-ui.ts";
import { orthoNow, setTracking, trackingState } from "../src/sheet/tracking-ui.ts";
import { parseToolSettings, trackingSettings } from "../src/document/tool-settings.ts";

// AutoCAD, About Orthogonal Locking (Ortho Mode) and Temporary Override Keys.
const from = { xIn: 0, yIn: 0 };
const deg = (rad: number) => Math.round((rad * 180) / Math.PI);
const off = { objectTrack: true, polarTrack: true, polarDeg: 15, ortho: false };

describe("Ortho (F8)", () => {
  afterEach(() => setTracking(off));

  it("is off by default, saved with his tool settings, and never on with polar tracking", () => {
    expect(trackingSettings(parseToolSettings({})).ortho).toBe(false);
    const on = trackingSettings(parseToolSettings({ ortho: true }));
    expect(on.ortho).toBe(true);
    expect(on.polarTrack).toBe(false);
    expect(parseToolSettings({ ortho: "yes" }).ortho).toBeUndefined();
  });

  it("Shift held flips it, its temporary override", () => {
    setTracking(off);
    expect(orthoNow(false)).toBe(false);
    expect(orthoNow(true)).toBe(true);
    setTracking({ ...off, ortho: true });
    expect(orthoNow(false)).toBe(true);
    expect(orthoNow(true)).toBe(false);
    expect(trackingState().polarTrack).toBe(false);
  });

  it("holds a segment level or plumb however far off it leans", () => {
    const axis = segmentAxis(from, { xIn: 3, yIn: 2.5 }, true)!;
    expect(deg(axis.angleRad)).toBe(0);
    expect(onAxis(axis, { xIn: 3, yIn: 2.5 })).toEqual({ xIn: 3, yIn: 0 });
    expect(Math.abs(deg(segmentAxis(from, { xIn: 2.5, yIn: -3 }, true)!.angleRad))).toBe(90);
  });

  it("squares to the building's axis when the Sheet has one", () => {
    expect(deg(segmentAxis(from, { xIn: 3, yIn: 2 }, true, 30)!.angleRad)).toBe(30);
  });
});
