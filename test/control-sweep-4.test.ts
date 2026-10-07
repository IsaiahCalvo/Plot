// Control sweep 4: what the sweep found wrong, each with its test.
import { describe, expect, it } from "vitest";
import { many, plural } from "../src/document/tables/spec.ts";
import { tableImportSummary } from "../src/document/tables/excel.ts";

describe("control sweep 4", () => {
  it("counts the Demolition List's rows as Devices to remove, not Device to removes", () => {
    expect(plural(0, "Device to remove")).toBe("0 Devices to remove");
    expect(plural(1, "Device to remove")).toBe("1 Device to remove");
    expect(plural(2, "camera")).toBe("2 cameras");
    expect(many("Device to remove")).toBe("Devices to remove");
    const said = tableImportSummary({ changed: [{}, {}], cells: 3, kept: 0, notImported: [] } as never, "Device to remove");
    expect(said).toContain("on 2 Devices to remove.");
  });
});
