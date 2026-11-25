import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { laborEstimate } from "../src/document/labor/estimate.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { buysSecurityRelay } from "../src/document/security-relay-printed.ts";
import { typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";
import { typicalWiring } from "../src/document/typical-gen-input.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Blind test set 4 job 02, EDC's Norwood modular building (KAL-612 fixes 58):
 * /mnt/project-files/blind-test-4/02-norwood-trailer-doors/plot-result/gaps.md. Three pairs of doors with crash bars
 * and a removable mullion: a 24 V HES 9500 on the mullion for each leaf, both on one AL600ULACMCB output, one 0E-RXD
 * REX a door; the front door's TD53 is its own controller.
 */

const lib = () => builtinTypicalsLibrary().typicals;
const byId = (id: string) => lib().find((x) => x.id === id)!;

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-f58-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 600)).toBe(true); return r.result; };
const doc = (job: string) => openJob(root, job).document;
const typicalOf = (job: string, tag: string) => {
  const d = doc(job);
  const device = d.devices.find((one) => one.name === tag)!;
  const id = device.typical?.kind === "ref" ? device.typical.typicalId : d.stencil.blocks.find((b) => b.id === device.blockId)?.defaultTypicalId;
  return d.typicals.find((t) => t.id === id);
};
const PAIR = "Pair of doors, crash bars both leaves, removable center mullion";

/** A Verkada job: an MDF with an ACP, two side doors and the front intercom, all dropped by their words. */
async function norwood(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "30,16");
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "30.5,16", "--model", "AC43");
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "2,13", "--location", "South Entrance", "--description", PAIR);
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "31,13", "--location", "North Entrance", "--description", PAIR);
  await ok("device", "add", job, "--block", "IC", "--sheet", "B01", "--at", "16,20", "--location", "Front Entrance", "--door", "Front Entrance", "--description", PAIR);
}

describe("gap 1 and 2: the strike pair Typicals, A44 and A45", () => {
  it("pass the circuit checker", () => {
    for (const id of ["lib-door-a44", "lib-door-a45"]) {
      const problems = checkCircuit(byId(id).wiring!).problems.filter((p) => !p.excepted);
      expect(problems, id).toEqual([]);
    }
  });

  it("buy two 24 V HES 9500s and one 0E-RXD a door, keep the crash bars, and buy no EPT-2", () => {
    for (const id of ["lib-door-a44", "lib-door-a45"]) {
      const rows = byId(id).parts;
      expect(rows.find((r) => r.partNumber === "9500-630")).toMatchObject({ maker: "HES", qty: 2, byOthers: false });
      expect(rows.find((r) => r.partNumber === "0E-RXD")).toMatchObject({ maker: "ADI", byOthers: false });
      expect(rows.some((r) => /EPT/.test(r.partNumber))).toBe(false);
      expect(rows.find((r) => /Crash Bar/.test(r.description))).toMatchObject({ byOthers: true, qty: 2 });
      const wiring = byId(id).wiring!;
      expect(wiring.parts.filter((p) => p.kind === "strike").map((p) => p.leaf)).toEqual(["active", "inactive"]);
      expect(wiring.cables.find((c) => c.code === "L4")!.home).toBe("To Lock Power Supply");
    }
  });

  it("key each drawn part to its own row, so a strike never prints as the crash bar's", () => {
    for (const id of ["lib-door-a44", "lib-door-a45"]) {
      const typical = byId(id);
      const keyOf = new Map<string, number>();
      let n = 0;
      for (const p of typical.wiring!.parts) if (p.keyed !== false && !p.keyAs) keyOf.set(p.id, ++n);
      const row = (part: string) => typical.parts.find((r) => r.key === keyOf.get(part))!.description;
      expect(row("ES"), id).toMatch(/Electric Strike/);
      expect(row("REX"), id).toMatch(/Motion/);
      expect(row("EX"), id).toMatch(/Crash Bar/);
    }
  });
});

describe("gap 1 and 2: Plot picks the strike pair for a crash-bar pair", () => {
  it("drops a reader door on A44 and the intercom on A45, from the words alone", async () => {
    await norwood("Pick");
    expect(typicalCode(typicalOf("Pick", "CR-1-01")!)).toBe("A44");
    expect(typicalCode(typicalOf("Pick", "CR-1-02")!)).toBe("A44");
    expect(typicalCode(typicalOf("Pick", "IC-1-01")!)).toBe("A45");
  });

  it("keeps A6 and A9 for a single door, or a pair with no crash bars", async () => {
    await ok("job", "new", "Single", "--name", "Single");
    await ok("device", "add", "Single", "--block", "CR", "--sheet", "B01", "--at", "2,2", "--description", "Office door");
    await ok("device", "add", "Single", "--block", "CR", "--sheet", "B01", "--at", "4,2", "--description", "Pair of doors, lever locks");
    await ok("device", "add", "Single", "--block", "IC", "--sheet", "B01", "--at", "6,2", "--description", "Main entrance");
    expect(typicalCode(typicalOf("Single", "CR-1-01")!)).toBe("A6");
    expect(typicalCode(typicalOf("Single", "CR-1-02")!)).toBe("A6");
    expect(typicalCode(typicalOf("Single", "IC-1-01")!)).toBe("A9");
  });

  it("puts every strike pair on one 24 V AL600ULACMCB in the closet, its relays set dry", async () => {
    const build = panelJob(doc("Pick") as never).builds[0]!;
    expect(build.supplies.map((s) => [s.role, s.product.model])).toEqual([["lock", "AL600ULACMCB"]]);
    expect(build.landings.every((l) => l.lockOutput?.supply.product.model === "AL600ULACMCB")).toBe(true);
    expect(build.intercomLocks?.map((item) => item.door.lead.name)).toEqual(["IC-1-01"]);
    const { voltageSwitches } = await import("../src/document/panel-layout/schedules.ts");
    expect(voltageSwitches(build.landings)).toMatch(/: None \(dry\)$/);
    const { powerBudget } = await import("../src/document/panel-layout/budget.ts");
    // Six strikes at 250 mA (HES at 24 VDC) and the front REX on the supply's AUX (20 mA); the kept bars draw nothing.
    expect(powerBudget(build).find((r) => r.supply.startsWith("LPS"))!.totalMa).toBe(1520);
  });
});

describe("bugs 1 and 2: an intercom whose wiring releases nothing", () => {
  it("buys no security relay and names no relay wire in I01, while a wired intercom still does", async () => {
    await ok("job", "new", "Relay", "--name", "Relay");
    await ok("device", "add", "Relay", "--block", "ACP", "--sheet", "B01", "--at", "10,10", "--model", "AC43");
    await ok("device", "add", "Relay", "--block", "CR", "--sheet", "B01", "--at", "2,2", "--door", "Front", "--typical", "library:A6");
    await ok("device", "add", "Relay", "--block", "IC", "--sheet", "B01", "--at", "3,2", "--door", "Front", "--typical", "library:A9");
    // A9 with its release pair taken off: an intercom on PoE that unlocks the panel door through Command.
    const spec = { ...typicalWiring(typicalOf("Relay", "IC-1-01")!)!, code: "A2" } as any;
    spec.cables = spec.cables.filter((c: any) => c.code !== "E1" && c.code !== "L4" && c.code !== "E2");
    spec.parts = spec.parts.filter((p: any) => p.kind !== "strike" && p.kind !== "rex" && p.kind !== "doorContact" && p.id !== "DC");
    spec.cables = spec.cables.filter((c: any) => c.conductors.every((k: any) => k.to.every((to: any) => spec.parts.some((p: any) => p.id === to.part))));
    const file = path.join(root, "ic-only.json");
    (await import("node:fs")).writeFileSync(file, JSON.stringify(spec));
    await ok("typical", "new", "Relay", "--kind", "door", "--family", "A", "--wiring", file);
    const code = typicalCode(doc("Relay").typicals.find((t) => (t.wiring as any)?.cables?.length === spec.cables.length && t.wiring!.parts.some((p) => p.kind === "intercom"))!);
    await ok("device", "set", "Relay", "IC-1-01", "--typical", code);
    const d = doc("Relay");
    expect(buysSecurityRelay(d as never, d.devices.find((one) => one.name === "IC-1-01")!)).toBe(false);
    const { accessSchedule } = await import("../src/document/set-schedules/access.ts");
    const words = JSON.stringify(accessSchedule(d as never));
    expect(words).toContain("IC-1-01 unlocks this door through the controller in Command, with no relay wire.");
    expect(words).not.toContain("relay into this door's REX input");
    // The library's A9 still buys one: its relay 1 releases the strike.
    await ok("device", "set", "Relay", "IC-1-01", "--typical", "library:A9");
    const back = doc("Relay");
    expect(buysSecurityRelay(back as never, back.devices.find((one) => one.name === "IC-1-01")!)).toBe(true);
  });
});

describe("gap 4: labor for a strike pair and a front door's intercom", () => {
  it("counts each second leaf with a strike as EDC's door row, and as a door in set-up and project management", () => {
    const est = laborEstimate(doc("Pick"));
    const line = (rate: string) => est.lines.filter((one) => one.rate === rate).reduce((sum, one) => sum + one.qty, 0);
    // Three pairs: six door rows of a rim strike, a new install and new wiring (EDC's Norwood calculator, Door Types 1 to 3).
    expect(line("ac.lock.rim")).toBe(6);
    expect(line("ac.door.new")).toBe(6);
    expect(line("ac.wire.new")).toBe(6);
    expect(line("ac.reader.new")).toBe(3);
    expect(line("ac.pm.verkada")).toBe(6);
    expect(line("ac.setup.verkada.door")).toBe(6);
  });

  it("counts a reader door and the intercom joined to it as one reader, of the intercom type", async () => {
    await ok("job", "new", "Joined", "--name", "Joined");
    await ok("device", "add", "Joined", "--block", "ACP", "--sheet", "B01", "--at", "10,10", "--model", "AC43");
    await ok("device", "add", "Joined", "--block", "CR", "--sheet", "B01", "--at", "2,2", "--door", "Front", "--typical", "library:A6");
    await ok("device", "add", "Joined", "--block", "IC", "--sheet", "B01", "--at", "3,2", "--door", "Front", "--typical", "library:A9");
    const est = laborEstimate(doc("Joined"));
    const qty = (rate: string) => est.lines.filter((one) => one.rate === rate).reduce((sum, one) => sum + one.qty, 0);
    expect([qty("ac.reader.new"), qty("ac.type.intercom"), qty("ac.type.reader")]).toEqual([1, 1, 0]);
  });
});

describe("bug 4: --typical none says Issue will stop", () => {
  it("names the Device and the way to pick a Typical", async () => {
    await ok("job", "new", "Bare", "--name", "Bare");
    const out = await ok("device", "add", "Bare", "--block", "IC", "--sheet", "B01", "--at", "2,2", "--typical", "none");
    expect(out.noTypical).toMatch(/^IC-1-01 has no Typical, so Issue stops on it/);
    expect(out.noTypical).toContain("plot device set <job> IC-1-01 --typical <code>");
    const plain = await ok("device", "add", "Bare", "--block", "IC", "--sheet", "B01", "--at", "4,2");
    expect(plain.noTypical).toBeUndefined();
  });
});

describe("gap 5: a free-air job's door details draw no conduit", () => {
  it("prints the free-air callout when a plan note says no conduit, and the Typical's conduit otherwise", async () => {
    const callouts = (job: string) => {
      const d = doc(job);
      const sheets = d.sections.flatMap((s) => s.sheets);
      return sheets.flatMap((sheet) => typicalsOnDetailSheet(d as never, sheet)).filter((t) => t.kind === "door").map((t) => (typicalWiring(t)!.context as { conduit?: string }).conduit);
    };
    expect(callouts("Pick").every((words) => /Conduit/.test(words ?? "") && !/Free Air/.test(words ?? ""))).toBe(true);
    await ok("sheet", "notes", "Pick", "B01", "--add", "Run cable free-air above the corridor drop ceiling and inside the walls. No conduit.");
    const after = callouts("Pick");
    expect(after.length).toBeGreaterThan(0);
    expect(after.every((words) => words === "Cable, Free Air (No Conduit)")).toBe(true);
  });
});

describe("bug 3: plot check on library A32", () => {
  it("finds a spot for the removable mullion", async () => {
    await ok("job", "new", "Mullion", "--name", "Mullion");
    await ok("device", "add", "Mullion", "--block", "CR", "--sheet", "B01", "--at", "2,2", "--typical", "library:A32");
    const check = await ok("check", "Mullion");
    const a32 = check.results.find((r: any) => r.typical === "A32");
    expect(a32.drawing.conflicts).toEqual([]);
    expect(check.pass).toBe(true);
  });
});
