import { afterEach, describe, expect, it } from "vitest";
import { onAxis, segmentAxis, setPolarLock } from "../src/sheet/draw-ui.ts";
import { defaultToolSettings, parseToolSettings } from "../src/document/tool-settings.ts";

const from = { xIn: 0, yIn: 0 };
const deg = (rad: number) => Math.round((rad * 180) / Math.PI);

describe("Lock to 45° (Takeoff's polar lock)", () => {
  afterEach(() => setPolarLock(false));

  it("leaves a diagonal free when off", () => {
    expect(segmentAxis(from, { xIn: 2, yIn: 2.1 }, false)).toBeNull();
    expect(deg(segmentAxis(from, { xIn: 2, yIn: 0.1 }, false)!.angleRad)).toBe(0);
  });

  it("pulls a near-diagonal onto 45° when on, and still squares a near-flat line", () => {
    setPolarLock(true);
    const axis = segmentAxis(from, { xIn: 2, yIn: 2.1 }, false)!;
    expect(deg(axis.angleRad)).toBe(45);
    const point = onAxis(axis, { xIn: 2, yIn: 2.1 });
    expect(point.xIn).toBeCloseTo(point.yIn, 6);
    expect(deg(segmentAxis(from, { xIn: 2, yIn: 0.1 }, false)!.angleRad)).toBe(0);
    expect(deg(segmentAxis(from, { xIn: -2, yIn: 1.9 }, false)!.angleRad)).toBe(135);
  });

  it("lets a line well off every 45° step stay free", () => {
    setPolarLock(true);
    expect(segmentAxis(from, { xIn: 2, yIn: 1 }, false)).toBeNull();
  });

  it("holds Ortho square, never on the 45° steps", () => {
    setPolarLock(true);
    expect(deg(segmentAxis(from, { xIn: 2, yIn: 1 }, true)!.angleRad)).toBe(0);
    expect(deg(segmentAxis(from, { xIn: 1, yIn: 2 }, true)!.angleRad)).toBe(90);
    expect(deg(segmentAxis(from, { xIn: 2, yIn: 2.1 }, true)!.angleRad)).toBe(90);
  });

  it("is saved with his tool settings, off by default", () => {
    expect(defaultToolSettings().polarLock).toBeUndefined();
    expect(parseToolSettings({ polarLock: true }).polarLock).toBe(true);
    expect(parseToolSettings({ polarLock: "yes" }).polarLock).toBeUndefined();
  });

  it("keeps snapping off the same way (Survey 2557: it came back on after a reload)", () => {
    expect(defaultToolSettings().snapOff).toBeUndefined();
    expect(parseToolSettings({ snapOff: true }).snapOff).toBe(true);
    expect(parseToolSettings({ snapOff: "yes" }).snapOff).toBeUndefined();
  });
});
