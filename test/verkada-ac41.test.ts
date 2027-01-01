import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { panelJob, panelModelHint } from "../src/document/panel-layout/index.ts";
import { typedVerkadaBoard } from "../src/document/panel-layout/build.ts";
import { familyOfModel } from "../src/document/panel-layout/doors.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { panelNotes } from "../src/document/panel-layout/notes.ts";
import { h01Tables } from "../src/document/panel-layout/schedules.ts";
import { VERKADA_AC41, VERKADA_AC42 } from "../src/document/panel-layout/catalog.ts";
import { GEAR } from "../src/document/wall-fields/catalog.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { BUILTIN_A6, BUILTIN_C2 } from "../src/document/typicals-builtin-verkada.ts";
import { panelJobDoc } from "./panel-job.ts";

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const job = (doors: number, typical = BUILTIN_A6, model = "AC41") => panelJob(panelJobDoc(doors, typical, model));

describe("Verkada AC41: Plot knows the board", () => {
  it("reads AC41, Verkada AC41, ac41 and AC-41 as the AC41, and still reads the AC42", () => {
    for (const words of ["AC41", "Verkada AC41", "ac41", "AC-41", "AC 41"]) {
      expect(typedVerkadaBoard(words)?.model).toBe("AC41");
      expect(familyOfModel(words)).toBe("verkada");
    }
    expect(typedVerkadaBoard("Verkada AC42")?.model).toBe("AC42");
    expect(typedVerkadaBoard("AC410")).toBeNull();
  });

  it("is a four-door box the AC42's size, wet relays at 700 mA, 250 mA readers and no FAI", () => {
    expect(VERKADA_AC41).toMatchObject({ maker: "Verkada", doors: 4, readerMa: 250, wetLockMa: 700, builtInWatts: 100, sealed: true });
    expect(VERKADA_AC41.fai).toBeFalsy();
    expect(Math.abs(VERKADA_AC41.h - VERKADA_AC42.h)).toBeLessThan(0.1);
    expect(Math.abs(VERKADA_AC41.w - VERKADA_AC42.w)).toBeLessThan(0.1);
    expect(GEAR.AC41).toMatchObject({ partNumber: "AC41", doors: 4 });
  });
});

describe("Verkada AC41 on a job", () => {
  it("lands four Verkada doors on a typed AC41 with no findings and its 4.5 Ah battery", () => {
    const built = job(4);
    const build = built.builds[0]!;
    expect(build.family).toBe("verkada");
    expect(build.fixed).toBe(true);
    expect(build.boards.map((b) => b.product.model)).toEqual(["AC41"]);
    expect(build.landings.map((l) => l.port)).toEqual([1, 2, 3, 4]);
    expect(build.batteries.map((b) => b.model)).toEqual(["ACC-BAT-4AH"]);
    expect(built.findings.map((f) => f.text)).toEqual([]);
    expect(panelModelHint(build)).toBeNull();
  });

  it("prints the AC41's own words: REX, and the motion sensor on the door's spare Wiegand 12 V", () => {
    const rows = terminationRows(job(1).builds[0]!.landings[0]!);
    const panel = rows.map((r) => r.panel);
    expect(panel).toContain("Door 1 REX");
    expect(panel).toContain("Door 1 Wiegand +");
    expect(panel).toContain("Door 1 Wiegand −");
    expect(panel.some((p) => /AUX/.test(p))).toBe(false);
    expect(panel).not.toContain("Not landed");
  });

  it("says so when a fifth door has no port, naming the AC41", () => {
    const text = job(5).findings.map((f) => f.text).join("\n");
    expect(text).toMatch(/Its AC41 has 4 door ports/);
  });

  it("takes a C2 door's PIM on L6 at the AUX cassette, with no Mercury words and no wireless warning", () => {
    const built = job(1, BUILTIN_C2);
    const build = built.builds[0]!;
    expect(build.boards.map((b) => b.product.model)).toEqual(["AC41"]);
    const texts = built.findings.map((f) => f.text).join("\n");
    expect(texts).not.toMatch(/LP1502|Mercury|No wireless locks/);
    const l6 = terminationRows(build.landings[0]!).filter((r) => r.cable === "L6");
    expect(l6.length).toBeGreaterThan(0);
    expect(l6.map((r) => r.panel).sort()).toEqual(["AUX +", "AUX A", "AUX B", "AUX −"].sort());
  });

  it("names the AC41 on the H01 board and supply schedules, in its notes, and in the parts list", () => {
    const doc = panelJobDoc(2, BUILTIN_A6, "Verkada AC41");
    const build = panelJob(doc).builds[0]!;
    const tables = h01Tables([build], () => "A6");
    expect(JSON.stringify(tables[0]!.rows)).toMatch(/AC41/);
    const supply = tables[1]!.rows.find((r) => r.some((c) => /AC41/.test(c)))!;
    expect(supply).toContain("No");
    expect(supply.at(-1)).toMatch(/lock power supply/);
    const notes = panelNotes(build).join("\n");
    expect(notes).toMatch(/The AC41 has no FAI/);
    expect(notes).toMatch(/Leave 2 in clear on the left of each AC41 so/);
    expect(JSON.stringify(bomSchedule(doc))).toMatch(/AC41/);
  });

  it("draws the AC41 on its Panel Type Sheet", async () => {
    const { panelSheetColumn } = await import("../src/document/panel-sheets.ts");
    const { typicalSheetOf } = await import("../src/document/detail-sheets.ts");
    const doc = panelJobDoc(4, BUILTIN_A6, "ac41");
    const h = doc.sections.find((s) => s.letter === "H")!;
    for (const sheet of h.sheets) {
      const column = panelSheetColumn(doc, sheet, (id) => typicalSheetOf(doc, id));
      expect(column?.drawing.prims.length).toBeGreaterThan(20);
    }
    const words = JSON.stringify(h.sheets.map((sheet) => panelSheetColumn(doc, sheet, (id) => typicalSheetOf(doc, id))?.drawing.prims));
    expect(words).toMatch(/AC41/);
  });
});

describe("a Model Plot does not know", () => {
  it("keeps the fallback and says which board Plot draws instead", () => {
    expect(panelModelHint(job(1, BUILTIN_A1, "Kantech KT-400").builds[0]!)).toBe("Plot doesn't know Kantech KT-400, so it draws a Mercury LP1502 instead.");
    expect(panelModelHint(job(3, BUILTIN_A6, "Verkada AC99").builds[0]!)).toBe("Plot doesn't know Verkada AC99, so it draws a Verkada AC43 instead.");
    expect(panelModelHint(job(1, BUILTIN_A6, "AC99").builds[0]!)).toMatch(/^Plot doesn't know AC99, so it draws a Verkada AC12 instead\.$/);
  });

  it("says nothing for a blank Model, a maker word, or a board it knows", () => {
    for (const model of ["", "Verkada", "AC42", "LP1502", "MonitorCast", "LENS"]) {
      const typical = /LP|Monitor|LENS/.test(model) ? BUILTIN_A1 : BUILTIN_A6;
      expect(panelModelHint(job(1, typical, model).builds[0]!)).toBeNull();
    }
  });

  it("drops the hint once he types a board Plot knows", () => {
    let doc = panelJobDoc(1, BUILTIN_A6, "AC99");
    const acp = doc.devices.find((d) => d.name.startsWith("ACP"))!;
    expect(panelModelHint(panelJob(doc).builds[0]!)).not.toBeNull();
    doc = act(doc, { type: "editScheduleField", deviceId: acp.id, field: "model", value: "AC41" });
    expect(panelModelHint(panelJob(doc).builds[0]!)).toBeNull();
  });
});
