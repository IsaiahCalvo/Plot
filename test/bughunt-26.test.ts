// Bughunt 26: bughunt 25's left list, then a three-floor building with a riser (docs/ui/build-v4/BUGHUNT-26.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { patchingRowsOf } from "../src/document/patching.ts";
import { patchingPrintCell } from "../src/document/patching-print.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import type { RiserHost } from "../src/document/riser/riser-model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { panelSheetColumn } from "../src/document/panel-sheets.ts";
import { panelAction } from "../src/shell/selection-panel.ts";

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};

const riserWords = (doc: PlotDocument): string[] => {
  const sheet = allSheets(doc).find((one) => one.kind === "riser")!;
  return riserItemsForSheet(doc as unknown as RiserHost & { cableTypes: PlotDocument["cableTypes"] }, sheet).flatMap((item) => (item.kind === "text" ? [item.text] : []));
};

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh26-"));
  panelAction.provide(() => undefined);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 26: bughunt 25's left list", () => {
  it("gives every library Typical its own code, so a job keeps each library number (Left 1)", async () => {
    const codes = builtinTypicalsLibrary().typicals.map(typicalCode);
    expect(codes.filter((code, index) => codes.indexOf(code) !== index)).toEqual([]);
    const JOB = "Codes";
    await ok("job", "new", JOB, "--name", "Codes");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,8");
    await ok("device", "add", JOB, "--block", "CD43", "--sheet", "B01", "--at", "6,8");
    const typicals = docOf(JOB).typicals.filter((t) => t.family === "N");
    // Each came in with its library number: the Verkada dome N1, the stock mini-dome its own.
    expect(typicals.map((t) => `${t.library?.id} ${typicalCode(t)}`).sort()).toEqual(["lib-camera-n1 N2", "lib-camera-vk-n1 N1"]);
  });

  it("warns at Issue that an empty plan Sheet prints a blank page (Left 3)", async () => {
    const JOB = "Empty";
    await ok("job", "new", JOB, "--name", "Empty");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,8");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor", "--floor", "2");
    const words = setWarnings(docOf(JOB) as never).filter((w) => w.kind === "noPlan").map(setWarningText);
    expect(words).toContain("B02 is empty, so it prints a blank page. Place a floor plan on B02, or take it out of the set.");
    // B01 has a Device: it keeps its own words.
    expect(words.filter((w) => w.startsWith("B01"))).toEqual(["B01 has a Device and no floor plan, so it prints on blank paper. Place a floor plan on B01, or move the Devices to a Sheet that has one."]);
    await ok("sheet", "set", JOB, "B02", "--in-set", "off");
    expect(setWarnings(docOf(JOB) as never).map(setWarningText).filter((w) => w.startsWith("B02"))).toEqual([]);
  });

  it("frees a Device's switch port when it is marked Existing or Remove after Land all (Left 4)", async () => {
    const JOB = "Ports";
    await ok("job", "new", JOB, "--name", "Ports");
    await ok("closet", "add", JOB, "--floor", "1", "--room", "120");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,8", "--at", "6,8", "--at", "8,8");
    await ok("closet", "land-all", JOB);
    const ports = () => patchingRowsOf(docOf(JOB) as never).map((row) => `${row.tag} ${row.switchPort}`);
    expect(ports()).toEqual(["C-1-01 1", "C-1-02 2", "C-1-03 3"]);
    await ok("device", "status", JOB, "C-1-02", "existing");
    // Port 2 is free again, so the next camera takes it and D01 has no gap.
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,8");
    expect(ports()).toEqual(["C-1-01 1", "C-1-03 3", "C-1-04 2"]);
    await ok("device", "status", JOB, "C-1-03", "remove");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "12,8");
    expect(ports()).toEqual(["C-1-01 1", "C-1-04 2", "C-1-05 3"]);
  });

  it("counts an intercom's network cable at the closet's patch panel on the riser (Left 5)", async () => {
    const JOB = "Patch";
    await ok("job", "new", JOB, "--name", "Patch");
    await ok("closet", "add", JOB, "--floor", "1", "--room", "120");
    await ok("closet", "add", JOB, "--floor", "2", "--room", "220");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,8", "--at", "6,8");
    await ok("device", "add", JOB, "--block", "IC", "--sheet", "B01", "--at", "8,8", "--door", "100");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,8", "--door", "101");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "12,8");
    await ok("closet", "land-all", JOB);
    // SW-MDF lands both cameras and the intercom: three A1 come through the patch panel. The card reader's L lands on the ACP.
    expect(riserWords(docOf(JOB))).toContain("(3) A1");
    expect(riserWords(docOf(JOB))).not.toContain("(2) A1");
  });
});

describe("bughunt 26: a three-floor office with a riser", () => {
  it("names a pole camera on D01 by its Typical's model, as N01 and the Bill of Materials do", async () => {
    const JOB = "Pole";
    await ok("job", "new", JOB, "--name", "Pole");
    await ok("device", "add", JOB, "--block", "Verkada CD53", "--sheet", "B01", "--at", "4,8", "--typical", "N12");
    await ok("device", "add", JOB, "--block", "Verkada CD53", "--sheet", "B01", "--at", "6,8");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,8");
    const words = patchingRowsOf(docOf(JOB) as never).map((row) => `${row.tag} ${patchingPrintCell(row, "description")}`);
    // N12 is Verkada's CD63-E on a pole; the CD53 on its own Typical and the stock camera keep their Block's name.
    expect(words).toEqual(["C-1-01 Verkada CD63-E", "C-1-02 Verkada CD53", "C-1-03 Camera"]);
  });

  it("says on H02 where a door type's terminations are when its diagram has no room", async () => {
    const JOB = "Maglock";
    await ok("job", "new", JOB, "--name", "Maglock");
    for (const [x, door] of [[3, "100"], [5, "101"], [7, "102"], [9, "103"]] as const) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${x},8`, "--door", door);
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "11,8", "--door", "104", "--typical", "B5");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "13,8");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC62");
    const doc = docOf(JOB);
    const sheet = allSheets(doc).find((s) => drawingNumber(s.id) === "H02")!;
    const texts = panelSheetColumn(doc as never, sheet, () => "L01")!.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : []));
    expect(texts.some((t) => t.startsWith("Typical Terminations: Door Type A6"))).toBe(true);
    // B5's diagram does not fit under A6's: the page says where to find it rather than leave it out.
    expect(texts.some((t) => t.startsWith("Typical Terminations: Door Type B5"))).toBe(false);
    expect(texts).toContain("Door Type B5 (104) has no room here. The Access Control Point Schedule lists its terminations.");
  });

  it("gives a Sheet added from Search or the phone's Add a Sheet the next floor up, as the tab's + suggests", () => {
    // Search and the phone bar run main.ts addSheet with no card; it made B04 floor 1 on a three-floor job (desk walk).
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toContain('action: { type: "createSheet", section, buildingFloor: nextFloor(state.document, section) }');
  });
});
