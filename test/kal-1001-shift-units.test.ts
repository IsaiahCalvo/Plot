import { afterEach, describe, expect, it } from "vitest";
import { constrainSegmentTo15, setShiftStepDeg, shiftStepDeg } from "../src/document/geom.ts";
import { formatDrawingScale, nearestStandardScale, standardScales } from "../src/document/scale.ts";
import { parseToolSettings } from "../src/document/tool-settings.ts";
import { calibrateUnits, lengthPlaceholder, lengthTyped, type CalibrateSession } from "../src/sheet/calibrate-ui.ts";

// Settings > Annotations: Shift snap angle and Units do what they say (KAL-1001 E17, E18).

afterEach(() => {
  setShiftStepDeg(undefined);
  calibrateUnits.units = "imperial";
});

describe("Shift snap angle", () => {
  const angle = (to: { xIn: number; yIn: number }) => {
    const at = constrainSegmentTo15({ xIn: 0, yIn: 0 }, to, true);
    return Math.round((Math.atan2(at.yIn, at.xIn) * 180) / Math.PI);
  };
  it("Shift keeps a line on the picked step, 15° until one is picked", () => {
    expect(angle({ xIn: 10, yIn: 5.2 })).toBe(30);
    setShiftStepDeg(45);
    expect(angle({ xIn: 10, yIn: 5.2 })).toBe(45);
    setShiftStepDeg(90);
    expect(angle({ xIn: 10, yIn: 5.2 })).toBe(0);
    setShiftStepDeg(33);
    expect(shiftStepDeg()).toBe(15);
  });
});

describe("Units", () => {
  it("Metric reads a plain number as meters and offers 1:N scales", () => {
    const session = { length: "6" } as unknown as CalibrateSession;
    expect(lengthTyped(session)).toBe("6");
    calibrateUnits.units = "metric";
    expect(lengthTyped(session)).toBe("6 m");
    expect(lengthPlaceholder()).toBe("6, 250 cm or 20'");
    const labels = standardScales("metric").map((one) => one.label);
    expect(labels).toContain("1:100");
    const hundred = standardScales("metric").find((one) => one.label === "1:100")!;
    expect(nearestStandardScale(hundred.paperInPerWorldIn * 1.05, undefined, "half", "metric")?.label).toBe("1:100");
    expect(formatDrawingScale(hundred.paperInPerWorldIn)).toBe("1:100");
  });
});

it("the two choices are kept with the other tool settings, and a value Plot doesn't know is dropped", () => {
  const read = (more: object) => parseToolSettings({ ...more });
  expect(read({ shiftStepDeg: 45, units: "metric" })).toMatchObject({ shiftStepDeg: 45, units: "metric" });
  const odd = read({ shiftStepDeg: 7, units: "cubits" });
  expect(odd?.shiftStepDeg).toBeUndefined();
  expect(odd?.units).toBeUndefined();
});
