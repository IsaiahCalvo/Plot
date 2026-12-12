import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-677 item 3, blind test 03 (Del Campo): the NVR printed "by others" with no model, though EDC sold an
 * i-PRO NVR-RL-1-36TB-V5. Every new non-Verkada system EDC sold bought its recorder (rule-evidence-audit.md),
 * so a recorder for new cameras is EDC's; a swap onto the owner's recorder (Replace cameras) stays the owner's.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-677-nvr-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const nvrOf = async (job: string) => {
  const list = await ok("gear", "list", job, "MDF");
  const closet = list.closets[0];
  return { box: closet.boxes.find((box: any) => box.kind === "nvr"), warnings: closet.warnings as string[] };
};

describe("the recorder for new non-Verkada cameras is EDC's", () => {
  it("prints by EDC and asks for its model", async () => {
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1", "--name", "MDF", "--room", "Office 1");
    await ok("device", "add", "N", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "5,5", "--at", "8,5");
    const { box, warnings } = await nvrOf("N");
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    expect(box.by).toBe("contractor");
    // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4), owner OK 2026-12-02
    expect(warnings).toContain("NVR-1 in MDF (Office 1) records new cameras, so you supply it, but it has no model yet. Pick its model: the Storage and Bandwidth table gives the storage it needs.");
    await ok("gear", "set", "N", "MDF", "NVR-1", "--model", "NVR-RL-1-48TB-V8");
    expect((await nvrOf("N")).warnings.some((w) => /NVR-1/.test(w))).toBe(false);
  }, 120_000);

  it("stays the owner's when every camera is a swap onto the old system", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "R", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "5,5");
    await ok("device", "status", "R", "C-1-01", "replace");
    const { box, warnings } = await nvrOf("R");
    expect(box.by).toBe("others");
    expect(warnings.some((w) => /NVR-1/.test(w))).toBe(false);
  }, 120_000);
});
