import { describe, expect, it } from "vitest";
import { VERKADA_BOARD_ART } from "../src/document/panel-layout/verkada-board-art.ts";
import { boardPrims, boardTerminal } from "../src/document/panel-layout/board-art.ts";
import { VERKADA_AC12, VERKADA_AC42, VERKADA_AC62 } from "../src/document/panel-layout/catalog.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { panelJobDoc } from "./panel-job.ts";

describe("Verkada board fronts", () => {
  it("name a screw for every door port terminal on every door", () => {
    for (const board of [VERKADA_AC12, VERKADA_AC42, VERKADA_AC62]) {
      const art = VERKADA_BOARD_ART[board.model as "AC12" | "AC42" | "AC62"];
      for (let n = 1; n <= board.doors; n += 1) {
        for (const word of board.port) {
          // The AC12's one door has no REX2 on its door block: its REX2 is in the AUX block, named Door 1 REX2 all the same.
          expect(art.terminals[`Door ${n} ${word}`], `${board.model} Door ${n} ${word}`).toBeDefined();
        }
      }
      expect(art.terminals["12V+ (AUX; AC12: 12V Out +)"], board.model).toBeDefined();
    }
  });

  it("sit inside the board, with no Verkada logo left in the art", () => {
    for (const art of Object.values(VERKADA_BOARD_ART)) {
      for (const [x, y] of Object.values(art.terminals)) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(art.size[0]);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(art.size[1]);
      }
      expect(boardPrims(art, 0, 0, 1).length).toBeGreaterThan(1);
    }
  });

  it("find every panel landing of four A6 doors on an AC43 (drawn with the AC42 front)", () => {
    const build = panelJob(panelJobDoc(4)).builds[0]!;
    expect(build.boards[0]!.product.model).toMatch(/AC4[23]/);
    const art = VERKADA_BOARD_ART.AC42;
    const panels = build.landings.flatMap((l) => terminationRows(l).map((r) => r.panel)).filter((p) => p !== "Spare" && p !== "Not landed");
    expect(panels.length).toBeGreaterThan(30);
    for (const p of panels) expect(boardTerminal(art, p, 0, 0, 1), p).not.toBeNull();
  });
});
