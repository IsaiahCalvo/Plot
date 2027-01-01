// Bughunt 16: bughunt 15's left list, then a retail store with a small warehouse (docs/ui/build-v4/BUGHUNT-16.md).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import type { PanelHost } from "../src/document/panel-layout/doors.ts";
import { isSwitchPort, networkCellProblem, networkWarnings } from "../src/document/issue-network.ts";
import { resolveRef } from "../src/document/note-refs.ts";
import { refChoices } from "../src/document/note-ref-choices.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { onwardText } from "../src/document/riser/riser-draw-backbones.ts";
import { missingPlotWords } from "../src/document/boot-plot.ts";

let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should have failed`);
  return reply.error;
}
const docOf = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
type Rows = { rows: { cells: Record<string, string> }[]; heading?: string };
const groupsOf = async (job: string, table: string): Promise<Rows[]> => {
  const shown = (await ok("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return shown.groups ?? [shown];
};
const cells = async (job: string, table: string) => (await groupsOf(job, table)).flatMap((g) => g.rows.map((r) => r.cells));

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh16-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 16: left from bughunt 15", { timeout: 180000 }, () => {
  const JOB = "Left";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Annex", "--floor", "1");
    await ok("sheet", "plan", JOB, "B02", "--file", PLAN);
    await ok("sheet", "building", JOB, "B01", "--building", "Main");
    await ok("sheet", "building", JOB, "B02", "--building", "Annex");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120", "--building", "Main");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "110", "--building", "Main");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "140", "--building", "Annex");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "16.2,13.8", "--at", "18.2,13.8", "--location", "Sales");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "16.2,15.6", "--door", "100");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "17.4,6.8");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "16.2,15.6", "--door", "200");
  }, 180000);

  it("buys no new camera for a relocated one, but keeps its cable", async () => {
    await ok("device", "status", JOB, "C-1-02", "relocate", "--to", "20,13.8");
    const groups = await groupsOf(JOB, "bom");
    const heads = groups.map((g) => g.heading);
    expect(heads).toContain("Relocate");
    const devices = groups.find((g) => g.heading === "Blocks")!.rows.map((r) => r.cells);
    const camera = devices.find((row) => row.Item === "N2");
    expect(camera?.Qty).toBe("1");
    const moved = groups.find((g) => g.heading === "Relocate")!.rows[0]!.cells;
    expect(moved.Where).toBe("C-1-02");
    expect(moved.Description).toBe("Existing Cameras: move and run new cable");
    expect(moved.Qty).toBe("1");
    // Its cable still counts: two camera runs.
    const cables = await cells(JOB, "cable");
    expect(cables.filter((row) => /^C-1-0[12]$/.test(row.From ?? "")).length).toBe(2);
    await ok("undo", JOB);
  });

  it("says what to do for a door in a building with no panel, and names the panel when there is one", async () => {
    const none = panelJob(docOf(JOB) as unknown as PanelHost).findings.map((f) => f.text).join("\n");
    // Tags restart in each building (KAL-632): the Annex door is the Annex's own CR-1-01.
    // Main's panel keeps to its own closet, so the Annex door lands on none, and Issue asks for one there (KAL-1008).
    expect(none).toContain("No panel: 1 door (200) runs to IDF 1, Annex, which has no access panel.");
    expect(none).toContain('plot panel place <job> "IDF 1, Annex"');
    // A panel that takes every closet's doors still does, and Issue says its cables cross the site.
    await ok("panel", "set", JOB, "ACP-1-01", "--doors", "any");
    const shared = panelJob(docOf(JOB) as unknown as PanelHost).findings.map((f) => f.text).join("\n");
    expect(shared).toContain("Other building: CR-1-01 is in Annex, but it lands on ACP-1-01 in Main.");
    expect(shared).toContain("Annex has no panel. Drop an ACP on one of its plans, and its doors land on it.");
    await ok("undo", JOB);
    // He pins the door to Main's panel while the Annex has its own: the words name the Annex panel.
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B02", "--at", "17.4,6.8");
    expect(await fails("panel", "assign", JOB, "CR-1-01", "--panel", "Main/ACP-1-01")).toMatch(/more than one building.*Annex\/CR-1-01/);
    await ok("panel", "assign", JOB, "Annex/CR-1-01", "--panel", "Main/ACP-1-01");
    const pinned = panelJob(docOf(JOB) as unknown as PanelHost).findings.map((f) => f.text).join("\n");
    // Annex's own panel is its ACP-1-01 too; a bare tag in a door's Panel field means its own building's panel.
    expect(pinned).toContain("Type ACP-1-01 in its Panel field to land it in Annex.");
    await ok("panel", "assign", JOB, "Annex/CR-1-01", "--panel", "Annex/ACP-1-01");
    const home = panelJob(docOf(JOB) as unknown as PanelHost).findings.map((f) => f.text).join("\n");
    expect(home).not.toContain("Other building: CR-1-01 is in Annex");
    await ok("undo", JOB);
    await ok("undo", JOB);
    await ok("undo", JOB);
  });

  it("names the building on a wall layout note link when two buildings have an IDF 1", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "16.2,13.8", "--location", "Dock");
    await ok("device", "set", JOB, "Main/C-1-01", "--closet", "IDF 1, Main");
    // Two racks on bare walls share one Sheet, and each closet's link finds that Sheet.
    const both = docOf(JOB);
    const onShared = ["wall:IDF 1, Main", "wall:IDF 1, Annex"].map((key) => resolveRef(both, "sheet", key));
    expect(onShared.every((ref) => ref.ok)).toBe(true);
    // A box on the wall beside the rack, so each IDF 1 keeps a Sheet of its own: two racks on bare walls share one (wall-page-share.test.ts).
    for (const name of ["IDF 1, Main", "IDF 1, Annex"]) await ok("gear", "add", JOB, name, "AL600");
    const doc = docOf(JOB);
    const walls = refChoices(doc).filter((choice) => choice.group === "Wall layouts").map((choice) => choice.token);
    expect(walls).toContain("{sheet:wall:IDF 1, Main}");
    expect(walls).toContain("{sheet:wall:IDF 1, Annex}");
    expect(walls).toContain("{sheet:wall:MDF}");
    const main = resolveRef(doc, "sheet", "wall:IDF 1, Main");
    const annex = resolveRef(doc, "sheet", "wall:IDF 1, Annex");
    expect(main.ok && annex.ok).toBe(true);
    expect(main.text).not.toBe(annex.text);
  });

  it("keeps each board supply at or under 80 percent, and warns past it", async () => {
    const MERC = "Mercury";
    await ok("job", "new", MERC, "--name", MERC);
    await ok("sheet", "plan", MERC, "B01", "--file", PLAN);
    await ok("closet", "add", MERC, "--floor", "1", "--room", "120");
    const doors = ["101", "102", "103", "104", "105", "106", "110", "111", "112", "113"];
    const file = path.join(root, "mercury.json");
    writeFileSync(file, JSON.stringify(doors.map((door, i) => ({ block: "CR", sheet: "B01", at: `${11 + i},${i % 2 ? 9 : 14}`, door, typical: "A1" }))));
    await ok("device", "add", MERC, "--from", file);
    await ok("device", "add", MERC, "--block", "ACP", "--sheet", "B01", "--at", "17.4,6.8");
    const shown = await ok("panel", "show", MERC, "ACP-1-01");
    const boards = shown.budget.filter((row: { supply: string }) => /^DPS/.test(row.supply));
    for (const row of boards) expect(row.totalMa).toBeLessThanOrEqual(row.capacityMa * 0.8);
    expect(shown.findings.join(" ")).not.toContain("Over 80 percent");
    // A lock supply of 2.8 A carrying eight 300 mA locks (86 percent): Issue says so, and what to do.
    // The ten locks now share one 16-output Maximal33D (550 Madison SEC-G02, G04; Galaxy FPO250; owner OK 2026-12-02), so it shrinks to 3.5 A for the same 86 percent.
    const build = panelJob(docOf(MERC) as unknown as PanelHost).builds[0]!;
    const old = build.supplies.find((s) => s.tag === "LPS1-1-01")!;
    const small = { ...old, product: { ...old.product, amps: 3.5 } };
    const tight = {
      ...build,
      supplies: build.supplies.map((s) => (s === old ? small : s)),
      landings: build.landings.map((l) => (l.lockOutput?.supply === old ? { ...l, lockOutput: { ...l.lockOutput, supply: small } } : l)),
    };
    const words = checkPanel(tight).map((f) => f.text).join("\n");
    expect(words).toContain("Over 80 percent: LPS1-1-01 (Altronix Maximal33D) carries 3,000 mA of the 3,500 mA it gives (86 percent). Keep a supply at or under 2,800 mA");
    expect(words).not.toContain("Over budget");
  });

  it("checks a typed switch port", async () => {
    for (const good of ["12", "1/1/12", "Gi1/0/3", "SFP 1", "SFP+ 2", "PoE 3", "Uplink 1"]) expect(isSwitchPort(good)).toBe(true);
    for (const bad of ["abc", "-3", "0", "12a", "port"]) expect(isSwitchPort(bad)).toBe(false);
    expect(networkCellProblem("switchPort", "abc")).toBe("Type a port number like 12, or a port name like SFP 1");
    await ok("device", "set", JOB, "Main/C-1-01", "--switch", "SW-MDF", "--switchPort", "abc");
    const warned = networkWarnings(docOf(JOB)).map((w) => w.text);
    expect(warned).toContain('Switch port "abc" is not a port. Type a port number like 12, or a port name like SFP 1.');
    await ok("undo", JOB);
  });
});

describe("bughunt 16: a retail store and its warehouse", { timeout: 180000 }, () => {
  const JOB = "Retail";
  const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
  let added: any;
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Warehouse", "--floor", "1");
    await ok("sheet", "plan", JOB, "B02", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Site Plan", "--floor", "1");
    await ok("sheet", "plan", JOB, "B03", "--file", AERIAL, "--fit");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "111");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B02", "--at", "21.7,10.8");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "16.2,15.9", "--door", "100", "--location", "Main Entry");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "17.9,7.6", "--location", "MDF");
    // The store's one panel serves the warehouse's closet too.
    await ok("panel", "set", JOB, "ACP-1-01", "--doors", "any");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "16.2,9.8", "--location", "Sales Floor");
    const preset = path.join(root, "d2.json");
    await ok("spec", "preset", "Door D2", "--out", preset);
    added = await ok("typical", "new", JOB, "--kind", "door", "--wiring", preset);
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "10.7,12.8", "--at", "10.7,15.5", "--typical", "D2", "--location", "Dock Door");
    await ok("device", "add", JOB, "--block", "IC", "--sheet", "B02", "--at", "22.8,8.2", "--door", "160", "--location", "Back Door");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "16.2,9.8", "--location", "Warehouse");
    await ok("device", "add", JOB, "--block", "CD63", "--sheet", "B03", "--at", "8,6", "--typical", "N12", "--closet", "IDF 1", "--location", "Parking Lot");
    await ok("closet", "land-all", JOB);
  }, 180000);

  it("names the Typical it made by the code it ends with", () => {
    expect(added.label).toBe("Add Typical D2");
    // Its title names no detail, so the Legend reads it by its main parts.
    const d2 = docOf(JOB).typicals.find((t) => t.family === "D" && t.number === 2)!;
    expect(d2.subtitle).toBe("Card Reader, Roll-Up Door Operator, Door Contact");
  });

  it("sends the warehouse to the IDF its own plan shows, and the store to the MDF", async () => {
    const rows = (await ok("device", "list", JOB)) as { device: string; closet: string; patch: { switch?: string } }[];
    const of = (tag: string) => rows.find((row) => row.device === tag)!;
    expect(of("C-1-01").closet).toBe("MDF");
    expect(of("C-1-02").closet).toBe("IDF 1");
    expect(of("C-1-02").patch.switch).toBe("SW-IDF 1");
    expect(of("IC-1-01").patch.switch).toBe("SW-IDF 1");
    expect(of("CR-1-02").closet).toBe("IDF 1");
  });

  it("gives each roll-up door its own cable tags", async () => {
    const tags = (await cells(JOB, "cable")).filter((row) => /^CR-1-0[23]$/.test(row.From ?? "")).map((row) => row["Cable Tag"] ?? row.Tag);
    expect(tags).toContain("CR-310-R0102");
    expect(tags).toContain("CR-310-R0103");
    expect(new Set(tags).size).toBe(tags.length);
  });

  it("hangs a lock supply for the intercom door's strike on a Verkada panel", async () => {
    const shown = await ok("panel", "show", JOB, "ACP-1-01");
    expect(shown.supplies.map((s: { tag: string }) => s.tag)).toEqual(["LPS1-1-01"]);
    const ic = (await cells(JOB, "cable")).filter((row) => row.From === "IC-1-01");
    const lock = ic.find((row) => row.Cable === "L4")!;
    expect(Object.values(lock)).toContain("LPS1-1-01");
    const contact = ic.find((row) => row.Cable === "L3")!;
    expect(Object.values(contact)).toContain("IC-1-01, Back Door");
    expect(Object.values(contact)).toContain("Estimate: at the door");
    expect(Object.values(contact)).toContain("10 ft");
    const warned = setWarnings(docOf(JOB) as never).map((w) => setWarningText(w)).join("\n");
    expect(warned).not.toMatch(/DC-D-01-04/);
  });

  it("names two closets' switches by what they are on the Bill of Materials, and says when a linked PLT is gone", async () => {
    const head = (await groupsOf(JOB, "bom")).find((g) => g.heading === "Head End")!.rows.map((r) => r.cells);
    const switches = head.find((row) => /SW-MDF/.test(row.Where ?? ""))!;
    expect(switches.Item).toBe("Network Switch");
    expect(switches.Qty).toBe("2");
    expect(missingPlotWords("Retail/Old Name.plt", ["Retail/Retail.plt"])).toBe("Old Name.plt is not in the jobs folder any more. It may have been renamed or moved. Pick it from the list.");
    expect(missingPlotWords("Retail/Retail.plt", ["Retail/Retail.plt"])).toBe("");
  });

  it("sends only the intercom door's lock cables on over the backbone, not its network cable", () => {
    const doc = docOf(JOB);
    const model = buildRiserModel(doc as unknown as RiserHost);
    const idf = model.closets.find((info) => info.closet.name === "IDF 1")!;
    const words = onwardText(idf.onward, { cableTypes: doc.cableTypes, model });
    expect(words).toContain("(1) L4");
    expect(words).toContain("(1) E1");
    expect(words).not.toContain("A1");
  });
});
