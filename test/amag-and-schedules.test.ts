import { describe, expect, it } from "vitest";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { addressText, boardRows, distributionRows, supplyRows } from "../src/document/panel-layout/schedules.ts";
import { panelPages, panelPageDrawing } from "../src/document/panel-layout/pages.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { panelJobDoc } from "./panel-job.ts";

const detail = () => "Panel Type A";

describe("AMAG panels, copied from Columbia and 550 Madison", () => {
  it("sizes the cabinet and boards by door count, from AMAG's datasheet mixes", () => {
    const shape = (n: number) => {
      const b = panelJob(panelJobDoc(n, BUILTIN_A1, "AMAG")).builds[0]!;
      return [b.enclosure!.model, b.boards.map((x) => x.product.model).join("+"), b.supplies.map((s) => `${s.tag}:${s.product.model}`).join(",")];
    };
    expect(shape(3)).toEqual(["MN-CAB3A", "M2150-4DBC+M2150-AC8/4", "CPS1a-1-01:MN-PSU-KIT,LPS1-1-01:AL600ULACM"]);
    expect(shape(6).slice(0, 2)).toEqual(["MN-CAB3A", "M2150-8DBC+M2150-AC8/4"]);
    expect(shape(10).slice(0, 2)).toEqual(["MN-CAB4A", "M2150-8DBC+M2150-AC8/4+M2150-4DC"]);
    expect(shape(14)).toEqual(["MN-CAB5", "M2150-8DBC+M2150-AC8/4+M2150-8DC", "CPS1a-1-01:MN-PSU-6,LPS1-1-01:AL600ULACM,LPS2-1-01:AL600ULACM"]);
  });

  it("names boards SC, IM and RM, lands doors on DR and EX, and draws the layout", () => {
    const job = panelJob(panelJobDoc(10, BUILTIN_A1, "AMAG"));
    const b = job.builds[0]!;
    expect(boardRows([b], detail).map((r) => [r[2], r[5], r[6], r[7]])).toEqual([["SC1-1-01", "CPS1a-1-01", "1", "N/A"], ["IM1-1-01", "SC1-1-01", "N/A", "N/A"], ["RM1-1-01", "CPS1a-1-01", "2", "5 (link center and right pins)"]]);
    expect(b.landings.map((l) => `${l.board!.position}${l.port}`).slice(7, 10)).toEqual(["A8", "B1", "B2"]);
    const rows = terminationRows(b.landings[0]!).map((r) => r.panel).join(" | ");
    expect(rows).toMatch(/Door 1 DR\+/);
    expect(rows).toMatch(/Door 1 EX\+/);
    const page = panelPages(job, () => null, 23).find((p) => p.kind === "type")!;
    const words = panelPageDrawing(job, page, 34, 23, () => null).prims.flatMap((p) => (p.t === "text" ? [p.s] : []));
    expect(words).toContain("SC1-1-01");
    expect(words.join(" ")).toMatch(/MN-CAB4A/);
  });
});

describe("H01 is Schneider's three schedules, with fire alarm and DIP switches", () => {
  it("writes MR52 addresses as the S1 to S5 switches print them", () => {
    expect([addressText(1, 5), addressText(3, 5), addressText(0, 5)]).toEqual(["1 (S1 ON)", "3 (S1, S2 ON)", "0 (all OFF)"]);
    const b = panelJob(panelJobDoc(5, BUILTIN_A1)).builds[0]!;
    expect(boardRows([b], detail).map((r) => [r[2], r[3], r[7]])).toEqual([["SC1-1-01", "Mercury LP1502", "N/A"], ["RM1-1-01", "Mercury MR52", "1 (S1 ON)"], ["RM2-1-01", "Mercury MR52", "2 (S2 ON)"]]);
  });

  it("marks the Altronix lock supply's fire alarm tie-in and sets the ACM8 switches for the outputs used", () => {
    const b = panelJob(panelJobDoc(5, BUILTIN_A1)).builds[0]!;
    expect(supplyRows([b], detail).map((r) => [r[1], r[2], r[3], r[6], r[7]])).toEqual([
      ["LPS-1-01", "LPS1-1-01", "Altronix AL600ULXB", "No (on ACM8)", "SW1 ON (12 VDC)"],
      ["DPS-1-01", "DPS1-1-01", "Altronix AL400ULXB2", "No", "SW1 ON (12 VDC)"],
    ]);
    expect(distributionRows([b], detail).map((r) => [r[2], r[3], r[6], r[7]])).toEqual([
      ["LPS1-1-01-PDB1", "Altronix ACM8", "Yes", "SW1-SW5 OFF (drop on fire alarm), rest ON; FACP jumper intact (dry contact)"],
      ["DPS1-1-01-PDB1", "Altronix PD8UL", "No", "N/A"],
    ]);
  });

  it("gives each Verkada controller its own FAI row", () => {
    const b = panelJob(panelJobDoc(3)).builds[0]!;
    expect(supplyRows([b], detail).map((r) => [r[2], r[6], r[7]])).toEqual([["SC1-1-01 (built in)", "Yes, FAI", "Door voltage switches: 12VDC"]]);
  });
});
