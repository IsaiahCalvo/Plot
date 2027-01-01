// KAL-695: a speaker-only add-on issues with speakers alone (blind test 05, NWR7), and an outdoor-rated i-PRO dome
// hung inside takes i-PRO's indoor base bracket with no surge protector (blind test 03, Del Campo).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { ampProduct } from "../src/document/systems/paging-zones.ts";
import { ampEquipment } from "../src/document/gear-model/paging-feeds.ts";
import { EDC_N41 } from "../src/document/typical-gen/presets/camera-mounts.ts";
import { TIE_IN_CLOSET, TIE_IN_TO } from "../src/document/systems/paging-tie-in.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-695-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("a speaker-only add-on (NWR7, blind test 05)", () => {
  it("issues with speakers alone: no zone, amplifier or home run asked, and job check says why", async () => {
    await ok("job", "new", "A", "--name", "A", "--systems", "Paging");
    await ok("device", "add", "A", "--block", "SPK", "--sheet", "B01", "--at", "5,5", "--at", "9,5", "--model", "LENSSPKR2", "--location", "Office");
    const check = await ok("job", "check", "A");
    const failing: string[] = check.checks.issue.failing ?? [];
    expect(failing.filter((text) => /a Zone|no length|no far end|amplifier/i.test(text))).toEqual([]);
    expect(check.checks.cables.ok).toBe(true);
    expect(check.checks.pagingTieIn.hint).toMatch(/^2 new speakers tie into the owner's existing paging/);
    const cables = rowsOf(await ok("schedule", "show", "A", "cable"));
    expect(cables.map((row) => [row["Termination Location"], row["To"], row["Length"]])).toEqual([[TIE_IN_CLOSET, TIE_IN_TO, ""], [TIE_IN_CLOSET, TIE_IN_TO, ""]]);
  }, 120_000);

  it("asks for zones again once the job brings its own amplifier", async () => {
    await ok("device", "add", "A", "--block", "AMP", "--floor", "1");
    const check = await ok("job", "check", "A");
    expect((check.checks.issue.failing ?? []).some((text: string) => /a Zone/.test(text))).toBe(true);
    expect(check.checks.pagingTieIn).toBeUndefined();
  }, 120_000);

  it("prints an existing amplifier by the model typed on it, never its Block's NQ-A4060-G2", async () => {
    await ok("job", "new", "E", "--name", "E", "--systems", "Paging");
    await ok("device", "add", "E", "--block", "AMP", "--floor", "1", "--model", "Bogen Nyquist (existing)");
    await ok("device", "add", "E", "--block", "AMP", "--floor", "1");
    await ok("device", "status", "E", "AMP-1-01", "AMP-1-02", "existing");
    const job = openJob(root, "E").document;
    const [typed, blank] = job.devices;
    expect(ampProduct(typed!, job as never)?.model).toBe("Bogen Nyquist (existing)");
    expect(ampEquipment(typed!, job as never).partNumber).toBe("Bogen Nyquist (existing)");
    expect(ampProduct(blank!, job as never)?.model).toBe("Existing PA");
    expect(ampEquipment(blank!, job as never).partNumber).toBe("");
  }, 60_000);
});

describe("an outdoor-rated i-PRO dome hung inside (Del Campo, blind test 03)", () => {
  it("N41 hangs the WV-S25500-V3LN under a ceiling on its WV-QJB501-W, indoors, with no surge protector", () => {
    const views = (EDC_N41.context as { views?: { mount: string; exterior?: boolean }[] }).views ?? [];
    expect(views.map((view) => view.mount)).toEqual(["surface"]);
    expect(views.some((view) => view.exterior)).toBe(false);
    const keys = EDC_N41.parts.map((part) => part.keyText ?? "").join(" ");
    expect(keys).toContain("WV-S25500-V3LN");
    expect(keys).toContain("WV-QJB501-W");
    expect(JSON.stringify(EDC_N41.parts)).not.toMatch(/ditek|surge/i);
  });

  it("takes N41 when its Location reads indoors, and keeps the outdoor wall mount outside or with no Location", async () => {
    await ok("job", "new", "D", "--name", "D", "--systems", "Cameras");
    await ok("device", "add", "D", "--block", "WV-S25500-V3LN", "--sheet", "B01", "--at", "5,5", "--location", "Warehouse, on wood truss");
    await ok("device", "add", "D", "--block", "WV-S25500-V3LN", "--sheet", "B01", "--at", "8,5", "--location", "Exterior wall");
    await ok("device", "add", "D", "--block", "WV-S25500-V3LN", "--sheet", "B01", "--at", "11,5");
    const rows = rowsOf(await ok("schedule", "show", "D", "camera"));
    expect(rows.map((row) => [row["In/Out"], row["Installation"], row["Part Number 1"]])).toEqual([
      ["Indoor", "Surface", "WV-QJB501-W"],
      ["Outdoor", "Wall", "DTK-MRJPOES"],
      ["Outdoor", "Wall", "DTK-MRJPOES"],
    ]);
    const bom = JSON.stringify(await ok("schedule", "show", "D", "bom"));
    expect(bom).toContain("WV-QJB501-W");
  }, 120_000);

  it("keeps a Typical typed by hand", async () => {
    await ok("device", "add", "D", "--block", "WV-S25500-V3LN", "--sheet", "B01", "--at", "14,5", "--location", "Warehouse", "--typical", "library:N9");
    const rows = rowsOf(await ok("schedule", "show", "D", "camera"));
    expect(rows.at(-1)!["Part Number 1"]).toBe("DTK-MRJPOES");
  }, 60_000);
});
