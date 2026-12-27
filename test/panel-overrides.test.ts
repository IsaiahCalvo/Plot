import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { onePanel } from "./sample-one-panel.ts";
import { landingWords, panelJob, powerBudget, type PanelBuild } from "../src/document/panel-layout/index.ts";
import { terminationTable } from "../src/document/panel-layout/draw-tables.ts";
import { panelPortKey } from "../src/document/panel-layout/hand.ts";
import { portFor, swapPorts } from "../src/document/panel-layout/drop-port.ts";
import { accessSchedule } from "../src/document/set-schedules/access.ts";
import { refOfDevice, whereShown } from "../src/document/where-shown.ts";
import { overridesOnSheet, overrideRows } from "../src/document/overrides-list.ts";
import { panelSheetColumn } from "../src/document/panel-sheets.ts";
import { panelSection } from "../src/sheet/panel-fields.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

/** Slice 11 of docs/ui/ux-architecture/BUILD-PLAN.md: panel port and supply overrides. */

let school: PlotDocument | null = null;
// One ACP, as the panel tests were written for (test/sample-one-panel.ts).
const sample = (): PlotDocument => (school ??= onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))));
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const id = (doc: PlotDocument, name: string): string => doc.devices.find((device) => device.name === name)!.id;
const sheet = (doc: PlotDocument, sheetId: string): Sheet => doc.sections.flatMap((section) => section.sheets).find((one) => one.id === sheetId)!;
const acp = (doc: PlotDocument): PanelBuild => panelJob(doc).builds.find((build) => build.panel.tag === "ACP-1-01")!;
/** "CR-1-06:A1 CR-1-02:A2 …": each door's lead tag on its board and port. */
const ports = (doc: PlotDocument): string => acp(doc).landings.map((l) => `${l.door.lead.name}:${l.board?.position ?? "-"}${l.port}`).join(" ");
const findings = (doc: PlotDocument): string[] => panelJob(doc).findings.map((one) => one.text);
const move = (doc: PlotDocument, name: string, board: string | null, port: number | null): PlotDocument => act(doc, { type: "setPanelPort", doorId: id(doc, name), board, port });
const accessRow = (doc: PlotDocument, door: string): readonly string[] =>
  accessSchedule(doc as never).groups.flatMap((group) => group.rows).find((row) => row.cells.includes(door))!.cells;
const PLOT = "CR-1-06:A1 CR-1-02:A2 CR-1-03:B1 CR-1-04:B2 CR-1-05:C1 CR-1-01:C2";

// Building the Sample School takes seconds, longer under load: once, with room to spare.
beforeAll(() => {
  sample();
}, 180000);

describe("a door's board and port", { timeout: 60000 }, () => {
  it("says where a door dragged onto a board lands, or why it can't (H page drag)", () => {
    const doc = sample();
    const build = acp(doc);
    const landing = build.landings.find((l) => l.door.lead.name === "CR-1-06")!;
    expect(portFor(build, landing, "A")).toEqual({ why: "Already on board A" });
    expect(portFor(build, landing, "B")).toEqual({ why: "Board B is full: drop on a door's row to swap" });
    expect(portFor(build, landing, "Z")).toEqual({ why: "Board Z is not on ACP-1-01" });
    // Dropped on another door's row, the two trade ports in one step.
    const other = build.landings.find((l) => l.door.lead.name === "CR-1-04")!;
    const swap = swapPorts(build, landing, other);
    if (!("actions" in swap)) throw new Error(swap.why);
    const after = swap.actions.reduce((one, action) => act(one, action), doc);
    const where = Object.fromEntries(ports(after).split(" ").map((p) => p.split(":") as [string, string]));
    expect([where["CR-1-06"], where["CR-1-04"]]).toEqual(["B2", "A1"]);
    expect(findings(after)).toEqual([]);
  });

  it("leaves Plot's ports as they were when he picked none", () => {
    expect(ports(sample())).toBe(PLOT);
    expect(findings(sample())).toEqual([]);
  });

  it("moves CR-1-02 to Reader 1 on board B: H01, its Termination Schedule, I01 and the door's panel follow", () => {
    const before = sample();
    const doc = move(before, "CR-1-02", "B", 1);
    // His pick takes the port; Plot moves its own pick (CR-1-03) to the port he freed.
    expect(ports(doc)).toBe("CR-1-06:A1 CR-1-03:A2 CR-1-02:B1 CR-1-04:B2 CR-1-05:C1 CR-1-01:C2");
    expect(acp(doc).landings.find((l) => l.door.lead.name === "CR-1-02")!.pinned).toBe(true);
    expect(findings(doc)).toEqual([]);
    // H01's Termination Schedule and its drawing.
    const row = terminationTable(acp(doc), () => null).rows.find((one) => one[2] === "D-1-02")!;
    expect(row.slice(0, 4)).toEqual(["B", "MR52", "D-1-02", "Reader 1"]);
    const h2 = (one: PlotDocument) => panelSheetColumn(one, sheet(one, "H1"), () => null)!.hash;
    expect(h2(doc)).not.toBe(h2(before));
    expect(whereShown(doc, refOfDevice(id(doc, "CR-1-02"))).find((place) => place.number === "H01")?.words).toBe("Board B, Reader 1");
    // I01: the Access schedule's board and its terminations (Reader 1 takes inputs 1 and 2).
    const access = accessRow(doc, "D-1-02");
    expect(access).toContain("B (MR52)");
    expect(access.join(" ")).toContain("CR(L1)-Reader 1 / DC(L3)-Reader 1 IN1 / REX(L2)-Reader 1 IN2");
    expect(accessRow(doc, "D-1-03")).toContain("A (LP1502)");
    // The door's "Lands on", and its Port field with the dot and "Use Plot's port".
    expect(landingWords(panelJob(doc), id(doc, "CR-1-02"))).toBe("ACP-1-01, MR52 Position B, Reader 1, lock on LPS1-1-01 Output 2");
    const card = panelSection(doc, doc.devices.find((device) => device.name === "CR-1-02")!);
    expect(card).toContain("ACP-1-01, Reader 1, lock on LPS1-1-01 Output 2");
    expect(card).toContain('value="B|1" selected');
    expect(card).toContain("ov-dot");
    expect(card).toContain(`data-pc-reset="${panelPortKey(id(doc, "ACP-1-01"), id(doc, "CR-1-02"))}"`);
    expect(panelSection(before, before.devices.find((device) => device.name === "CR-1-02")!)).toContain("Reader 2 on board A (Plot's pick)");
  });

  it("says when his pick clashes: Reader 1 on board B already has CR-1-03", () => {
    let doc = move(sample(), "CR-1-03", "B", 1);
    doc = move(doc, "CR-1-02", "B", 1);
    // The first pick keeps the port; the second goes to Plot's next free port, and the check says so.
    expect(ports(doc)).toBe(PLOT);
    expect(findings(doc)).toEqual([
      "Port taken: Reader 1 on board B already has CR-1-03 (D-1-03), so CR-1-02 (D-1-02) goes to Reader 2 on board A. Pick a free port for CR-1-02.",
    ]);
    expect(findings(doc)[0]).toContain("Reader 1 on board B already has CR-1-03");
  });

  it("refuses a port the board does not have, in plain words", () => {
    const doc = sample();
    expect(() => move(doc, "CR-1-02", "B", 3)).toThrow("Board B is an MR52. It has Reader 1 and Reader 2.");
    expect(() => move(doc, "CR-1-02", "D", 1)).toThrow("ACP-1-01 has boards A, B and C. Pick one of them.");
    expect(() => move(doc, "C-1-01", "A", 1)).toThrow(/lands on no panel/);
  });

  it("gives the door back to Plot in one step, and Reset does the same", () => {
    const doc = move(sample(), "CR-1-02", "B", 1);
    expect(ports(move(doc, "CR-1-02", null, null))).toBe(PLOT);
    expect(ports(act(doc, { type: "resetOverride", key: panelPortKey(id(doc, "ACP-1-01"), id(doc, "CR-1-02")) }))).toBe(PLOT);
    expect(move(sample(), "CR-1-02", null, null)).toBe(sample());
  });

  it("keeps his pick through a save, and when Plot moves the door's neighbours", () => {
    const doc = move(sample(), "CR-1-02", "C", 2);
    const reopened = parsePlot(serializePlot(doc));
    // Only the door he took the port from moves, into the port he freed (bughunt 15: the rest stay put).
    expect(ports(reopened)).toBe("CR-1-06:A1 CR-1-01:A2 CR-1-03:B1 CR-1-04:B2 CR-1-05:C1 CR-1-02:C2");
    // Hiding board A leaves four ports for six doors: his pick stays, the check names the two left out.
    const hidden = act(reopened, { type: "setPanelBoard", panelId: "ACP-1-01", position: "A", hidden: true });
    expect(ports(hidden)).toContain("CR-1-02:C2");
    expect(findings(hidden).some((text) => text.startsWith("No port: 2 doors"))).toBe(true);
  });
});

describe("a supply's model and the boards", { timeout: 60000 }, () => {
  it("swaps LPS1 for a LifeSafety FPO250: the budget, the Panel Type and the page card follow", () => {
    const doc = act(sample(), { type: "setPanelSupply", panelId: id(sample(), "ACP-1-01"), supply: "LPS1", model: "FPO250-M8" });
    const lps = acp(doc).supplies.find((one) => one.tag === "LPS1-1-01")!;
    expect(lps.product.model).toBe("FPO250-M8");
    expect(lps.plot?.model).toBe("AL600ULACM");
    expect(powerBudget(acp(doc)).find((row) => row.supply === "LPS1-1-01")).toMatchObject({ product: "LifeSafety Power FPO250-M8", capacityMa: 20000 });
    expect(overridesOnSheet(doc, sheet(doc, "H1")).map((row) => row.words)).toEqual(["Supply model: LPS1-1-01 is LifeSafety Power FPO250-M8 (Plot's: AL600ULACM)"]);
    // Picking Plot's own model again is no change: it follows Plot.
    const back = act(doc, { type: "setPanelSupply", panelId: "ACP-1-01", supply: "LPS1-1-01", model: "Altronix AL600ULACM" });
    expect(back.overrides).toBeUndefined();
    expect(() => act(doc, { type: "setPanelSupply", panelId: "ACP-1-01", supply: "LPS1", model: "XYZ-9" })).toThrow(/Plot doesn't know the supply XYZ-9/);
    expect(() => act(doc, { type: "setPanelSupply", panelId: "ACP-1-01", supply: "LPS7", model: "FPO250-M8" })).toThrow("ACP-1-01 has LPS1 and DPS1. Pick one of them.");
  });

  it("takes a supply off with none, and --plot puts it back (Ringwood Cooper, job 89)", () => {
    const panelId = id(sample(), "ACP-1-01");
    const doc = act(sample(), { type: "setPanelSupply", panelId, supply: "LPS1", model: "none" });
    expect(acp(doc).supplies.map((one) => one.tag)).toEqual(["DPS1-1-01"]);
    expect(acp(doc).batteries.length).toBeLessThan(acp(sample()).batteries.length);
    const back = act(doc, { type: "setPanelSupply", panelId, supply: "LPS1", model: null });
    expect(acp(back).supplies.map((one) => one.tag)).toEqual(acp(sample()).supplies.map((one) => one.tag));
  });

  it("adds a board, hides one, takes the added one out, each in one step", () => {
    const panelId = id(sample(), "ACP-1-01");
    let doc = act(sample(), { type: "addPanelBoard", panelId, model: "MR52" });
    expect(acp(doc).boards.map((b) => `${b.position}${b.product.model}${b.added ? "+" : ""}`)).toEqual(["ALP1502", "BMR52", "CMR52", "DMR52+"]);
    doc = act(doc, { type: "setPanelBoard", panelId, position: "C", hidden: true });
    // C's two doors move to the added board D; the letters stay Plot's.
    expect(ports(doc)).toBe("CR-1-06:A1 CR-1-02:A2 CR-1-03:B1 CR-1-04:B2 CR-1-05:D1 CR-1-01:D2");
    expect(acp(doc).hiddenBoards?.map((b) => b.position)).toEqual(["C"]);
    expect(overrideRows(doc).map((row) => row.words)).toEqual(["Added board: D (MR52) on ACP-1-01", "Hid board: C (MR52) on ACP-1-01"]);
    const out = act(doc, { type: "setPanelBoard", panelId, position: "D", hidden: true });
    expect(acp(out).boards.map((b) => b.position)).toEqual(["A", "B"]);
    expect(findings(out).some((text) => text.startsWith("No port: 2 doors"))).toBe(true);
    const shown = act(out, { type: "setPanelBoard", panelId, position: "C", hidden: false });
    expect(ports(shown)).toBe(PLOT);
    expect(() => act(doc, { type: "addPanelBoard", panelId, model: "AC42" })).toThrow("ACP-1-01 takes LP1502, MP1502, LP1501, MP1501, MR52 and MR16IN. Pick one of them.");
  });

  it("lists his panel changes on H01's page card and in the ACP's panel", () => {
    const doc = move(sample(), "CR-1-02", "B", 1);
    expect(overridesOnSheet(doc, sheet(doc, "H1")).map((row) => row.words)).toEqual(["Moved door: CR-1-02 (D-1-02) to Reader 1 on board B"]);
    const acpCard = panelSection(doc, doc.devices.find((device) => device.name === "ACP-1-01")!);
    expect(acpCard).toContain("Moved door: CR-1-02 (D-1-02) to Reader 1 on board B");
    expect(acpCard).toContain('data-panel-hand="supply"');
    expect(acpCard).toContain('data-panel-hand="add"');
  });
});

describe("plot panel port|supply|board", { timeout: 120000 }, () => {
  it("moves a door, says who Plot moved, and the clash, from the command line", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-panel-hand-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: sample(), path: path.join(root, "School", "School.plt") });
      const run = async (...argv: string[]) => {
        const reply = await runCommand(root, ["panel", ...argv]);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as { landsOn?: string; moved?: string[]; findings: string[]; changed: boolean };
      };
      const moved = await run("port", "School", "CR-1-02", "--board", "B", "--port", "Reader 1");
      expect(moved.landsOn).toBe("ACP-1-01, MR52 Position B, Reader 1, lock on LPS1-1-01 Output 2");
      expect(moved.moved).toEqual(["CR-1-03 (D-1-03) moves to ACP-1-01, Reader 2 on board A"]);
      expect(moved.findings).toEqual([]);
      await expect(run("port", "School", "CR-1-02", "--board", "B", "--port", "Reader 3")).rejects.toThrow("Board B is an MR52. It has Reader 1 and Reader 2.");
      await run("port", "School", "CR-1-02", "--plot");
      await run("port", "School", "CR-1-03", "--board", "B", "--port", "1");
      const clash = await run("port", "School", "CR-1-02", "--board", "B", "--port", "Reader 1");
      expect(clash.findings[0]).toContain("Reader 1 on board B already has CR-1-03");
      expect((await run("supply", "School", "ACP-1-01", "LPS1", "--model", "FPO250-M8")).changed).toBe(true);
      expect((await run("board", "School", "ACP-1-01", "--add", "MR52")).changed).toBe(true);
      const show = (await runCommand(root, ["panel", "show", "School", "ACP-1-01"])) as { ok: true; result: { boards: { position: string }[]; supplies: { model: string }[] } };
      expect(show.result.boards.map((b) => b.position)).toEqual(["A", "B", "C", "D"]);
      expect(show.result.supplies[0]!.model).toBe("FPO250-M8");
      const list = (await runCommand(root, ["override", "list", "School"])) as { ok: true; result: { count: number } };
      expect(list.result.count).toBe(4);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
