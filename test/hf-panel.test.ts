import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

async function withJob(body: (ok: (...argv: string[]) => Promise<any>, bad: (...argv: string[]) => Promise<string>) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-hfp-"));
  try {
    const ok = async (...argv: string[]) => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
    const bad = async (...argv: string[]) => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(false); return JSON.stringify(r); };
    await body(ok, bad);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

const bomRows = async (ok: (...argv: string[]) => Promise<any>, job: string) => (await ok("schedule", "show", job, "bom")).groups.flatMap((g: any) => g.rows).map((r: any) => r.cells);

/** KAL-624: panel model, enclosure and batteries (ClickUp jobs 31 gap 11, 32 gaps 1, 7, 8). */
describe("KAL-624: panel model, enclosure and batteries", () => {
  it("refuses a model Plot doesn't know and keeps the known ones", async () => {
    await withJob(async (ok, bad) => {
      await ok("job", "new", "P", "--name", "P");
      await ok("device", "add", "P", "--block", "ACP", "--sheet", "B01", "--at", "3,3");
      await ok("device", "add", "P", "--block", "CR", "--sheet", "B01", "--at", "6,5", "--typical", "A1");
      const why = await bad("panel", "set", "P", "ACP-1-01", "--model", "FOO123");
      expect(why).toContain("doesn't know the panel model FOO123");
      expect(why).toContain("MP1501");
      await bad("panel", "set", "P", "ACP-1-01", "--model", "Verkada AC21");
      for (const model of ["MP1501", "MC-MP1501", "AC42", "LP1502", "MonitorCast", "Verkada", ""]) await ok("panel", "set", "P", "ACP-1-01", "--model", model);
      await ok("panel", "set", "P", "ACP-1-01", "--model", "MC-MP1501");
      expect((await ok("panel", "show", "P", "ACP-1-01")).boards[0].model).toBe("MC-MP1501");
    });
  }, 120_000);

  it("takes an enclosure pick and lists the choices", async () => {
    await withJob(async (ok, bad) => {
      await ok("job", "new", "E", "--name", "E");
      await ok("device", "add", "E", "--block", "ACP", "--sheet", "B01", "--at", "3,3");
      await ok("device", "add", "E", "--block", "CR", "--sheet", "B01", "--at", "6,5", "--typical", "A1");
      await ok("panel", "set", "E", "ACP-1-01", "--model", "MC-LP1502");
      expect((await ok("panel", "show", "E", "ACP-1-01")).enclosure).toBe("MC-T2MK7F8MC");
      expect(await bad("panel", "set", "E", "ACP-1-01", "--enclosure", "Big Box")).toContain("MC-T1MK1F4SMC");
      await ok("panel", "set", "E", "ACP-1-01", "--enclosure", "Trove1");
      const show = await ok("panel", "show", "E", "ACP-1-01");
      expect(show.enclosure).toBe("MC-T1MK1F4SMC");
      // The Trove1 kit's own eFlow4NB powers the board and the lock; its one 12 V 6 Ah battery.
      expect(show.supplies.map((s: any) => s.model)).toContain("eFlow4NB");
      const rows = await bomRows(ok, "E");
      expect(rows.some((r: any) => r["Part Number"] === "MC-T1MK1F4SMC")).toBe(true);
      expect(rows.some((r: any) => r["Part Number"] === "MC-T2MK7F8MC")).toBe(false);
      await ok("panel", "set", "E", "ACP-1-01", "--enclosure", "");
      expect((await ok("panel", "show", "E", "ACP-1-01")).enclosure).toBe("MC-T2MK7F8MC");
      await ok("panel", "set", "E", "ACP-1-01", "--model", "AC42");
      expect(await bad("panel", "set", "E", "ACP-1-01", "--enclosure", "Trove1")).toContain("takes no enclosure pick");
    });
  }, 120_000);

  it("changes the panel's own batteries on the BOM and the panel page", async () => {
    await withJob(async (ok, bad) => {
      await ok("job", "new", "B", "--name", "B");
      await ok("device", "add", "B", "--block", "ACP", "--sheet", "B01", "--at", "3,3");
      await ok("device", "add", "B", "--block", "CR", "--sheet", "B01", "--at", "6,5", "--typical", "A1");
      await ok("panel", "set", "B", "ACP-1-01", "--model", "MC-LP1502");
      expect((await ok("panel", "show", "B", "ACP-1-01")).batteries).toEqual(["12V 12Ah", "12V 12Ah"]);
      expect(await bad("panel", "set", "B", "ACP-1-01", "--battery", "big one")).toContain("volts and amp hours");
      await ok("panel", "set", "B", "ACP-1-01", "--battery", "12V 6Ah", "--batteries", "3");
      expect((await ok("panel", "show", "B", "ACP-1-01")).batteries).toEqual(["12V 6Ah", "12V 6Ah", "12V 6Ah"]);
      const six = (await bomRows(ok, "B")).filter((r: any) => /12 V 6 Ah/.test(r.Description));
      expect(six.reduce((n: number, r: any) => n + Number(r.Qty), 0)).toBe(3);
      expect((await bomRows(ok, "B")).some((r: any) => /12 V 12 Ah/.test(r.Description))).toBe(false);
      // Alpine Learning: EDC's own 12 V 5 Ah for the AC42, not Verkada's ACC-BAT-4AH.
      await ok("panel", "set", "B", "ACP-1-01", "--model", "AC42", "--battery", "Power-Sonic PS-1250 12V 5Ah", "--batteries", "");
      const ac42 = await ok("panel", "show", "B", "ACP-1-01");
      // The AC42's own battery changes; the lock supply's pair in its own box stays.
      expect(ac42.batteries[0]).toBe("PS-1250");
      expect(ac42.batteries.filter((b: string) => b === "PS-1250")).toHaveLength(1);
      const rows = await bomRows(ok, "B");
      expect(rows.some((r: any) => r["Part Number"] === "PS-1250")).toBe(true);
      expect(rows.some((r: any) => r["Part Number"] === "ACC-BAT-4AH")).toBe(false);
      expect((await ok("job", "issue", "B")).pages).toBeGreaterThan(1);
      await ok("panel", "set", "B", "ACP-1-01", "--battery", "");
      expect((await ok("panel", "show", "B", "ACP-1-01")).batteries).toEqual(ac42.batteries.map((b: string) => (b === "PS-1250" ? "ACC-BAT-4AH" : b)));
    });
  }, 180_000);
});

import { keyWords } from "../src/document/typical-gen-input.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** KAL-625: rows on each leaf of a pair of doors, and a sensor built into the lock (jobs 95 gap 2, 17 gap 15, 32 gap 18). */
describe("KAL-625: per-leaf rows and parts of the lock", () => {
  const qtyOf = (rows: any[], part: string) => rows.filter((r) => r["Part Number"] === part).reduce((n, r) => n + Number(r.Qty), 0);

  it("doubles a per-leaf row on a pair of doors", async () => {
    await withJob(async (ok, bad) => {
      await ok("job", "new", "L", "--name", "L");
      await ok("device", "add", "L", "--block", "ACP", "--sheet", "B01", "--at", "3,3");
      await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "6,5", "--typical", "A1");
      await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "8,5", "--typical", "A1");
      expect((await ok("typical", "show", "L", "A1")).parts[0]).toBe("1. GRI, Door Contact, 4460A");
      const contact = { key: 1 };
      expect(qtyOf(await bomRows(ok, "L"), "4460A")).toBe(2);
      await ok("typical", "edit", "L", "A1", "--patch", JSON.stringify({ parts: [{ key: contact.key, perLeaf: true }] }));
      expect((await ok("typical", "show", "L", "A1")).parts[0]).toBe("1. GRI, Door Contact, 4460A (one per leaf)");
      // Single doors still buy one each.
      expect(qtyOf(await bomRows(ok, "L"), "4460A")).toBe(2);
      await bad("device", "set", "L", "CR-1-01", "--leaves", "7");
      await ok("device", "set", "L", "CR-1-01", "--leaves", "pair");
      expect(qtyOf(await bomRows(ok, "L"), "4460A")).toBe(3);
      await ok("device", "set", "L", "CR-1-01", "--leaves", "");
      expect(qtyOf(await bomRows(ok, "L"), "4460A")).toBe(2);
    });
  }, 120_000);

  it("keys a built-in sensor as part of the lock and buys none", async () => {
    const lib = builtinTypicalsLibrary() as unknown as { typicals: { family: string; number: number; parts: any[] }[] };
    for (const code of ["C1", "C2", "C3", "C4"]) {
      const t = lib.typicals.find((one) => `${one.family}${one.number}` === code)!;
      const row = t.parts.find((p) => p.key === 1);
      expect(row.partOfLock, code).toBe(true);
      expect(keyWords(row)).toMatch(/\(part of the lock\)$/);
    }
    expect(keyWords({ key: 1, description: "Door Contact", maker: "GRI", partNumber: "4460A", byOthers: false, perLeaf: true })).toBe("GRI, Door Contact, 4460A (one per leaf)");
    await withJob(async (ok) => {
      await ok("job", "new", "W", "--name", "W");
      await ok("device", "add", "W", "--block", "ACP", "--sheet", "B01", "--at", "3,3");
      await ok("panel", "set", "W", "ACP-1-01", "--model", "MC-LP1502");
      await ok("device", "add", "W", "--block", "CR", "--sheet", "B01", "--at", "6,5", "--typical", "C3");
      await ok("device", "add", "W", "--block", "CR", "--sheet", "B01", "--at", "7,5", "--typical", "C1");
      const rows = await bomRows(ok, "W");
      expect(rows.some((r: any) => /door position/i.test(r.Description))).toBe(false);
    });
  }, 120_000);
});
