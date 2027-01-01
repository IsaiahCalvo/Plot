import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { powerBudget } from "../src/document/panel-layout/budget.ts";
import { supplyVolts } from "../src/document/panel-layout/catalog.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { readPlot } from "../src/document/plot-store.ts";

/** A lock against the lock power supply back in the closet (KAL-1014): volts, and the current it draws at them. */
let root = "";
beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-lock-volts-"));
  await ok("job", "new", "J", "--name", "J");
  await ok("closet", "add", "J", "--floor", "1", "--name", "MDF");
  await ok("device", "add", "J", "--block", "ACP", "--sheet", "B01", "--at", "10,10", "--model", "LP1502");
  await ok("device", "add", "J", "--block", "CR", "--sheet", "B01", "--at", "2,2", "--door", "101", "--typical", "library:A1");
  await ok("device", "add", "J", "--block", "CR", "--sheet", "B01", "--at", "4,2", "--door", "102", "--typical", "library:A1");
}, 60_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

const LOCKS = new Set(["lock", "strike", "maglock", "exitDevice"]);
/** The job with the lock of each door made the user's own part; `over` is by door order. */
function withLocks(...over: object[]): any {
  const document: any = structuredClone(readPlot(path.join(root, "J", "J.plt")).document);
  const doors = document.devices.filter((d: any) => /^CR/.test(d.name));
  doors.forEach((door: any, i: number) => {
    const typical = structuredClone(document.typicals.find((t: any) => t.id === door.typical.typicalId));
    typical.id = `own-${i}`;
    typical.wiring.parts = typical.wiring.parts.map((p: any) => (LOCKS.has(p.kind) ? { ...p, productId: "Acme L-1", label: "Electric Strike", keyText: "Electric Strike", drawMa: undefined, existing: undefined, ...over[i] } : p));
    document.typicals = [...document.typicals, typical];
    door.typical = { kind: "ref", typicalId: typical.id, override: true };
  });
  return document;
}
const buildOf = (document: any) => panelJob(document).builds[0]!;
const lockTexts = (document: any): string[] => { const job = panelJob(document); return checkPanel(job.builds[0]!, job.builds).filter((f) => f.kind === "volts" || f.kind === "overload" || f.kind === "budget").map((f) => f.text); };
const V12 = { drawMa: 450, ratings: { inputVolts: "12", inputKind: "DC" } };
const V24 = { drawMa: 250, ratings: { inputVolts: "24", inputKind: "DC" } };

describe("a lock and the supply it lands on", () => {
  it("reads the volts a supply is set to", () => {
    expect(supplyVolts({ voltageSetting: "SW1 ON (12 VDC)" })).toBe("12");
    expect(supplyVolts({ voltageSetting: "24 VDC (gateways); 12 VDC by VR6 (locks)" })).toBe("12 or 24");
    expect(supplyVolts({})).toBeUndefined();
  });

  it("says nothing when they fit, or when nobody gave the lock's volts", () => {
    expect(lockTexts(withLocks(V12, V12))).toEqual([]);
    expect(lockTexts(withLocks({}, {}))).toEqual([]);
    expect(lockTexts(withLocks({ drawMa: 450, ratings: { inputVolts: "12 or 24" } }, V12))).toEqual([]);
  });

  it("names the 24 V lock on a supply another lock keeps at 12 V", () => {
    const texts = lockTexts(withLocks(V12, V24));
    expect(texts).toHaveLength(1);
    expect(texts[0]).toBe("Wrong volts at 102: LPS1-1-01's Output 2 gives 12 V DC, but the lock takes 24 V DC. Put it on a supply set to 24 V DC, or give the lock its own power supply.");
  });

  it("picks the 24 V supply by itself when every lock takes 24 V, and sets one he picked to 24 V", async () => {
    const own = buildOf(withLocks(V24, V24)).supplies.find((s) => s.role === "lock")!;
    expect(own.product.model).toBe("AL600ULACMCB");
    expect(lockTexts(withLocks(V24, V24))).toEqual([]);
    await ok("panel", "supply", "J", "ACP-1-01", "LPS1", "--model", "AL175ULX");
    const picked = buildOf(withLocks(V24, V24)).supplies.find((s) => s.role === "lock")!;
    expect([picked.product.model, supplyVolts(picked.product)]).toEqual(["AL175ULX", "24"]);
    expect(lockTexts(withLocks(V24, V24))).toEqual([]);
  });

  it("counts the lock's own watts on the supply, not a usual figure, and warns past what it gives", () => {
    const watts = { ratings: { inputVolts: "12", inputKind: "DC", inputW: 48 } };
    const row = powerBudget(buildOf(withLocks(watts, V12))).find((r) => r.supply.startsWith("LPS"))!;
    expect(row.loads.map((l) => [l.mA, l.estimate])).toEqual([[4000, false], [450, false]]);
    const texts = lockTexts(withLocks(watts, V12)).join("\n");
    expect(texts).toMatch(/^Overload at 101: LPS1-1-01's Output 1 feeds the lock \(4000 mA\)\. It gives 2500 mA at most\./);
  });
});
