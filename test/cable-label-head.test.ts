import { describe, expect, it } from "vitest";
import { labelUnderRule } from "../src/document/typical-gen-input.ts";

// Control sweep 2 (2026-10-06): the Verkada bullet camera's wiring came from
// Schneider's Rock Center drawing, labelled with that job's building number
// ("310-Fyy-Czz"). Its cables were tagged 310-01-14 while every other camera
// read C-01-nn.
describe("a cable label head that is a number", () => {
  it("takes the Typical's rule, not Schneider's building number", () => {
    expect(labelUnderRule("310-Fyy-Czz", "C-yy-zz", [{ label: "310-Fyy-Czz" }])).toBe("C-yy-zz");
  });
  it("keeps a lettered head with the rule's tail", () => {
    expect(labelUnderRule("PA-yy-zz", "C-xx-yy", [{ label: "PA-yy-zz" }])).toBe("PA-xx-yy");
  });
});
