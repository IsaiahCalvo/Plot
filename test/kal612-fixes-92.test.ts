import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { parseFloor } from "../src/document/floor-label.ts";
import { scaleOfLabel } from "../src/document/scale.ts";
import { buildingConduitSizeFor, conduitSizeFor } from "../src/document/conduit-size.ts";
import { hardenedSwitchPorts } from "../src/document/outdoor-switches.ts";
import { allSheets, isEdcCompany } from "../src/document/sheet.ts";
import { layoutBrand } from "../src/document/print-title-block-parts.ts";
import type { TbText } from "../src/document/print-title-block-css.ts";
import { riserLayout } from "../src/document/riser/riser-sheets.ts";
import { widthU } from "../src/document/riser/riser-bands.ts";

/**
 * Blind test set 6, all four Galaxy and garage jobs (KAL-612 fixes 92):
 * /mnt/project-files/blind-test-6/0N-.../plot-result/gaps.md. Homing to the nearest of two outdoor enclosures,
 * one home run a Device, conduit inside a building sized as building raceway, Cisco IE switch ports, cellar
 * floors (C1, C2), metric scales (1:250), another contractor's name in the title block.
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f92-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const reply = (...a: string[]): Promise<any> => runCommand(root, a) as Promise<any>;
const run = async (...a: string[]): Promise<any> => {
  const r = await reply(...a);
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};
const closetOf = async (job: string): Promise<Record<string, string>> => {
  const list = await run("device", "list", job);
  const rows = list as { device: string; closet?: string }[];
  return Object.fromEntries(rows.map((row) => [row.device, row.closet ?? ""]));
};

describe("small rules", () => {
  it("reads a cellar level C2 as the second level below grade", () => {
    expect(parseFloor("C2")).toBe(-2);
    expect(parseFloor("c1")).toBe(-1);
    expect(parseFloor("Cellar")).toBe(-1);
  });

  it("reads a metric ratio scale", () => {
    const at250 = scaleOfLabel("1:250");
    const at100 = scaleOfLabel("1 : 100");
    expect(at250).not.toBeNull();
    expect(at100! / at250!).toBeCloseTo(2.5, 6);
    expect(scaleOfLabel("1:0")).toBeNull();
  });

  it("sizes conduit inside a building by NEC fill on building CAT 6, not the trench rule", () => {
    expect(buildingConduitSizeFor(1)).toBe('3/4"');
    expect(buildingConduitSizeFor(8)).toBe('1-1/4"');
    expect(conduitSizeFor(8)).toBe('2-1/2"');
  });

  it("reads a Cisco IE switch's PoE ports from its part", () => {
    expect(hardenedSwitchPorts("IE-4000-8GT8GP4G-E")).toBe(8);
    expect(hardenedSwitchPorts("Some Unknown Switch")).toBeUndefined();
  });
});

describe("title block names the job's contractor", () => {
  it("prints EDC's logo on an EDC set and another firm's name in its place", () => {
    expect(isEdcCompany(undefined)).toBe(true);
    expect(isEdcCompany("EASTERN DATACOMM, LLC")).toBe(true);
    expect(isEdcCompany("Acme Security Inc.")).toBe(false);
    const base = { forRecord: false, revisions: [], companyAddress: "1 Main St", companyPhone: "555", companySite: "acme.test", legalLine: "Ours." };
    const box = { x: 0, y: 0, w: 4.05, h: 2.32 };
    const edcTexts: TbText[] = [];
    expect(layoutBrand(base, edcTexts, box).w).toBeGreaterThan(0);
    expect(edcTexts.map((t) => t.text)).toContain("EASTERN DATACOMM, LLC");
    const acmeTexts: TbText[] = [];
    expect(layoutBrand({ ...base, companyName: "Acme Security Inc." }, acmeTexts, box).w).toBe(0);
    expect(acmeTexts.map((t) => t.text)).toContain("Acme Security Inc.");
    expect(acmeTexts.map((t) => t.text)).not.toContain("EASTERN DATACOMM, LLC");
  });

  it("takes the firm with sheet title, on every Sheet", async () => {
    await run("job", "new", "TB", "--name", "TB");
    await run("sheet", "add", "TB", "--section", "B", "--name", "Second Floor Plan", "--floor", "2");
    await run("sheet", "title", "TB", "B01", "--field", "companyName", "--value", "Acme Security Inc.");
    const doc = openJob(root, "TB").document;
    const names = allSheets(doc).filter((s) => s.kind === "plan").map((s) => s.titleBlock.companyName);
    expect(names).toEqual(["Acme Security Inc.", "Acme Security Inc."]);
  });
});

describe("Sheets take cellar floors and metric scales", () => {
  it("sets floor C2 and scale 1:250", async () => {
    await run("job", "new", "CF", "--name", "CF");
    await run("sheet", "floor", "CF", "B01", "--floor", "C2");
    expect(allSheets(openJob(root, "CF").document).find((s) => s.id === "B1")!.buildingFloor).toBe(-2);
    await run("sheet", "scale", "CF", "B01", "--scale", "1:250");
  });
});

describe("homing to the nearest of two outdoor enclosures on one floor", () => {
  it("sends each camera to the enclosure nearest it, not the floor's first", async () => {
    await run("job", "new", "OD", "--name", "OD");
    await run("sheet", "scale", "OD", "B01", "--scale", '1" = 40\'-0"');
    await run("closet", "add", "OD", "--floor", "1", "--name", "MDF");
    await run("closet", "add", "OD", "--floor", "1", "--name", "West Box", "--kind", "outdoor");
    await run("closet", "add", "OD", "--floor", "1", "--name", "East Box", "--kind", "outdoor");
    await run("closet", "spot", "OD", "West Box", "--sheet", "B01", "--at", "3,8");
    await run("closet", "spot", "OD", "East Box", "--sheet", "B01", "--at", "28,8");
    await run("device", "add", "OD", "--block", "C", "--sheet", "B01", "--at", "4,9", "--location", "West deck");
    await run("device", "add", "OD", "--block", "C", "--sheet", "B01", "--at", "27,9", "--location", "East deck");
    const homes = await closetOf("OD");
    expect(Object.values(homes).sort()).toEqual(["East Box", "West Box"]);
  });
});

describe("a Device runs on one home run", () => {
  it("takes a Device off its old home run when a new one names it, and says so", async () => {
    await run("job", "new", "HR", "--name", "HR");
    await run("sheet", "scale", "HR", "B01", "--scale", '1" = 40\'-0"');
    await run("closet", "add", "HR", "--floor", "1", "--name", "MDF");
    await run("closet", "add", "HR", "--floor", "1", "--name", "IDF 1");
    await run("closet", "spot", "HR", "MDF", "--sheet", "B01", "--at", "3,8");
    await run("closet", "spot", "HR", "IDF 1", "--sheet", "B01", "--at", "28,8");
    await run("device", "add", "HR", "--block", "C", "--sheet", "B01", "--at", "10,9", "--location", "Hall");
    const first = await run("pathway", "add", "HR", "--sheet", "B01", "--kind", "homeRun", "--devices", "C-1-01", "--points", "10,9 3,8");
    expect(first.rehomed).toBeUndefined();
    const second = await run("pathway", "add", "HR", "--sheet", "B01", "--kind", "homeRun", "--devices", "C-1-01", "--points", "10,9 28,8");
    const runs = (await run("pathway", "list", "HR")) as { kind: string; devices?: string[] }[];
    const holding = (Array.isArray(runs) ? runs : (runs as any).pathways).filter((p: any) => p.kind === "homeRun" && (p.devices ?? []).includes("C-1-01"));
    expect(holding).toHaveLength(1);
    expect(JSON.stringify(second)).toContain("C-1-01");
  });
});

describe("riser keeps room for the words right of each closet", () => {
  it("keeps the words right of three closets on one floor inside their columns", async () => {
    await run("job", "new", "R3", "--name", "R3");
    await run("sheet", "scale", "R3", "B01", "--scale", '1" = 40\'-0"');
    const spots: [string, number][] = [["IDF W", 3], ["IDF C", 15], ["IDF E", 28]];
    for (const [name] of spots) await run("closet", "add", "R3", "--floor", "1", "--name", name, "--contents", "PP (by others),SW (by others)");
    for (const [name, x] of spots) {
      await run("closet", "spot", "R3", name, "--sheet", "B01", "--at", `${x},8`);
      await run("device", "add", "R3", "--block", "ACP", "--sheet", "B01", "--at", `${x + 0.3},8.5`);
      for (const dx of [1, 2]) await run("device", "add", "R3", "--block", "CR", "--sheet", "B01", "--at", `${x + dx},10`, "--door", `D${x}${dx}`);
      await run("device", "add", "R3", "--block", "C", "--sheet", "B01", "--at", `${x + 0.5},11`);
    }
    const page = riserLayout(openJob(root, "R3").document as never).pages.find((one) => one.kind === "building") as any;
    expect(page.columns).toHaveLength(3);
    // Every line of the words right of a closet ends inside its column, so the last one stays on the Sheet.
    for (const band of page.bands) {
      band.cols.forEach((col: any, index: number) => {
        const geom = page.columns[index];
        for (const row of col.right) for (const line of row.lines) expect(geom.labelLeft + widthU(line)).toBeLessThanOrEqual(geom.end + 1);
      });
    }
    // 22 commands, each opening and saving the job: 4 s alone, past 5 s on GitHub (PR 912).
  }, 30_000);
});
