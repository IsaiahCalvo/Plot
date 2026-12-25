// ClickUp rebuild gaps, Nov 14: Schweid & Sons (hub job 101, owner cameras) and North Plainfield DPW (job 102, i-PRO 4K).
import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { catalogProduct } from "../src/document/typical-gen/presets/camera-swap.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { GEAR } from "../src/document/wall-fields/catalog.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { EDC_N33, EDC_N34, EDC_Q11, EDC_Q12, EDC_R20 } from "../src/document/typical-gen/presets/camera-library.ts";

describe("Schweid & Sons and North Plainfield DPW (hub jobs 101, 102)", () => {
  it("has N33, a camera the owner furnishes: drawn, keyed, and bought by no one (job 101 gap 1)", () => {
    const n33 = builtinTypicalsLibrary().typicals.find((typical) => typical.library?.id === "lib-camera-ofe-n33")!;
    expect(n33.parts.find((row) => row.key === 1)).toMatchObject({ description: "Camera, Owner Furnished, Model by Owner", byOthers: true });
  });

  it("knows the 2026 i-PRO 4K cameras, their lenses, Typicals N34, Q11, Q12, R20, and the RL-1 rack NVR (job 102 gaps 1, 2)", () => {
    for (const model of ["WV-S8574L", "WV-S15700-V2LN", "WV-S15701-Z3L", "WV-S25700-V2LN"]) {
      expect(catalogProduct(model)?.model, model).toBe(model);
      expect(lensForModel(`i-PRO ${model}`), model).toBeTruthy();
    }
    for (const spec of [EDC_N33, EDC_N34, EDC_Q11, EDC_Q12, EDC_R20]) {
      expect(generateTypical(spec).report.crossings, spec.code).toBe(0);
      expect(checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text), spec.code).toEqual([]);
    }
    const codes = builtinTypicalsLibrary().typicals.map((typical) => `${typical.family}${typical.number}`);
    for (const code of ["N33", "N34", "Q11", "Q12", "R20"]) expect(codes).toContain(code);
    expect(GEAR.NVRRL?.partNumber).toBe("NVR-RL-1-48TB-V8");
  });
});
