import { describe, expect, it } from "vitest";
import { cableTypeByCode, defaultCableTypes } from "../src/document/cable-types.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { lensForProduct } from "../src/document/typical-gen/camera-lens.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { EDC_CAMERAS } from "../src/document/typical-gen/presets/camera-library.ts";
import { EDC_N12, EDC_N13, EDC_POLE_PTZ_LPR, EDC_Q3, EDC_S1, EDC_S2 } from "../src/document/typical-gen/presets/camera-pole-ptz-lpr.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";

/** Pole, PTZ and LPR camera typicals: docs/ui/build-v3/typical-gen/pole-ptz-lpr.md. */
const texts = (spec: TypicalSpec) => generateTypical(spec).drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : []));
const home = (spec: TypicalSpec) => spec.cables.find((c) => c.home && !c.from && c.plugTo)!;

describe("pole, PTZ and LPR typicals", () => {
  it("join the EDC library with unique codes", () => {
    expect(EDC_POLE_PTZ_LPR.map((s) => s.code)).toEqual(["N12", "N13", "Q3", "S1", "S2", "S3", "R17", "S4", "S5", "S6", "Q10"]);
    for (const s of EDC_POLE_PTZ_LPR) expect(EDC_CAMERAS).toContain(s);
    const codes = EDC_CAMERAS.map((s) => s.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("each one draws, with no collision or crossing, and passes the circuit checker", () => {
    for (const spec of EDC_POLE_PTZ_LPR) {
      const out = generateTypical(spec);
      expect(out.report.crossings, spec.code).toBe(0);
      expect(checkCircuit(spec).problems.map((p) => p.text), spec.code).toEqual([]);
      for (const p of spec.parts) for (const t of p.terminals) expect(t.role, `${spec.code} ${p.label} ${t.name}`).toBeDefined();
    }
  });

  it("copper poles run outdoor CAT6, A7, a row of the cable table", () => {
    const a7 = cableTypeByCode(defaultCableTypes(), "A7")!;
    expect(a7.installation).toContain("Outdoor");
    for (const spec of [EDC_N12, EDC_Q3]) {
      expect(home(spec).code).toBe("A7");
      expect(texts(spec)).toContain("A7");
    }
  });

  it("the fiber pole lands N1 on an Altronix NetWay outdoor PoE switch on its pole kit, with surge and ground", () => {
    expect(home(EDC_N13).code).toBe("N1");
    expect(home(EDC_N13).connector).toBe("lc");
    // The NetWay is its own outdoor box (Isaiah, 2026-10-02): no NEMA pole box round it.
    const boxes = EDC_N13.parts.filter((p) => p.role === "enclosure");
    expect(boxes.map((p) => p.keyText)).toEqual(["Altronix, Outdoor PoE Switch with PMK2 Pole Mount Kit, NetWaySP4BTWPX"]);
    expect(texts(EDC_N13).some((s) => /NEMA|Junction Box/.test(s))).toBe(false);
    const sw = EDC_N13.parts.find((p) => p.kind === "mediaConverter")!;
    const surge = EDC_N13.parts.find((p) => p.kind === "surgeProtector")!;
    expect([sw.within, surge.within]).toEqual([boxes[0]!.id, boxes[0]!.id]);
    // The NetWay has its own power supply (Isaiah, 2026-10-02): no separate supply, no F1.
    expect(EDC_N13.parts.some((p) => p.kind === "powerSupply")).toBe(false);
    expect(EDC_N13.cables.some((c) => c.code === "F1")).toBe(false);
    expect(EDC_N13.cables.some((c) => c.code === "GND" && c.home?.includes("Ground"))).toBe(true);
    expect(texts(EDC_N13)).toEqual(expect.arrayContaining(["N1", "PoE Switch", "SFP"]));
  });

  it("the PTZs are Schneider's pole and wall-arm pages with only the devices swapped", () => {
    expect(EDC_S1.scene).toBe("col-o2");
    expect(EDC_S2.scene).toBe("rc-p3");
    expect(EDC_S1.parts.map((p) => p.keyText).filter(Boolean)).toEqual(
      expect.arrayContaining(["Verkada, PTZ Camera, CP63-E", "Verkada, Pendant Cap (included with Camera)", "Verkada, Large Arm Mount, ACC-MNT-XLARM-1", "Verkada, Pole Mount, ACC-MNT-POLE-1"]),
    );
  });

  it("the LPR bullet sits at Verkada's 8 to 10 ft and says how to aim it", () => {
    const cam = EDC_Q3.parts.find((p) => p.id === "CAM")!;
    expect(cam.mount).toEqual({ heightIn: 108, ref: "floor" });
    const notes = EDC_Q3.notes!.paragraphs.join(" ");
    expect(notes).toContain("8 to 10 ft");
    expect(notes).toContain("30°");
  });

  it("every new camera has lens data", () => {
    expect(lensForProduct("Verkada CP63-E")).toMatchObject({ hfovDeg: [64, 2], hPixels: 3840 });
    expect(lensForProduct("Verkada CB63-TE")).toMatchObject({ hfovDeg: [48, 13], hPixels: 3840 });
  });
});
