import { describe, expect, it } from "vitest";
import { panelJob, powerBudget, landingWords } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { BUILTIN_A6, BUILTIN_A9 } from "../src/document/typicals-builtin-verkada.ts";
import { panelJobDoc } from "./panel-job.ts";
import { applyAction } from "../src/document/model.ts";

describe("panel layouts come from the job's doors", () => {
  it("lands four Verkada doors on one AC43, one door port each", () => {
    const job = panelJob(panelJobDoc(4));
    expect(job.builds).toHaveLength(1);
    const build = job.builds[0]!;
    expect(build.family).toBe("verkada");
    expect(build.boards.map((b) => b.product.model)).toEqual(["AC43"]);
    expect(build.landings.map((l) => l.port)).toEqual([1, 2, 3, 4]);
    expect(landingWords(job, build.landings[1]!.door.id)).toBe(`${build.panel.tag}, AC43 Position A, Door 2`);
    expect(job.types.map((t) => t.letter)).toEqual(["A"]);
  });

  it("finds the shared 12V AUX output overloaded by four REX sensors on a typed AC42", () => {
    const job = panelJob(panelJobDoc(4, BUILTIN_A6, "AC42"));
    const texts = job.findings.map((f) => f.text);
    expect(texts.some((t) => /^Overload: .*12V AUX output feeds 4 devices, 260 mA in all/.test(t))).toBe(true);
  });

  it("never overloads Plot's own AC43: the fourth sensor takes its door's reader port (bughunt 13, Left 2)", () => {
    const job = panelJob(panelJobDoc(4));
    expect(job.findings.filter((f) => f.kind === "overload")).toEqual([]);
    const build = job.builds[0]!;
    expect(build.landings.map((l) => l.rexPower ?? "")).toEqual(["", "", "", "reader"]);
    const aux = powerBudget(build).find((r) => r.aux);
    expect([aux?.supply, aux?.totalMa, aux?.capacityMa]).toEqual(["AC43 (Position A) 12 V AUX", 195, 250]);
  });

  it("moves to two AC43s past four doors, an AC62 past eight, and a typed AC42 runs out of ports", () => {
    expect(panelJob(panelJobDoc(6)).builds[0]!.boards.map((b) => `${b.product.model} ${b.position}`)).toEqual(["AC43 A", "AC43 B"]);
    expect(panelJob(panelJobDoc(9)).builds[0]!.boards.map((b) => b.product.model)).toEqual(["AC62"]);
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
    // Schneider's names: LPS1-1-01 for ACP-1-01's lock supply (Columbia SEC-J01 rule XX#-YY-ZZ).
    const sfx = build.panel.tag.replace(/^ACP-/, "");
    expect(rows.map((r) => r.supply)).toEqual([`LPS1-${sfx}`, `DPS1-${sfx}`]);
    expect(rows[1]!.totalMa).toBeGreaterThan(0);
  });

  it("flags a Verkada typical landed on a Mercury panel", () => {
    const job = panelJob(panelJobDoc(2, BUILTIN_A6, "LP1502"));
    expect(job.findings.some((f) => /^Wrong landing: .* lands on A, and the Mercury LP1502 reader port has no A/.test(f.text))).toBe(true);
  });
});

describe("Section H lays itself out", () => {
  it("adds one Sheet per Panel Type, and a Board Schedule Sheet when it does not share G01", async () => {
    const { panelSheetColumn } = await import("../src/document/panel-sheets.ts");
    const { typicalSheetOf } = await import("../src/document/detail-sheets.ts");
    const doc = panelJobDoc(4);
    const h = doc.sections.find((s) => s.letter === "H")!;
    expect(h.sheets.map((s) => s.titleBlock.drawingTitle)).toEqual(["Panel Type A Layout Details"]);
    // The Board Schedule sits under the Enclosure Schedule on G01 while both fit (panel-sheets.ts); alone, it leads H.
    const own = applyAction({ document: doc, action: { type: "setScheduleAlone", kind: "board", alone: true } });
    expect(own.sections.find((s) => s.letter === "H")!.sheets.map((s) => s.titleBlock.drawingTitle)).toEqual(["Access Control Board Schedule", "Panel Type A Layout Details"]);
    expect(h.title).toBe("Panel Layouts");
    for (const sheet of h.sheets) {
      const column = panelSheetColumn(doc, sheet, (id) => typicalSheetOf(doc, id));
      expect(column?.drawing.prims.length).toBeGreaterThan(20);
    }
  });
});

describe("panel layouts hold up to mistakes", () => {
  const act = (document: Parameters<typeof applyAction>[0]["document"], action: Parameters<typeof applyAction>[0]["action"]) => applyAction({ document, action });

  it("says so when a door's Panel field names no ACP", () => {
    let doc = panelJobDoc(2);
    const reader = doc.devices.find((d) => d.name.startsWith("CR"))!;
    doc = act(doc, { type: "editScheduleField", deviceId: reader.id, field: "panel", value: "ACP-9-99" });
    const job = panelJob(doc);
    expect(job.findings[0]!.text).toBe(`No panel: ${reader.name}'s Panel field says ACP-9-99, and no ACP has that tag. Fix the tag, or clear the field to use the nearest ACP.`);
    expect(job.builds[0]!.landings).toHaveLength(1);
  });

  it("gives two panels with the same parts one Panel Type, typical for both", () => {
    let doc = panelJobDoc(2);
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-acp", xIn: 20, yIn: 1 });
    const second = doc.devices.at(-1)!;
    const last = doc.devices.filter((d) => d.name.startsWith("CR")).at(-1)!;
    doc = act(doc, { type: "editScheduleField", deviceId: last.id, field: "panel", value: second.name });
    const job = panelJob(doc);
    expect(job.types).toHaveLength(1);
    expect(job.types[0]!.builds.map((b) => b.panel.tag)).toEqual(["ACP-1-01", second.name]);
    const h = doc.sections.find((s) => s.letter === "H")!;
    expect(h.sheets.map((s) => s.titleBlock.drawingTitle)).toEqual(["Panel Type A Layout Details"]);
  });

  it("drops Section H when the last ACP goes, and issues its pages in the PDF", async () => {
    const { renderIssuePdf } = await import("../src/document/print.ts");
    const { inspectIssuePdf } = await import("../src/document/pdf-write.ts");
    let doc = panelJobDoc(3, BUILTIN_A1);
    const bytes = await renderIssuePdf(doc);
    const sheets = doc.sections.flatMap((s) => s.sheets).length;
    expect(inspectIssuePdf(bytes).pageCount).toBe(sheets);
    const acp = doc.devices.find((d) => d.name.startsWith("ACP"))!;
    doc = act(doc, { type: "deleteDevice", deviceId: acp.id });
    expect(doc.sections.find((s) => s.letter === "H")!.sheets).toEqual([]);
  });

  it("counts a TD53 intercom door as its own controller: no AC12, no AC43 or AC62 port (EDC's ClickUp jobs, 2026-10-02)", () => {
    const doc = panelJobDoc(3, BUILTIN_A9);
    const job = panelJob(doc);
    const build = job.builds[0]!;
    expect(build.boards).toEqual([]);
    expect(build.landings).toEqual([]);
    expect(build.ownController).toHaveLength(3);
    expect(checkPanel(build).filter((f) => f.kind === "port")).toEqual([]);
    expect(landingWords(job, job.doors[0]!.id)).toBe(`${build.panel.tag}, the intercom is its own controller`);
  });

  it("defaults lock power to the Altronix AL600ULACM and takes LifeSafety Power when the Model names it", () => {
    const altronix = panelJob(panelJobDoc(5, BUILTIN_A1)).builds[0]!;
    expect(altronix.supplies.filter((s) => s.role === "lock").map((s) => s.product.model)).toEqual(["AL600ULACM"]);
    expect(altronix.enclosure?.model).toBe("Trove2M2");
    const lsp = panelJob(panelJobDoc(5, BUILTIN_A1, "LP1502 FPO")).builds[0]!;
    expect(lsp.family).toBe("mercury");
    expect(lsp.supplies.map((s) => s.product.model)).toEqual(["FPO250-M8", "FPO150-D8P"]);
    expect(lsp.enclosure?.model).toBe("E8M2");
  });
});
