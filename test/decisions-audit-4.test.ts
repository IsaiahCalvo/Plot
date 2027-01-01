import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { MAP_SOURCES, mapFileName, printedUnderlayName } from "../src/document/map-sources.ts";
import { typicalCode } from "../src/document/typicals.ts";

// Decisions audit 4 (2026-10-03): the rulings of 2026-10-02 and 2026-10-03 against the code changed since audit 3.

let root = "";
const JOB = "Audit Four";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

const doc = () => JSON.parse(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
const findings = () => panelJob(doc()).findings.map((f: { text: string }) => f.text).join("\n");

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-audit-4-"));
  await ok("job", "new", JOB, "--name", JOB);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("plot job new: a bare --systems or --job-number is refused, never printed as true", () => {
  it("refuses a flag with no value and writes nothing", async () => {
    for (const flag of ["--job-number", "--systems"]) {
      const reply = await runCommand(root, ["job", "new", "Bare", "--name", "Bare", flag]);
      expect(reply.ok).toBe(false);
      expect((reply as { error: string }).error).toMatch(new RegExp(`Give ${flag} a value`));
    }
  });

  it("still takes both with values", async () => {
    await ok("job", "new", "Full", "--name", "Full", "--systems", "Access Control", "--job-number", "24-118");
    const full = JSON.parse(readFileSync(path.join(root, "Full", "Full.plt"), "utf8"));
    expect(full.front.jobNumber).toBe("24-118");
  });
});

describe("Typical numbers that skip: plot job issue says so, and plot typical renumber closes them up", () => {
  it("lists the gap, renumbers in one step, and --typical still finds the library code", async () => {
    await ok("device", "add", JOB, "--block", "block-c", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "block-c", "--sheet", "B01", "--at", "6,5", "--typical", "N14");
    const issued = await ok("job", "issue", JOB, "--out", "set.pdf");
    expect(issued.warnings).toContain("N Typicals skip numbers: N2, N14. Renumber Typicals makes them N1, N2. Run plot typical renumber to do it.");
    const step = await ok("typical", "renumber", JOB);
    expect(step.label).toBe("Renumber Typicals");
    expect(doc().typicals.map(typicalCode).sort()).toEqual(["N1", "N2"]);
    await ok("device", "add", JOB, "--block", "block-c", "--sheet", "B01", "--at", "7,5", "--typical", "N14");
    expect(doc().typicals.map(typicalCode).sort()).toEqual(["N1", "N2"]);
    const again = await runCommand(root, ["typical", "renumber", JOB]);
    expect(again.ok).toBe(false);
  }, 60_000);
});

describe("PIM400-485 on Verkada: a message only on the AC62 and AC43", () => {
  beforeEach(async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "8,8", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,4", "--door", "103", "--typical", "C2");
  });

  for (const model of ["AC62", "AC43"]) {
    it(`a C2 door's PIM on the ${model} gets the message, with no M4 gateway in the job`, async () => {
      await ok("panel", "set", JOB, "ACP-1-01", "--model", model);
      expect(findings()).toContain(`No wireless locks on the ${model}: Verkada's ${model} does not take a Schlage PIM400-485, so the PIM at door 103 cannot land on ACP-1-01.`);
    });
  }

  for (const model of ["AC12", "AC42"]) {
    it(`the ${model} takes it with no message`, async () => {
      await ok("panel", "set", JOB, "ACP-1-01", "--model", model);
      expect(findings()).not.toMatch(/wireless|PIM/i);
    });
  }
});

describe("Verkada door port: a Mercury-made reader lands on its own terminals", () => {
  it("A2's Wiegand reader lands on D0 D1 RLED GLED, its contact on DPI, never Not landed", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "8,8", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,4", "--door", "104", "--typical", "A2");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
    const build = panelJob(doc()).builds[0]!;
    const rows = terminationRows(build.landings.find((l) => l.door.name === "104")!);
    const at = (cable: string, color: string) => rows.find((r) => r.cable === cable && r.color === color)?.panel;
    expect(at("L5", "Green")).toBe("Door 1 D0");
    expect(at("L5", "White")).toBe("Door 1 D1");
    expect(at("L5", "Orange")).toBe("Door 1 GLED");
    expect(at("L5", "Brown")).toBe("Door 1 RLED");
    expect(at("L5", "Red")).toBe("Door 1 +");
    expect(at("L5", "Black")).toBe("Door 1 −");
    expect(at("L3", "Red")).toBe("Door 1 DPI");
    expect(rows.some((r) => r.panel === "Not landed")).toBe(false);
    expect(rows.some((r) => /BZR/.test(r.panel))).toBe(false);
  });
});

describe("No Esri credit prints: an old map file name loses the maker", () => {
  it("strips (Esri) from a name saved before bughunt 5, and leaves other names alone", () => {
    expect(printedUnderlayName("Map, Aerial photo (Esri).jpg")).toBe("Map, Aerial photo.jpg");
    expect(printedUnderlayName("Map, Street map (Esri)")).toBe("Map, Street map");
    expect(printedUnderlayName("Floor 2 (rev B).pdf")).toBe("Floor 2 (rev B).pdf");
    for (const source of MAP_SOURCES) expect(mapFileName(source)).not.toMatch(/esri/i);
  });
});
