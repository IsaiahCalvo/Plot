import { describe, expect, it } from "vitest";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { familyOfModel } from "../src/document/panel-layout/doors.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { panelJobDoc } from "./panel-job.ts";

/** ClickUp rebuild job 128 (Bethlehem Township schools): gap 1, a Brivo ACS6100 panel. */
describe("rebuild gap 128-1: Brivo ACS6100 panels", () => {
  it("knows Brivo by its Model words", () => {
    expect(familyOfModel("Brivo ACS6100")).toBe("brivo");
    expect(familyOfModel("ACS6100")).toBe("brivo");
  });

  it("sizes the chassis and door boards by door count, with the chassis supply and an Altronix lock supply", () => {
    const shape = (n: number) => {
      const b = panelJob(panelJobDoc(n, BUILTIN_A1, "Brivo ACS6100")).builds[0]!;
      return [b.family, b.enclosure!.model, b.boards.map((x) => x.product.model).join("+"), b.supplies.map((s) => `${s.tag}:${s.product.model}`).join(","), b.batteries.map((x) => x.ah).join("+")];
    };
    expect(shape(2)).toEqual(["brivo", "B-ACS6100R-EXP", "B-ACS6000-MBE", "LPS1-1-01:AL600ULACM,DPS1-1-01:B-ACS6100-PSB", "14+7+7"]);
    expect(shape(6).slice(1, 3)).toEqual(["B-ACS6100R-EXP", "B-ACS6000-MBE+B-ACS6100-DB+B-ACS6100-DB"]);
    expect(shape(8).slice(1, 3)).toEqual(["B-ACS6100L-EXP", "B-ACS6000-MBE+B-ACS6100-DB+B-ACS6100-DB+B-ACS6100-DB"]);
  });

  it("lands a Mercury door Typical on Brivo's own port words, and the BOM buys Brivo, not Mercury", () => {
    const doc = panelJobDoc(3, BUILTIN_A1, "Brivo ACS6100");
    const build = panelJob(doc).builds[0]!;
    const panel = terminationRows(build.landings[0]!).map((r) => r.panel).join(" | ");
    expect(panel).toMatch(/Door 1 D0/);
    expect(panel).not.toMatch(/DAT\/TR|VO\b/);
    const parts = bomSchedule(doc as never).groups.flatMap((g) => g.rows.map((r) => (r.cells as string[])[4]));
    expect(parts).toEqual(expect.arrayContaining(["B-ACS6000-MBE", "B-ACS6100-DB", "B-ACS6100-PSB"]));
    expect(parts.filter((p) => /LP1502|MR52|Trove/.test(p ?? ""))).toEqual([]);
  });
});
