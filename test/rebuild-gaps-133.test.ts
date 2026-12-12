import { describe, expect, it } from "vitest";
import { leadPart } from "../src/document/set-schedules/bom.ts";

/** ClickUp rebuild job 133 (OneKey Highland): a K1 copied with the faceplate as key 1 led its BOM rows with the faceplate. */
describe("rebuild gap 133: BOM lead row", () => {
  const typical = (faceplateFirst: boolean) => {
    const fp = { id: "FP", kind: "other", label: "Faceplate", keyText: "Leviton, QuickPort Single-Gang Faceplate, 1-Port, 41080-1WP", terminals: [] };
    const dev = { id: "DEV", kind: "other", label: "Tenant Station", keyText: "Aiphone, IXG Series Tenant Station, IXG-2C7", terminals: [] };
    const parts = faceplateFirst ? [fp, dev] : [dev, fp];
    return {
      id: "t", code: "K1", kind: "intercom",
      parts: parts.map((p, i) => ({ key: i + 1, description: p.label, maker: p.id === "FP" ? "Leviton" : "Aiphone", partNumber: p.id === "FP" ? "41080-1WP" : "IXG-2C7", byOthers: false })),
      wiring: { parts, cables: [], context: { kind: "net" } },
    } as never;
  };
  it("leads with the station, whichever key it has", () => {
    expect(leadPart(typical(true))?.partNumber).toBe("IXG-2C7");
    expect(leadPart(typical(false))?.partNumber).toBe("IXG-2C7");
  });
});
