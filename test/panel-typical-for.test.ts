import { describe, expect, it } from "vitest";
import { typicalFor } from "../src/document/panel-layout/pages.ts";

describe("a panel type's Typical for line", () => {
  it("says a run of panels in one room as its first and last", () => {
    const panels = Array.from({ length: 23 }, (_, i) => ({ tag: `ACP-1-${String(i + 1).padStart(2, "0")}`, room: "MDF (I.T./Phone 106)" }));
    expect(typicalFor(panels)).toEqual(["ACP-1-01 to ACP-1-23 in MDF (I.T./Phone 106)"]);
  });
  it("keeps two panels, gaps and rooms apart", () => {
    expect(typicalFor([{ tag: "ACP-1-01", room: "MDF" }, { tag: "ACP-1-02", room: "MDF" }, { tag: "ACP-1-05", room: "MDF" }, { tag: "ACP-2-01", room: "IDF 2" }, { tag: "ACP-3-01" }])).toEqual([
      "ACP-1-01, ACP-1-02, ACP-1-05 in MDF",
      "ACP-2-01 in IDF 2",
      "ACP-3-01",
    ]);
  });
});
