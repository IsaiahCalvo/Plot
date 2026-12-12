import { describe, expect, it } from "vitest";
import { applyWiringEdit } from "../src/document/typical-wiring-edit.ts";
import { DOOR_VERKADA_INTERCOM, VERKADA_TD53 } from "../src/document/typical-gen/presets/door-verkada-intercom.ts";
import { withWallMount } from "../src/document/typical-gen/intercom-mount.ts";

const ic = (spec: typeof DOOR_VERKADA_INTERCOM) => spec.parts.find((part) => part.id === "IC")!;

describe("a Verkada intercom mounts semi-flush or on its surface box", () => {
  it("draws A9's TD53 semi-flush at the A&E drawing's depth", () => {
    expect(VERKADA_TD53.wallMount).toBe("semiFlush");
    // 23.2 mm out from the wall, 37.2 mm overall.
    expect(VERKADA_TD53.size.d).toBe(0.91);
    expect(VERKADA_TD53.keyText).toBe("Video Intercom with Built-in Card Reader, Verkada TD53, semi-flush in a double-gang back box, 1.46 in deep, 0.91 in out from the wall");
  });

  it("moves to the surface box and back, its depth and key words with it", () => {
    const surface = applyWiringEdit(DOOR_VERKADA_INTERCOM, { op: "setWallMount", part: "IC", mount: "surface" });
    expect(ic(surface).size.d).toBe(1.86);
    expect(ic(surface).keyText).toBe("Video Intercom with Built-in Card Reader, Verkada TD53, on its surface box, 1.86 in out from the wall");
    const back = applyWiringEdit(surface, { op: "setWallMount", part: "IC", mount: "semiFlush" });
    expect(ic(back)).toEqual(ic(DOOR_VERKADA_INTERCOM));
    // The same choice twice changes nothing.
    expect(applyWiringEdit(DOOR_VERKADA_INTERCOM, { op: "setWallMount", part: "IC", mount: "semiFlush" })).toBe(DOOR_VERKADA_INTERCOM);
  });

  it("knows the TD63's own depths", () => {
    const td63 = withWallMount({ ...VERKADA_TD53, productId: "Verkada TD63", keyText: "Video Intercom with Keypad, Verkada TD63" }, "semiFlush")!;
    expect(td63.size.d).toBe(1.35);
    expect(td63.keyText).toBe("Video Intercom with Keypad, Verkada TD63, semi-flush in a double-gang back box, 1.35 in out from the wall");
  });

  it("refuses a part with no choice, in plain words", () => {
    expect(() => applyWiringEdit(DOOR_VERKADA_INTERCOM, { op: "setWallMount", part: "REX", mount: "surface" })).toThrow(/has no surface or semi-flush choice/);
  });
});
