import { describe, expect, it } from "vitest";
import { panelJob, powerBudget, landingWords } from "../src/document/panel-layout/index.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { BUILTIN_A6 } from "../src/document/typicals-builtin-verkada.ts";
import { panelJobDoc } from "./panel-job.ts";

describe("panel layouts come from the job's doors", () => {
  it("lands four Verkada doors on one AC42, one door port each", () => {
    const job = panelJob(panelJobDoc(4));
    expect(job.builds).toHaveLength(1);
    const build = job.builds[0]!;
    expect(build.family).toBe("verkada");
    expect(build.boards.map((b) => b.product.model)).toEqual(["AC42"]);
    expect(build.landings.map((l) => l.port)).toEqual([1, 2, 3, 4]);
    expect(landingWords(job, build.landings[1]!.door.id)).toBe(`${build.panel.tag}, AC42 Position A, Door 2`);
    expect(job.types.map((t) => t.letter)).toEqual(["A"]);
  });

  it("finds the shared 12V AUX output overloaded by four REX sensors", () => {
    const job = panelJob(panelJobDoc(4));
    const texts = job.findings.map((f) => f.text);
    expect(texts.some((t) => /^Overload: .*12V AUX output feeds 4 devices, 260 mA in all/.test(t))).toBe(true);
  });

  it("moves to an AC62 past four doors, and a typed AC42 runs out of ports", () => {
    expect(panelJob(panelJobDoc(6)).builds[0]!.boards.map((b) => b.product.model)).toEqual(["AC62"]);
    const fixed = panelJob(panelJobDoc(6, BUILTIN_A6, "AC42"));
    expect(fixed.findings.some((f) => /^No port: 2 doors/.test(f.text))).toBe(true);
  });

  it("gives Mercury doors boards, a lock supply and a board supply, with a budget", () => {
    const job = panelJob(panelJobDoc(5, BUILTIN_A1));
    const build = job.builds[0]!;
    expect(build.family).toBe("mercury");
    expect(build.boards.map((b) => b.product.model)).toEqual(["LP1502", "MR52", "MR52"]);
    expect(build.supplies.map((s) => s.product.model)).toEqual(["AL600ULACM", "AL400ULPD8"]);
    expect(build.landings.every((l) => l.lockOutput !== null)).toBe(true);
    const rows = powerBudget(build);
    expect(rows.map((r) => r.supply)).toEqual([`LPS1-${build.panel.tag}`, `DPS1-${build.panel.tag}`]);
    expect(rows[1]!.totalMa).toBeGreaterThan(0);
  });

  it("flags a Verkada typical landed on a Mercury panel", () => {
    const job = panelJob(panelJobDoc(2, BUILTIN_A6, "LP1502"));
    expect(job.findings.some((f) => /^Wrong landing: .* lands on A, and the Mercury LP1502 reader port has no A/.test(f.text))).toBe(true);
  });
});

describe("Section H lays itself out", () => {
  it("adds a Board Schedule Sheet and one Sheet per Panel Type", async () => {
    const { panelSheetColumn } = await import("../src/document/panel-sheets.ts");
    const { typicalSheetOf } = await import("../src/document/detail-sheets.ts");
    const doc = panelJobDoc(4);
    const h = doc.sections.find((s) => s.letter === "H")!;
    expect(h.sheets.map((s) => s.titleBlock.drawingTitle)).toEqual(["Access Control Board Schedule", "Panel Type A Layout Details"]);
    expect(h.title).toBe("Panel Layouts");
    for (const sheet of h.sheets) {
      const column = panelSheetColumn(doc, sheet, (id) => typicalSheetOf(doc, id));
      expect(column?.drawing.prims.length).toBeGreaterThan(20);
    }
  });
});
