import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { blockFigureKey, figureSvg } from "../src/sheet/figures.ts";
import { searchAll } from "../src/sheet/block-search.ts";

// KAL-798, batch 3: Block tiles, Block search and the Pages a first Block adds (plot-ux-audit/tester-b.md).
describe("real-user audit, batch 3", () => {
  it("an equipment tile reads its own code, not AMP", () => {
    // The box's letters are drawn as paths, so the GW box differs from the AMP one.
    expect(blockFigureKey({ figure: "equipment", name: "GW" })).toBe("equipment@GW");
    expect(figureSvg(blockFigureKey({ figure: "equipment", name: "GW" }))).not.toBe(figureSvg(blockFigureKey({ figure: "equipment", name: "AMP" })));
    expect(blockFigureKey({ figure: "equipment", name: "Wireless lock gateway", symbol: "GW" })).toBe("equipment@GW");
    expect(blockFigureKey({ figure: "camera", name: "C" })).toBe("camera");
  });

  it("\"wireless\" finds no amplifier", () => {
    const document = createProject({ name: "Search", now: new Date("2026-11-17T00:00:00Z") });
    const names = searchAll({ document, query: "wireless", shownName: (block) => block.name }).filter((hit) => hit.kind === "block").map((hit) => hit.name);
    expect(names).not.toContain("AMP");
    expect(names).not.toContain("PA");
  });

  it("a dropped Block says which Pages it added", () => {
    expect(readFileSync("src/main.ts", "utf8")).toContain('` · added ${pagesAdded.length === 1 ? "Page" : "Pages"} ${pagesAdded.join(", ")} for it`');
  });
});
