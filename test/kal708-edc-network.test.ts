import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-708 item 1, blind test 03 (Del Campo): EDC sold an i-PRO system with its own recorder, and its BOM buys the
 * switch (Aruba JL684B) and the rack (EWR-10-22SD): "a new cabinet ... for the switch, NVR and wiring" (Scope of Work).
 * Plot printed the switch, rack, PDU and UPS "by others". A closet whose recorder EDC supplies now has EDC's network
 * gear unless he says otherwise; a deep rack NVR takes the 22 in deep EWR.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-708-net-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const boxes = async (job: string) => (await ok("gear", "list", job, "MDF")).closets[0].boxes as any[];
const by = (list: any[], kind: string) => list.find((box) => box.kind === kind)?.by;
const iproJob = async (job: string) => {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF", "--room", "Office 1");
  await ok("device", "add", job, "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "5,5", "--at", "8,5");
};
/** EDC buys the recorder once he names it: the Storage and Bandwidth table picks the i-PRO rack NVR. */
const buyRecorder = (job: string) => ok("gear", "set", job, "MDF", "NVR-1", "--model", "NVR-RL-1-48TB-V8");

describe("a closet whose recorder EDC supplies has EDC's network gear", () => {
  it("buys the switch, rack, PDU and UPS once the recorder has its model, and the riser says SW (By Contractor)", async () => {
    await iproJob("A");
    expect(by(await boxes("A"), "networkSwitch")).toBe("others");
    await buyRecorder("A");
    const list = await boxes("A");
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    for (const kind of ["networkSwitch", "rack", "pdu", "ups", "nvr"]) expect(by(list, kind), kind).toBe("contractor");
    const closet = (await ok("closet", "list", "A")).closets[0];
    expect(closet.network).toBe("edc");
    // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
    expect(closet.contents).toContain("SW (By Contractor)");
    const bom = JSON.stringify(await ok("schedule", "show", "A", "bom"));
    expect(bom).toContain("Instant On 1930 8G Class4 PoE 2SFP 124W Switch");
    expect(bom).not.toMatch(/by others/);
  }, 120_000);

  it("keeps his choice of by others, and follows a recorder he sets by others", async () => {
    await iproJob("B");
    await buyRecorder("B");
    await ok("closet", "wall", "B", "MDF", "--network", "others");
    expect(by(await boxes("B"), "networkSwitch")).toBe("others");
    await iproJob("C");
    await buyRecorder("C");
    await ok("gear", "set", "C", "MDF", "NVR-1", "--by", "others");
    const list = await boxes("C");
    expect(by(list, "nvr")).toBe("others");
    expect(by(list, "networkSwitch")).toBe("others");
  }, 120_000);

  it("stays by others with no recorder of EDC's: Verkada cameras, or swaps onto the owner's recorder", async () => {
    await ok("job", "new", "V", "--name", "V");
    await ok("closet", "add", "V", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "V", "--block", "Verkada CD43", "--sheet", "B01", "--at", "5,5");
    expect(by(await boxes("V"), "networkSwitch")).toBe("others");
    await iproJob("R");
    await ok("device", "status", "R", "C-1-01", "C-1-02", "replace");
    await runCommand(root, ["gear", "set", "R", "MDF", "NVR-1", "--model", "NVR-RL-1-48TB-V8"]);
    expect(by(await boxes("R"), "networkSwitch")).toBe("others");
  }, 120_000);

  it("puts an i-PRO rack NVR in the 22 in deep EWR", async () => {
    await iproJob("D");
    expect((await boxes("D")).find((box) => box.kind === "rack").model).toBe("EWR-12-17SD");
    await buyRecorder("D");
    expect((await boxes("D")).find((box) => box.kind === "rack").model).toBe("EWR-12-22SD");
  }, 120_000);
});
