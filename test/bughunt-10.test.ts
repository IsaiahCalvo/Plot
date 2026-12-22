import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { helpText, runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { formatDrawingScale, parseWorldInches, scaleOfLabel } from "../src/document/scale.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { sheetRevisionRows } from "../src/document/revisions.ts";

/**
 * Bughunt 10 (docs/ui/build-v4/BUGHUNT-10.md): the Typicals editor, title block revisions, the floor plan
 * PDF, cable max-run and keyboard use, tried the way Isaiah would. One test for each fix.
 */

const JOB = "Hunt Ten";
const FILE = "Hunt Ten/Hunt Ten.plt";
const PLAN = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts", "demo", "demo-floor-plan.pdf");
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return reply.ok ? "" : reply.error;
}
const doc = (): PlotDocument => readPlot(path.join(root, FILE)).document;

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bughunt10-"));
  await ok("job", "new", JOB, "--name", JOB);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("a scale that is not a standard one reads as a tape says it", () => {
  it("writes 26'-0 3/8\", and reads its own words back", () => {
    // A canvas scale that prints 1" = 26.03 ft on 11x17 (canvas inches are 24/11 of printed ones, 2026-10-04).
    const ratio = (1 / (26.03 * 12)) * (24 / 11);
    const label = formatDrawingScale(ratio);
    expect(label).toBe(`1" = 26'-0 3/8"`);
    expect(scaleOfLabel(label)! / ratio).toBeCloseTo(1, 3);
  });

  it("takes a tape's fractions in Set Scale's length", () => {
    expect(parseWorldInches(`10'-6 1/2"`)).toBeCloseTo(126.5, 9);
    expect(parseWorldInches(`26'-3/8"`)).toBeCloseTo(312.375, 9);
    expect(parseWorldInches(`6 1/2"`)).toBeCloseTo(6.5, 9);
    expect(parseWorldInches(`20'`)).toBe(240);
    expect(() => parseWorldInches("abc")).toThrow("Type a length such as 20', 10'-6\" or 6 m");
  });

  it("sets the scale from the command line with a fraction", async () => {
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--fit");
    const result = await ok("sheet", "scale", JOB, "B01", "--from", "5,3", "--to", "15,3", "--length", `100'-6 1/2"`);
    expect(result.plan.feetPerInch).toBeCloseTo(100.5417 / 10, 3);
  });

  it("shows the new scale on a dry run, not the one on disk", async () => {
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--fit");
    await ok("sheet", "scale", JOB, "B01", "--from", "5,3", "--to", "15,3", "--length", "80'");
    const trial = await ok("sheet", "scale", JOB, "B01", "--from", "5,3", "--to", "15,3", "--length", "120'", "--dry-run");
    expect(trial.dryRun).toBe(true);
    expect(trial.plan.feetPerInch).toBeCloseTo(12, 3);
    const after = await ok("sheet", "list", JOB);
    expect(JSON.stringify(after)).toContain('"feetPerInch":8');
  });

  it("says so when a new plan page drops the Drawing Scale", async () => {
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--fit");
    await ok("sheet", "scale", JOB, "B01", "--from", "5,3", "--to", "15,3", "--length", "80'");
    const image = path.join(path.dirname(PLAN), "demo-aerial.png");
    const replaced = await ok("sheet", "plan", JOB, "B01", "--file", image);
    expect(replaced.plan.drawingScale).toBeNull();
    expect(replaced.note).toBe("The new plan is another size, so B01 has no Drawing Scale now. Set one with plot sheet scale.");
    const same = await ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--fit");
    expect(same.note).toBeUndefined();
  });
});

describe("revisions", () => {
  it("gives a blank description the words the desk starts with, never an empty row", async () => {
    await ok("front", "revision", JOB, "--description", "");
    await ok("front", "revision", JOB, "--description", "  ");
    expect((doc().issues ?? []).map((i) => i.description)).toEqual(["Submittal", "Revision 1"]);
    const b01 = doc().sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!;
    expect(sheetRevisionRows(b01, doc().issues)[1]!.description).toBe("Revision 1");
  });

  it("ends the number clash with a full stop", async () => {
    await ok("front", "revision", JOB, "--description", "Issued for Submittal");
    expect(await fails("front", "revision", JOB, "--description", "Again", "--number", "0")).toContain("Revision 0 is already in the Drawing List. Use 1.");
  });
});

describe("Typicals from the library", () => {
  it("refuses a second copy of a library Typical, as the desk's In job does", async () => {
    await ok("typical", "new", JOB, "--from-library", "N14");
    await ok("typical", "code", JOB, "N14", "--to", "N1");
    const error = await fails("typical", "new", JOB, "--from-library", "N14");
    expect(error).toContain("This job has library Typical N14 already, as N1. Edit N1 instead.");
    expect(doc().typicals.filter((t) => t.family === "N")).toHaveLength(1);
  });
});

describe("desk fixes, read in the source (the look script drives them: scripts/bughunt-10-scenes.mjs)", () => {
  const src = (file: string) => readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", file), "utf8");

  it("lets the title block strip take the caret only on the way into the mode", () => {
    const text = src("src/sheet/title-block-fields.ts");
    expect(text).toContain("if (!caretTaken && !root.contains(document.activeElement) && !typingElsewhere(root))");
    expect(text).toContain('if (focus !== "titleBlock") caretTaken = false;');
  });

  it("names a closed polyline a Polygon on the selection bar, as the panel does", () => {
    expect(src("src/sheet/selection-bar.ts")).toContain('geom.kind === "polyline" && geom.closed ? "polygon"');
  });

  it("fits a turned page whole in the page picker's card", () => {
    expect(src("src/styles/workflow.css")).toMatch(/\.page-thumb canvas \{[^}]*object-fit: contain;/);
  });
});

describe("words for agents", () => {
  it("says a home run's last point is the closet end", () => {
    expect(helpText("pathway add")).toContain("A home run's last point is its closet end");
  });
});
