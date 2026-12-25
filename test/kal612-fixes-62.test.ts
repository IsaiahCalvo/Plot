import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { laborEstimate } from "../src/document/labor/estimate.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { buysSecurityRelay, withBoughtSecurityRelay } from "../src/document/security-relay-printed.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/**
 * Blind test set 4 job 02 round 2, EDC's Norwood modular building (KAL-612 fixes 62):
 * /mnt/project-files/blind-test-4/02-norwood-trailer-doors/plot-result-2/gaps.md. The front door's TD53 is its own
 * controller on A45; the side doors are A44 on an AC43; an iPad desk station answers the intercom.
 */

const byId = (id: string) => builtinTypicalsLibrary().typicals.find((x) => x.id === id)!;

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-f62-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 600)).toBe(true); return r.result; };
const doc = (job: string) => openJob(root, job).document;
const PAIR = "Pair of doors, crash bars both leaves, removable center mullion";

async function norwood(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "30,16");
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "30.5,16", "--model", "AC43");
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "2,13", "--location", "South Entrance", "--door", "South Entrance", "--description", PAIR);
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "31,13", "--location", "North Entrance", "--door", "North Entrance", "--description", PAIR);
  await ok("device", "add", job, "--block", "IC", "--sheet", "B01", "--at", "16,20", "--location", "Front Entrance", "--door", "Front Entrance", "--description", PAIR);
  await ok("device", "add", job, "--block", "DS", "--sheet", "B01", "--at", "19,14", "--location", "Front office desk");
}

beforeAll(async () => { await norwood("Norwood"); });

const ic = (job: string) => doc(job).devices.find((one) => one.name === "IC-1-01")!;

describe("gap 1: A45 buys and draws no security relay", () => {
  it("marks A45 as needing none, and still passes the circuit checker", () => {
    const a45 = byId("lib-door-a45");
    expect(a45.wiring!.noSecurityRelay).toBe(true);
    expect(checkCircuit(a45.wiring!).problems.filter((p) => !p.excepted)).toEqual([]);
  });

  it("buys no ACC-IOX-RELAY or relay supply, and the detail draws no relay", async () => {
    const d = doc("Norwood");
    expect(buysSecurityRelay(d as never, ic("Norwood"))).toBe(false);
    const typical = d.typicals.find((t) => ic("Norwood").typical?.kind === "ref" && t.id === (ic("Norwood").typical as { typicalId: string }).typicalId)!;
    expect(withBoughtSecurityRelay(d as never, typical)).toBe(typical);
    const bom = JSON.stringify(await ok("schedule", "show", "Norwood", "bom"));
    expect(bom).not.toContain("ACC-IOX-RELAY");
    expect(bom).not.toContain("Supply for the Security Relay");
  });

  it("still buys one for A9, where five EDC jobs do", async () => {
    await ok("job", "new", "Single", "--name", "Single");
    await ok("device", "add", "Single", "--block", "IC", "--sheet", "B01", "--at", "2,2", "--typical", "library:A9");
    const d = doc("Single");
    expect(buysSecurityRelay(d as never, d.devices[0]!)).toBe(true);
  });
});

describe("gap 2: the front door runs one composite home", () => {
  it("takes A1 and one L, its L1 and L4 legs on the lock supply", async () => {
    const a45 = byId("lib-door-a45");
    expect(a45.defaultCable).toMatchObject({ kind: "list", items: [{}, {}] });
    const legs = Object.fromEntries(a45.wiring!.cables.map((c) => [c.code, c.home]));
    expect(legs).toMatchObject({ L1: "To Lock Power Supply", L4: "To Lock Power Supply", L2: "To Video Intercom", L3: "To Video Intercom", A1: "To PoE Switch (By Others)" });
    expect(Object.keys(legs).some((code) => /^E/.test(code))).toBe(false);
    const cable = await ok("schedule", "show", "Norwood", "cable");
    const rows = cable.groups.flatMap((g: any) => g.rows).filter((r: any) => r.devices?.includes("IC-1-01")).map((r: any) => r.cells.Cable);
    expect(rows.sort()).toEqual(["A1", "L1 (L)", "L2 (L)", "L3 (L)", "L4 (L)"]);
  });
});

describe("bug 4: the riser draws the intercom off the switch, its supply runs to the supply", () => {
  it("puts the intercom on the network side and forks its L to the lock supply", () => {
    const model = buildRiserModel(doc("Norwood") as never);
    const id = ic("Norwood").id;
    const group = model.groups.find((g) => g.deviceIds.includes(id))!;
    expect(group.side).toBe("left");
    const closet = model.closets.find((c) => c.closet.id === group.closetId)!;
    expect(closet.direct?.some((run) => run.lines.join(" ") === "Lock Power Supply" && run.code === "(1) L")).toBe(true);
    // The readers' composites still land on the ACP.
    expect(model.groups.filter((g) => g.side === "right").flatMap((g) => g.deviceIds).length).toBe(2);
  });
});

describe("bug 2 and 3: a Model that is not the Typical's intercom, and two controllers on one door", () => {
  it("says so on device set and in job check", async () => {
    await norwood("Clash");
    const set = await ok("device", "set", "Clash", "IC-1-01", "--model", "TD52");
    expect(set.hints.join(" ")).toContain("IC-1-01's Model says TD52, but its Typical");
    expect(set.hints.join(" ")).toContain("draws a TD53");
    await ok("device", "add", "Clash", "--block", "CR", "--sheet", "B01", "--at", "15,20", "--door", "Front Entrance", "--description", PAIR);
    const warnings = issueWarnings(doc("Clash"));
    expect(warnings.some((w) => /^IC-1-01's Model says TD52/.test(w))).toBe(true);
    expect(warnings.some((w) => /^CR-1-03 and IC-1-01 both control door Front Entrance/.test(w))).toBe(true);
  });

  it("says nothing on the job as EDC built it", () => {
    const warnings = issueWarnings(doc("Norwood"));
    expect(warnings.some((w) => /Model says|both control door/.test(w))).toBe(false);
  });
});

describe("labor b to d: exterior entrances, no master station for a Wi-Fi iPad, the TD53's CAT 6 run", () => {
  const qty = (job: string, rate: string) => laborEstimate(doc(job)).lines.filter((one) => one.rate === rate).reduce((sum, one) => sum + one.qty, 0);

  it("counts every entrance leaf as exterior", () => {
    expect(qty("Norwood", "ac.side.exterior")).toBe(6);
    expect(qty("Norwood", "ac.side.interior")).toBe(0);
  });

  it("keeps a vestibule's inner door inside", async () => {
    await ok("job", "new", "Vestibule", "--name", "Vestibule");
    await ok("device", "add", "Vestibule", "--block", "ACP", "--sheet", "B01", "--at", "10,10", "--model", "AC12");
    await ok("device", "add", "Vestibule", "--block", "CR", "--sheet", "B01", "--at", "2,2", "--location", "Main Entrance Vestibule, Inner Door", "--typical", "library:A6");
    expect(qty("Vestibule", "ac.side.exterior")).toBe(0);
  });

  it("adds no intercom master station rows for an iPad desk station", () => {
    expect(qty("Norwood", "ac.intercom.mount")).toBe(0);
    expect(qty("Norwood", "ac.intercom.setup")).toBe(0);
  });

  it("counts the TD53's CAT 6 run beside the AC43's", () => {
    const lines = laborEstimate(doc("Norwood")).lines.filter((one) => one.rate === "ac.board.run");
    expect(lines.reduce((sum, one) => sum + one.qty, 0)).toBe(2);
    expect(lines.flatMap((one) => one.devices)).toContain("IC-1-01");
  });
});
