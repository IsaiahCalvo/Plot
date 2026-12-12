import { describe, expect, it } from "vitest";
import { IPRO_MR16IN, IPRO_MR52, IPRO_TROVE2_KIT } from "../src/document/panel-layout/catalog.ts";
import { boardByModel } from "../src/document/panel-layout/hand.ts";
import { productNamedIn } from "../src/document/systems/products.ts";
import { lensForProduct, lensRange } from "../src/document/typical-gen/camera-lens.ts";

/** Round 2 of the Nov 10 content check (clickup-rebuilds/audit-nov9/content-check.md, "Code faults, round 2"). */
describe("round 2 library gaps", () => {
  it("buys the i-PRO Series 3 boards and the Trove2 kit by the codes EDC's calculators order", () => {
    expect(IPRO_MR52.orderAs).toBe("MC-MR52-S3B");
    expect(IPRO_MR16IN.orderAs).toBe("MC-MR16IN-S3");
    expect(IPRO_TROVE2_KIT.model).toBe("MC-T2MK7F8MC");
  });

  it("keeps the short board names a saved job holds", () => {
    expect(IPRO_MR52.model).toBe("MC-MR52");
    expect(boardByModel("ipro", "MR52")).toBe(IPRO_MR52);
    expect(boardByModel("ipro", "MC-MR16IN")).toBe(IPRO_MR16IN);
  });

  it("names EDC as the maker of its LENSSPKR8 stock speaker", () => {
    expect(productNamedIn("LENSSPKR8")).toMatchObject({ maker: "Eastern DataComm", description: "Angled Metal Wall Speaker with Volume Control" });
  });

  it("has lens figures for the CR63-E, by its model and by its order SKU", () => {
    for (const name of ["Verkada CR63-E", "Verkada CR63-512E-HW"]) {
      const lens = lensForProduct(name);
      expect(lens, name).not.toBeNull();
      expect(lensRange(lens!)).toEqual({ wide: 109, tele: 49 });
    }
  });
});
