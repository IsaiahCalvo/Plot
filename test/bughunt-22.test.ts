// Bughunt 22: bughunt 20's left list, then a mid-rise apartment building (docs/ui/build-v4/BUGHUNT-22.md).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { deviceHome, type HomeHost } from "../src/document/closet-homes.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import type { RiserHost } from "../src/document/riser/riser-model.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";
import { mountHeightProblem } from "../src/document/systems/clock-heights.ts";
import { headlessNotesSpot } from "../src/agent/notes-settle-cli.ts";
import { readPdfDrawing } from "../src/agent/plan-text.ts";

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should have been refused`);
  return reply.error;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
const homeOf = (doc: PlotDocument, tag: string) => deviceHome(doc as unknown as HomeHost, doc.devices.find((d) => d.name === tag)!)?.closet.name;
const sheetOf = (doc: PlotDocument, id: string) => allSheets(doc).find((sheet) => sheet.id === id)!;

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh22-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 22: left from bughunt 20", { timeout: 240000 }, () => {
  const JOB = "Two";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", "Two Closets");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF A", "--room", "110");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF B", "--room", "150");
    await ok("closet", "spot", JOB, "MDF A", "--sheet", "B01", "--at", "3,14");
    await ok("closet", "spot", JOB, "MDF B", "--sheet", "B01", "--at", "20,14");
    await ok("device", "add", JOB, "--block", "Verkada CD53", "--sheet", "B01", "--at", "4,6");
    await ok("device", "add", JOB, "--block", "Verkada CD53", "--sheet", "B01", "--at", "19,6");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,13", "--location", "MDF B");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,10", "--door", "101", "--panel", "ACP-1-01");
  }, 300000);

  it("homes each Device to the nearest closet tag on its Sheet, and a door to its panel's closet (Left 1)", () => {
    const doc = docOf(JOB);
    expect(homeOf(doc, "C-1-01")).toBe("MDF A");
    expect(homeOf(doc, "C-1-02")).toBe("MDF B");
    expect(homeOf(doc, "ACP-1-01")).toBe("MDF B");
    // CR-1-01 sits by MDF A, but its Panel field names ACP-1-01, which hangs in MDF B.
    expect(homeOf(doc, "CR-1-01")).toBe("MDF B");
  });

  it("lets a home run's words win over the nearest tag", async () => {
    const doc = docOf(JOB);
    const camera = doc.devices.find((d) => d.name === "C-1-02")!;
    const sheet = sheetOf(doc, "B1");
    const run = { id: "hr-1", kind: "homeRun" as const, points: [{ xIn: 19, yIn: 6 }, { xIn: 3, yIn: 14 }], deviceIds: [camera.id], toLabel: "MDF A" };
    const withRun = { ...doc, sections: doc.sections.map((s) => ({ ...s, sheets: s.sheets.map((one) => (one.id === sheet.id ? { ...one, pathways: [...(one.pathways ?? []), run] } : one)) })) };
    expect(homeOf(withRun as unknown as PlotDocument, "C-1-02")).toBe("MDF A");
  });

  it("draws each of two backbones between the same closets on its own path, with its own count (Left 2)", async () => {
    // The job starts with one backbone MDF B to MDF A; give it cables, then add the redundant one.
    await ok("riser", "backbone", "edit", JOB, "--from", "MDF B", "--cables", "N1, (2)A1");
    await ok("riser", "backbone", "add", JOB, "--from", "MDF B", "--to", "MDF A", "--cables", "N1, (2)A1");
    const doc = docOf(JOB);
    const items = riserItemsForSheet(doc as unknown as RiserHost & { cableTypes: PlotDocument["cableTypes"] }, sheetOf(doc, "C1"));
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words.filter((w) => w === "(1) N1, (2) A1")).toHaveLength(2);
    expect(words).not.toContain("(2) N1, (4) A1");
    expect(words.filter((w) => w.startsWith("Backbone #2: (1) N1, (2) A1"))).toHaveLength(2);
    const ticks = items.filter((item) => item.kind === "tick" && (item as { trace?: { kind: string } }).trace?.kind === "backbone");
    expect(ticks).toHaveLength(2);
    expect(new Set(ticks.map((t) => (t as { cy: number }).cy)).size).toBe(2);
  });

  it("refuses a Mount Height Plot can't read, with a plain message (Left 3)", async () => {
    expect(mountHeightProblem("-3")).toBe(`Type a Mount Height above the floor, like 10 ft or 10'-0", a place like "Above ceiling", or "Field verify" when the drawings give none. Plot can't read "-3".`);
    expect(mountHeightProblem("Field verify")).toBeNull();
    expect(mountHeightProblem("0 ft")).toContain("above the floor");
    expect(mountHeightProblem("high")).toContain(`Plot can't read "high"`);
    expect(mountHeightProblem("200 ft")).toBe(`Type a Mount Height of 60 ft or less. "200 ft" is taller than Plot takes.`);
    for (const fine of ["", "14 ft", "10'-0\"", "84\"", "7'-2\""]) expect(mountHeightProblem(fine)).toBeNull();
    expect(await refused("device", "set", JOB, "C-1-01", "--mountHeight", "-3")).toContain("Mount Height above the floor");
    await ok("device", "set", JOB, "C-1-01", "--mountHeight", "14 ft");
    expect(docOf(JOB).devices.find((d) => d.name === "C-1-01")!.fields?.mountHeight).toBe("14 ft");
  });

  it("puts untouched notes in the same blank corner the desk picks, for a set issued from plot (Left 4)", async () => {
    // A Device low on the right, where the north arrow stood before it went to the title block (KAL-1019).
    const view = viewportBoxInches(sheetOf(docOf(JOB), "B1"));
    const doc = applyAction({ document: docOf(JOB), action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: view.w - 1, yIn: view.h - 1 } });
    // The desk moved these notes to 1.34, 21.45 (bottom left) on this layout; plot left them top right.
    const spot = await headlessNotesSpot(doc, sheetOf(doc, "B1"));
    expect(spot!.xIn).toBeCloseTo(1.34, 1);
    expect(spot!.yIn).toBeCloseTo(21.45, 1);
  });

  it("leaves notes alone where the plan leaves the desk's corner blank, reading clip boxes", async () => {
    await ok("job", "new", "Plan", "--name", "Plan Job");
    await ok("sheet", "plan", "Plan", "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--fit");
    const doc = docOf("Plan");
    expect(await headlessNotesSpot(doc, sheetOf(doc, "B1"))).toBeUndefined();
    // A Schneider plan clips its lines to the page's viewport; the clip box comes with each line.
    const galaxy = readFileSync("references/schneider/Project Galaxy - 310 Hudson/Galaxy Supplemental Security Floor Plan C2 - 1 page.pdf");
    const drawing = await readPdfDrawing(new Uint8Array(galaxy), 1);
    expect(drawing.strokes.some((s) => s.clip)).toBe(true);
  });
});

describe("bughunt 22: a mid-rise apartment building", { timeout: 300000 }, () => {
  const JOB = "Midrise";
  type Cells = Record<string, string>;
  const cableRows = async (): Promise<Cells[]> => {
    const shown = (await ok("schedule", "show", JOB, "cable")) as { rows?: { cells: Cells }[]; groups?: { rows: { cells: Cells }[] }[] };
    return (shown.groups ?? [{ rows: shown.rows ?? [] }]).flatMap((g) => g.rows.map((r) => r.cells));
  };
  beforeAll(async () => {
    const plans = path.join(root, "plans");
    execFileSync(process.execPath, ["scripts/bughunt-22-plans.mjs", plans]);
    await ok("job", "new", JOB, "--name", "Midrise Apartments");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Level P1 Parking Plan", "--floor", "P1");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor Plan", "--floor", "2");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Third Floor Plan", "--floor", "3");
    for (const [sheet, level] of [["B01", "1"], ["B02", "P1"], ["B03", "2"], ["B04", "3"]] as const) {
      await ok("sheet", "plan", JOB, sheet, "--file", path.join(plans, `level-${level}.pdf`), "--printed", "1/4\" = 1'-0\"");
    }
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "110");
    await ok("closet", "add", JOB, "--floor", "3", "--name", "IDF 3", "--room", "310");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "9,11");
    await ok("closet", "spot", JOB, "IDF 3", "--sheet", "B04", "--at", "9,11");
    await ok("device", "add", JOB, "--block", "Verkada CD53", "--sheet", "B02", "--at", "12,10", "--location", "Parking");
    await ok("device", "add", JOB, "--block", "Verkada CD43", "--sheet", "B03", "--at", "12,10", "--location", "Corridor");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B04", "--at", "9,12", "--location", "IDF 3");
    await ok("panel", "set", JOB, "ACP-3-01", "--model", "AC12");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B04", "--at", "5,9", "--door", "S3A");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B04", "--at", "20,9", "--door", "S3B");
    await ok("closet", "land-all", JOB);
  }, 300000);

  it("estimates a cable on a floor with no closet up or down the stacked plans (finding 1)", async () => {
    const rows = await cableRows();
    const garage = rows.find((r) => r["Cable Tag"] === "C-P1-01")!;
    expect(garage.Pathway).toBe("Estimate: no route drawn, up 1 floor to MDF");
    expect(Number.parseInt(garage.Length!, 10)).toBeGreaterThan(14);
    const second = rows.find((r) => r["Cable Tag"] === "C-02-01")!;
    expect(second["Termination Location"]).toBe("MDF (110)");
    expect(second.Pathway).toBe("Estimate: no route drawn, down 1 floor to MDF");
    const issued = await ok("job", "issue", JOB);
    expect((issued.warnings ?? []).join("\n")).not.toMatch(/on B0[23] print no length/);
  });

  it("says a door with no free port has none, on the Cable Schedule as on I01 (finding 2)", async () => {
    const all = await cableRows();
    const lost = all.filter((r) => r.From === "CR-3-02");
    expect(lost.length).toBeGreaterThan(0);
    for (const row of lost) {
      expect(row.To).toBe("ACP-3-01, no free port");
      expect(row.Terminations).toBe("");
    }
    expect(all.find((r) => r.From === "CR-3-01")!.To).toBe("ACP-3-01, board A");
  });
});
