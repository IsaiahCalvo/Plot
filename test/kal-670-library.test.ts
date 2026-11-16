// KAL-670: what blind tests 03 (Del Campo, i-PRO), 04 (Amity, LENS-3) and 05 (NWR7, LENSSPKR2) found Plot lacked.
import { describe, expect, it } from "vitest";
import { catalogProduct } from "../src/document/typical-gen/presets/camera-swap.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { IPRO_CAMERA_BLOCK_IDS, defaultStencil } from "../src/document/device.ts";
import { IPRO_CAMERA_BLOCKS } from "../src/document/typicals-builtin-cameras.ts";
import { findBlockRef } from "../src/agent/refs.ts";

describe("i-PRO WV-S4576LA and WV-S32402-F2L (blind test 03)", () => {
  it("knows the S32402-F2L as an indoor compact dome with its data sheet power and lens", () => {
    const cam = catalogProduct("WV-S32402-F2L")!;
    expect(cam.power).toBe("802.3af Class 0, 8.6 W");
    expect(cam.exterior ?? false).toBe(false);
    expect(lensForModel("i-PRO WV-S32402-F2L")).toBeTruthy();
    expect(catalogProduct("WV-QJB502A-W")?.what).toBe("Base Bracket");
  });

  it("gives each a Block whose Typical draws that camera", () => {
    for (const model of ["WV-S4576LA", "WV-S32402-F2L"]) {
      const block = IPRO_CAMERA_BLOCK_IDS.find(([, m]) => m === model);
      expect(block, model).toBeTruthy();
      const typical = IPRO_CAMERA_BLOCKS.find((b) => b.model === model)!;
      expect(typical.blockId).toBe(block![0]);
      expect(typical.spec.parts.find((p) => p.id === "CAM")?.keyText ?? "").toContain(model);
    }
  });

  it("hangs the S32402-F2L from an indoor ceiling on its QJB502A-W, with no surge protector", () => {
    const spec = IPRO_CAMERA_BLOCKS.find((b) => b.model === "WV-S32402-F2L")!.spec;
    expect(spec.code).toBe("N40");
    const views = (spec.context as { views?: { mount: string; exterior?: boolean }[] }).views ?? [];
    expect(views.map((v) => v.mount)).toEqual(["surface"]);
    expect(views.some((v) => v.exterior)).toBe(false);
    expect(spec.parts.map((p) => p.keyText ?? "").join(" ")).toContain("WV-QJB502A-W");
    expect(JSON.stringify(spec.parts)).not.toMatch(/ditek|surge/i);
  });

  it("finds an i-PRO or Hanwha Block by its bare model, as a Verkada one", () => {
    const document = { stencil: defaultStencil() } as Parameters<typeof findBlockRef>[0];
    expect(findBlockRef(document, "WV-S32402-F2L").name).toBe("i-PRO WV-S32402-F2L");
    expect(findBlockRef(document, "wv-s4576la").name).toBe("i-PRO WV-S4576LA");
    expect(findBlockRef(document, "WV-S4576L").name).toBe("i-PRO WV-S4576L");
    expect(findBlockRef(document, "QNV-C8083R").name).toBe("Hanwha QNV-C8083R");
    expect(findBlockRef(document, "CD53").name).toBe("Verkada CD53");
  });
});
