// Bughunt 13, the Left list (docs/ui/build-v4/BUGHUNT-13.md).
import { applyAction, type PlotAction } from "../src/document/model.ts";
import { describe, expect, it } from "vitest";
import { panelJob, powerBudget } from "../src/document/panel-layout/index.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { panelNotes } from "../src/document/panel-layout/notes.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { moveToSheetWords } from "../src/sheet/move-to-sheet-ui.ts";
import { otherFileName } from "../src/shell/open-file-name.ts";
import { BUILTIN_A6 } from "../src/document/typicals-builtin-verkada.ts";
import { panelJobDoc } from "./panel-job.ts";

const sensorRow = (rows: ReturnType<typeof terminationRows>) => rows.filter((r) => r.cable.includes("L2") && /Red|Black/.test(r.color)).map((r) => r.panel);

describe("bughunt 13, Left", () => {
  it("2: eight A6 doors on two AC43s overload no 12 V AUX; each Door 4 sensor takes its reader port", () => {
    const job = panelJob(panelJobDoc(8));
    const build = job.builds[0]!;
    expect(build.boards.map((b) => b.product.model)).toEqual(["AC43", "AC43"]);
    expect(job.findings.filter((f) => f.kind === "overload")).toEqual([]);
    const moved = build.landings.filter((l) => l.rexPower === "reader");
    expect(moved.map((l) => `${l.board!.position}${l.port}`)).toEqual(["A4", "B4"]);
    expect(sensorRow(terminationRows(moved[0]!))).toEqual(["Door 4 +", "Door 4 −"]);
    const aux = powerBudget(build).filter((r) => r.aux).map((r) => `${r.supply} ${r.totalMa}/${r.capacityMa}`);
    expect(aux).toEqual(["AC43 (Position A) 12 V AUX 195/250", "AC43 (Position B) 12 V AUX 195/250"]);
    expect(panelNotes(build).some((n) => /The motion sensors at doors .* take 12 V from their own door's reader \+ and −, which give 600 mA/.test(n))).toBe(true);
  });

  it("2: sixteen A6 doors on an AC62 put the sixteenth sensor on AUX2", () => {
    const job = panelJob(panelJobDoc(16));
    const build = job.builds[0]!;
    expect(job.findings.filter((f) => f.kind === "overload")).toEqual([]);
    const moved = build.landings.filter((l) => l.rexPower);
    expect(moved.map((l) => `${l.port} ${l.rexPower}`)).toEqual(["16 aux2"]);
    expect(sensorRow(terminationRows(moved[0]!))).toEqual(["12V+ (AUX2)", "12V− (AUX2)"]);
  });

  it("2: a typed AC42 with four A6 doors still warns: its reader port gives 250 mA", () => {
    const job = panelJob(panelJobDoc(4, BUILTIN_A6, "AC42"));
    expect(job.builds[0]!.landings.some((l) => l.rexPower)).toBe(false);
    expect(job.findings.some((f) => /12V AUX output feeds 4 devices, 260 mA/.test(f.text))).toBe(true);
  });

  it("1: Move to Sheet onto another floor says the tag and closet stay, and offers Renumber", () => {
    expect(moveToSheetWords(["C-1-03"], [1], "B03", 2, true).renumber).toBe(false);
    expect(moveToSheetWords(["C-1-03"], [1], "B03", 2)).toEqual({ text: "Moved C-1-03 to B03 (floor 2). It keeps its floor 1 tag and closet until you renumber it.", renumber: true });
    expect(moveToSheetWords(["C-1-03", "C-1-04"], [1, 1], "B03", 2).text).toBe("Moved 2 Blocks to B03 (floor 2). They keep their floor 1 tags and closets until you renumber them.");
    expect(moveToSheetWords(["C-1-03"], [1], "B04", 1)).toEqual({ text: "Moved C-1-03 to B04. Its tag, IP and cable stay.", renumber: false });
  });

  it("4: the header names the open file when it is not the project name", () => {
    expect(otherFileName("Pine Hill High School", "Pine Hill High School.plt")).toBe("");
    expect(otherFileName("Pine Hill High School", "Pine Hill Copy.plt")).toBe("Pine Hill Copy.plt");
    expect(otherFileName("Pine Hill", null)).toBe("");
  });

  it("5: a plan Sheet with Devices and no floor plan warns at Issue", () => {
    const doc = panelJobDoc(2);
    const warn = setWarnings(doc).find((w) => w.kind === "noPlan");
    expect(warn && setWarningText(warn)).toBe("B01 has 3 Blocks and no floor plan, so they print on blank paper. Place a floor plan on B01, or move the Blocks to a Page that has one.");
  });

  it("5: a site Sheet given a scale with no floor plan (Camden gap 12) does not warn", () => {
    const doc = panelJobDoc(2);
    const scaled = applyAction({ document: doc, action: { type: "setDrawingScale", sheetId: "B1", label: '1" = 20\'-0"' } as PlotAction });
    expect(setWarnings(scaled).some((w) => w.kind === "noPlan")).toBe(false);
  });
});
