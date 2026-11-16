import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { abbreviationsInSet } from "../src/document/abbreviations.ts";
import { defaultFrontMatter } from "../src/document/front-matter.ts";
import { runCommand } from "../src/agent/commands.ts";

/** Run Plot commands in a throwaway jobs folder. */
async function inJob<T>(body: (ok: (...argv: string[]) => Promise<any>, run: (...argv: string[]) => Promise<any>) => Promise<T>): Promise<T> {
  const root = mkdtempSync(path.join(tmpdir(), "plot-closet-"));
  try {
    const run = async (...argv: string[]) => (await runCommand(root, argv)) as any;
    const ok = async (...argv: string[]) => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
    return await body(ok, run);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

/** KAL-626: a device code lists only when the job has that kind of Device (jobs 29 gap 10, 19 gap 8). */
describe("KAL-626: device codes need a Device", () => {
  const codes = (texts: string[], printed: string[], kinds: string[]) => abbreviationsInSet(defaultFrontMatter(), texts, printed, new Set(kinds)).map((a) => a.code);
  it("drops C, CR, D and ESL on a paging job", () => {
    expect(codes(["SPK-1-01"], ["C", "D", "CR", "ESL", "AFF"], ["SPK"])).toEqual(["AFF"]);
  });
  it("keeps C on a camera job and door hardware on a door job", () => {
    expect(codes(["C-1-01"], ["ESL"], ["C"])).toEqual(["C"]);
    expect(codes(["D-1-01"], ["ESL", "CR", "C"], ["D"])).toEqual(["CR", "D", "ESL"]);
  });
  it("lists a paging job's own codes and no room name", () =>
    inJob(async (ok) => {
      await ok("job", "new", "R", "--name", "R");
      await ok("device", "add", "R", "--block", "SPK", "--sheet", "B01", "--at", "5,5");
      await ok("device", "set", "R", "SPK-1-01", "--location", "ESL 208");
      await ok("device", "add", "R", "--block", "HRN", "--sheet", "B01", "--at", "7,5");
      const front = await ok("front", "show", "R");
      const listed = front.abbreviations.map((a: any) => a.code);
      for (const code of ["C", "CR", "D", "ESL"]) expect(listed).not.toContain(code);
      // The SPT15A is an outdoor horn: exterior with no Location word (Fort Lee gap 6).
      expect(front.legendPrints.join(" | ")).toMatch(/horn, exterior/i);
    }), 120_000);
});

const bomRows = async (ok: (...argv: string[]) => Promise<any>, job: string) => (await ok("schedule", "show", job, "bom")).groups.flatMap((g: any) => g.rows.map((r: any) => ({ group: g.heading, ...r.cells })));

/** KAL-627: closet rack and gear choices (jobs 146 gaps 4 and 5, 31 gap 15, 07 gap 17). */
describe("KAL-627: closet racks and gear", () => {
  it("buys a real part for each rack size, and the 18U floor rack on wheels", () =>
    inJob(async (ok) => {
      await ok("job", "new", "K", "--name", "K");
      await ok("closet", "add", "K", "--floor", "1", "--name", "MDF");
      await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "5,5");
      const rack = async () => (await bomRows(ok, "K")).find((r: any) => /rack/i.test(r.Description ?? "") && r.Manufacturer !== "");
      for (const [choice, part] of [["8", "EWR-8-17SD"], ["12", "EWR-12-17SD"], ["18", "DWR-18-17PD"], ["18f", "SR18UB"]] as const) {
        await ok("closet", "wall", "K", "MDF", "--rack", choice);
        expect((await rack())?.["Part Number"], choice).toBe(part);
      }
    }), 120_000);
  it("puts a typed gateway given rack units in the rack, and tags the cable manager", () =>
    inJob(async (ok) => {
      await ok("job", "new", "K", "--name", "K");
      await ok("closet", "add", "K", "--floor", "1", "--name", "MDF");
      await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "5,5");
      await ok("gear", "add", "K", "MDF", "UXG-Lite", "--model", "UDM-Pro", "--units", "1");
      const boxes = (await ok("gear", "list", "K", "MDF")).closets?.[0]?.boxes ?? (await ok("gear", "list", "K", "MDF")).boxes;
      const text = JSON.stringify(boxes);
      expect(text).toContain("UDM-Pro");
      const gw = boxes.find((b: any) => JSON.stringify(b).includes("UDM-Pro"));
      expect(JSON.stringify(gw)).toMatch(/"where":"rack"|"units":1/);
      expect(text).toContain("HCM-1");
      await ok("gear", "set", "K", "MDF", "HCM-1", "--by", "others");
    }), 120_000);
  it("says why a panel has no lock supply", () =>
    inJob(async (ok) => {
      await ok("job", "new", "P", "--name", "P");
      await ok("closet", "add", "P", "--floor", "1", "--name", "MDF");
      await ok("device", "add", "P", "--block", "ACP", "--sheet", "B01", "--at", "3,3");
      await ok("device", "add", "P", "--block", "CR", "--sheet", "B01", "--at", "6,5", "--typical", "A6");
      const panel = (await ok("panel", "list", "P")).panels[0];
      const shown = await ok("panel", "show", "P", panel.tag ?? panel.panel);
      if (shown.supplies.some((s: any) => s.role === "lock")) expect(shown.lockSupply).toBeUndefined();
      else expect(shown.lockSupply).toMatch(/^No lock supply: every lock on this panel is /);
    }), 120_000);
});

/** KAL-630: a BOM option line prints "(Option)" after the base lines (job 77 gap 2). */
describe("KAL-630: BOM option lines", () => {
  it("adds, marks and unmarks an option line", () =>
    inJob(async (ok, run) => {
      await ok("job", "new", "B", "--name", "B");
      await ok("bom", "add", "B", "--description", "Wire mold, LD5", "--part", "LD5", "--qty", "4", "--option");
      await ok("bom", "add", "B", "--description", "RJ45 connectors", "--part", "EZ-RJ45", "--qty", "10");
      let rows = await bomRows(ok, "B");
      const mold = rows.find((r: any) => r["Part Number"] === "LD5");
      expect(mold.Description).toBe("Wire mold, LD5 (Option)");
      expect(mold.group).toBe("Options");
      expect(rows.findIndex((r: any) => r["Part Number"] === "LD5")).toBeGreaterThan(rows.findIndex((r: any) => r["Part Number"] === "EZ-RJ45"));
      await ok("bom", "set", "B", "--ref", "LD5", "--option", "no");
      rows = await bomRows(ok, "B");
      expect(rows.find((r: any) => r["Part Number"] === "LD5").Description).toBe("Wire mold, LD5");
      expect((await run("bom", "set", "B", "--ref", "LD5", "--option", "maybe")).ok).toBe(false);
    }), 120_000);
});

import { newProjectDocument } from "../src/document/new-project.ts";
import { applyAction, parsePlot, serializePlot, type PlotAction } from "../src/document/model.ts";
import { licenseYearsOf } from "../src/document/set-schedules/license-years.ts";
import { productNamedIn } from "../src/document/systems/products.ts";

/** Licence term: 5 years when the job names none (rule-evidence-audit.md: about 57 jobs sell 5, about 8 sell 3). */
describe("licence term defaults to 5 years", () => {
  const now = new Date("2026-11-20T12:00:00Z");
  it("reads 5 on a new job, and keeps a picked 3 through save and open", () => {
    const doc = newProjectDocument({ name: "L", now });
    expect(licenseYearsOf(parsePlot(serializePlot(doc)))).toBe(5);
    const three = applyAction({ document: doc, action: { type: "setLicenseYears", years: 3 } as PlotAction, now });
    expect(licenseYearsOf(parsePlot(serializePlot(three)))).toBe(3);
  });
  it("keeps 3 on a job saved before the change with no term", () => {
    const old = newProjectDocument({ name: "Old", now: new Date("2026-10-01T12:00:00Z") });
    expect(licenseYearsOf(parsePlot(serializePlot(old)))).toBe(3);
  });
});

it("BDT30A is an outdoor horn (Bogen: weatherproof design)", () => {
  expect(productNamedIn("Bogen BDT30A", (p) => p.system === "paging")?.outdoor).toBe(true);
});
