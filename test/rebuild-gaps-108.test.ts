import { describe, expect, it } from "vitest";
import { defaultCableTypes } from "../src/document/cable-types.ts";

/** ClickUp rebuild job 108 (Riverdale board room AV) gap 2: HDMI and HDBaseT runs had no cable code, so no schedule row and no BOM line. */
describe("rebuild gap 108-2: AV cable codes", () => {
  it("ships K2 active optical HDMI and K3 shielded CAT6 HDBaseT", () => {
    const byCode = new Map(defaultCableTypes().map((type) => [type.code, type] as const));
    expect(byCode.get("K2")?.description).toBe("HDMI, Active Optical (AOC)");
    expect(byCode.get("K3")?.description).toMatch(/CAT 6.*Shielded/);
  });
});

describe("rebuild gap 108-2: a job made before K2 shipped", () => {
  it("names the standard code and how to add it", async () => {
    const { parseCableText } = await import("../src/document/device-links.ts");
    const old = defaultCableTypes().filter((type) => type.code !== "K2");
    expect(() => parseCableText("A1,K2", old)).toThrow(/Plot's standard K2 is HDMI Video.*plot cable add <job> --code K2/);
    expect(() => parseCableText("ZZ9", old)).toThrow(/^Cable ZZ9 is not in this Project's Cable Types$/);
  });
});
