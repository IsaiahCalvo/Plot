import { withSetScheduleSheets } from "../src/document/set-schedules/sheets.ts";
import path from "node:path";
import { readFileSync } from "node:fs";
import { inspectIssuePdf } from "../src/document/pdf-write.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { applyAction, renderIssuePdf } from "../src/document/index.ts";
import { describe, expect, it } from "vitest";
import { parseCableRun } from "../src/document/links/parse.ts";
import { rfBranches } from "../src/document/links/rf.ts";
import { parsePagingPlan } from "../src/document/paging-plan.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

describe("engineering metadata in saved jobs", () => {
  it("keeps legacy links unchanged and totals through and coupled paths", () => {
    expect(parseCableRun({ id: "legacy", cableTypeId: "coax", a: { kind: "open" }, b: { kind: "open" } })).toEqual({
      id: "legacy", cableTypeId: "coax", a: { kind: "open" }, b: { kind: "open" },
    });
    const end = (equipmentId: string, role: string, notes = {}) => ({
      kind: "port", equipmentId, port: role, rf: { role, band: "700 MHz", ...notes },
    });
    const run = (id: string, a: unknown, b: unknown, rfLossDb?: number) =>
      parseCableRun({ id, a, b, cableTypeId: "coax", rfLossDb });
    const feed = run("feed", end("head", "out"), end("tap", "in"), 1);
    const thru = run("thru", end("tap", "thru", { throughLossDb: 0.5 }), end("ant1", "antenna"), 2);
    const coupled = run("tap", end("ant2", "antenna"), end("tap", "coupled", { coupledLossDb: 10 }), 3);
    expect(rfBranches([feed, thru, coupled]).map(({ lossDb }) => lossDb)).toEqual([3.5, 14]);
    expect(rfBranches([feed, { ...thru, rfLossDb: undefined }])[0]?.lossDb).toBeNull();
  });

  it("round-trips a fire alarm interface without requiring it on older jobs", () => {
    const fireAlarmInterface = { relayId: "FA-01", contactState: "NC", supervision: "EOL", priority: "Emergency",
      cause: "Fire alarm active", effect: "Stop routine paging", sheetRef: "FA-201" };
    expect(parsePagingPlan({ zoneColors: true })).toEqual({ zoneColors: true });
    expect(parsePagingPlan({ fireAlarmInterface })).toEqual({ fireAlarmInterface });
    expect(parsePagingPlan({ fireAlarmInterface: { ...fireAlarmInterface, contactState: "COM" } })).toBeNull();
  });
});

const cli = useJob(async (job) => {
  await job.ok("closet", "add", JOB, "--name", "MDF", "--floor", "1", "--backbone", "none");
  await job.ok("closet", "add", JOB, "--name", "IDF", "--floor", "1", "--backbone", "none");
});

describe("issued schedules and rack gear", () => {
  it("reconciles four generated OS2 LC cords with six typed cords and prints backbone endpoints", async () => {
    await cli.ok("riser", "backbone", "add", JOB, "--from", "IDF", "--to", "MDF", "--cables", "(2) N3",
      "--from-port", "PP-1 LC 01", "--to-port", "SW-1 SFP 2");
    const show = (kind: string) => cli.ok("schedule", "show", JOB, kind);
    expect(JSON.stringify(await show("cable"))).toContain("PP-1 LC 01");
    expect(JSON.stringify(await show("cable"))).toContain("SW-1 SFP 2");
    const cordQty = async () => {
      const table = await show("bom");
      return table.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows)
        .filter(({ cells }: { cells: Record<string, string> }) => Object.values(cells).includes("UPDLC-S03"))
        .reduce((sum: number, { cells }: { cells: Record<string, string> }) => sum + Number(cells.Qty), 0);
    };
    expect(await cordQty()).toBe(4);
    await cli.ok("bom", "add", JOB, "--description", "OS2 LC duplex patch cord", "--part", "UPDLC-S03", "--qty", "6");
    expect(await cordQty()).toBe(6);
  });

  it("adds a DSP and AV control processor in a closet without telecom drops", async () => {
    await cli.ok("gear", "add", JOB, "MDF", "DSP", "--model", "DSP-X", "--units", "2", "--amps", "1");
    await cli.ok("gear", "add", JOB, "MDF", "AVCTRL", "--model", "CTRL-X", "--units", "1");
    await cli.ok("gear", "add", JOB, "MDF", "BDA", "--model", "BDA-X", "--units", "1");
    const gear = JSON.stringify(await cli.ok("gear", "list", JOB));
    expect(gear).toContain("DSP-X");
    expect(gear).toContain("CTRL-X");
    const bom = JSON.stringify(await cli.ok("schedule", "show", JOB, "bom"));
    expect(bom).toContain("DSP-X");
    expect(bom).toContain("CTRL-X");
    const rows = setScheduleOf(readPlot(path.join(cli.root(), FILE)).document, "bom").groups.flatMap(({ rows }) => rows);
    expect(rows.find(({ cells }) => cells.includes("DSP-X"))?.cells).toContain("AV");
    expect(rows.find(({ cells }) => cells.includes("BDA-X"))?.cells).toContain("Cellular");
  });
});

it("issues backbone, Wi-Fi and paging metadata from the saved job", async () => {
  await cli.ok("device", "add", JOB, "--block", "WAP", "--sheet", "B01", "--at", "6,4", "--location", "Lobby");
  await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "8,4", "--zone", "1 Hall @ 70 V");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,4", "--zone", "1 Hall", "--tap", "1 W @ 25 V");
  await cli.ok("riser", "backbone", "add", JOB, "--from", "IDF", "--to", "MDF", "--cables", "N3",
    "--from-port", "PP-1 LC 01", "--to-port", "SW-1 SFP 2");
  await cli.ok("paging", "fire-alarm", JOB, "--relay", "FA-01", "--contact", "NC", "--supervision", "EOL",
    "--priority", "Emergency", "--cause", "Fire alarm active", "--effect", "Stop routine paging", "--sheet", "FA-201");
  expect(JSON.stringify(await cli.ok("schedule", "show", JOB, "amps"))).toContain("25 V tap conflicts with 70 V amplifier output");
  const out = path.join(cli.root(), "parity.pdf");
  await cli.ok("job", "issue", JOB, "--out", out);
  const pages = inspectIssuePdf(readFileSync(out)).text;
  expect(pages.some((page) => page.includes("Wi-Fi Schedule") && page.includes("WAP-1-01"))).toBe(true);
  expect(pages.join(" ")).toContain("PP-1 LC 01");
  expect(pages.join(" ")).toContain("SW-1 SFP 2");
  expect(pages.join(" ")).toContain("FA-201");
  expect(pages.join(" ").replace(/\s+/g, " ")).toContain("25 V tap conflicts with 70 V amplifier output");
});

it("uses the parsed RF graph in the schedule, purchasing BOM and Issue PDF", async () => {
  const base = readPlot(path.join(cli.root(), FILE)).document;
  const coax = base.cableTypes.find(({ code }) => code === "J2")!;
  const port = (equipmentId: string, role: string, coupledLossDb?: number) =>
    ({ kind: "port", equipmentId, port: role, rf: { role, coupledLossDb } });
  const job = {
    ...base,
    equipment: ["head", "coupler", "antenna"].map((id) => ({ id, kind: "other" as const, name: `RF-${id}`, model: `RF-${id}`, closetId: null })),
    cableRuns: [
      parseCableRun({ id: "RF-01", cableTypeId: coax.id, a: port("head", "out"), b: port("coupler", "in"), rfLossDb: 1 }),
      parseCableRun({ id: "RF-02", cableTypeId: coax.id, a: port("coupler", "coupled", 10), b: port("antenna", "antenna"), rfLossDb: 2 }),
    ],
  };
  expect(JSON.stringify(setScheduleOf(job, "rf"))).toContain("13.00 dB");
  const rows = setScheduleOf(job, "bom").groups.flatMap(({ rows }) => rows);
  expect(rows.filter(({ cells }) => cells.includes("RF Coupler"))).toHaveLength(1);
  expect(rows.filter(({ cells }) => cells.includes("RF Cable"))).toHaveLength(1);
  const pages = inspectIssuePdf(await renderIssuePdf({ ...job, sections: withSetScheduleSheets(job) })).text;
  expect(pages.some((page) => page.includes("RF / Cellular / DAS Schedule") && page.includes("13.00 dB"))).toBe(true);
});

it("reserves manual panel ports, assigns blank ones in order and leaves switches blank", async () => {
  const doc = () => readPlot(path.join(cli.root(), FILE)).document;
  const act = (action: object) => cli.ok("act", JOB, "--action", JSON.stringify(action));
  await cli.ok("device", "add", JOB, "--block", "WAP", "--sheet", "B01", "--at", "5,4", "--at", "7,4", "--at", "9,4");
  await act({ type: "addEquipment", equipment: { id: "PP", name: "PP-1", kind: "patchPanel", portCount: 24, closetId: doc().closets![0]!.id } });
  const runs = doc().cableRuns!.filter(({ a }) => a.kind === "device");
  await act({ type: "landRun", runId: runs[0]!.id, on: { equipmentId: "PP" }, port: "2" });
  for (const run of runs.slice(1)) await act({ type: "landRun", runId: run.id, on: { equipmentId: "PP" } });
  expect(doc().devices.map(({ patch }) => [patch.patchPanelPort, patch.switchPort])).toEqual([["2", ""], ["1", ""], ["3", ""]]);
});

it("draws mixed connector legs and falls back to the saved single connector", async () => {
  const { chainWiring, ROCK_CENTER_CAMERAS } = await import("../src/document/typical-gen/index.ts");
  const { mediaChainLegs } = await import("../src/document/typical-gen/media-chain.ts");
  const legacy = ROCK_CENTER_CAMERAS.find(({ code }) => code === "O1")!;
  const local = legacy.cables.find(({ from, plugTo }) => from && plugTo)!;
  const cables = legacy.cables.map((cable) => cable === local
    ? { ...cable, connector: "bnc" as const, startConnector: "lc" as const }
    : cable);
  const mixed = { ...legacy, cables };
  expect(mediaChainLegs(legacy)).toEqual([]);
  expect(mediaChainLegs(mixed).find(({ id }) => id === local.id)).toMatchObject({ startConnector: "lc", endConnector: "bnc" });
  expect(chainWiring(mixed).prims.some((prim) => prim.tag === "lc")).toBe(true);
  expect(chainWiring(mixed).prims.some((prim) => prim.tag === "bnc")).toBe(true);
});

it.each([["A1", /box/i], ["N3", /cut length/i]])("keeps measured %s purchasing intact and issues converter legs", async (code, orderText) => {
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,4", "--cable", code, "--cableLength", "450");
  const saved = readPlot(path.join(cli.root(), FILE)).document;
  const { ROCK_CENTER_CAMERAS } = await import("../src/document/typical-gen/index.ts");
  const legacy = ROCK_CENTER_CAMERAS.find((item) => item.code === "O1")!;
  const local = legacy.cables.find(({ from, plugTo }) => from && plugTo)!;
  const wiring = { ...legacy, cables: legacy.cables.map((cable) => cable === local ? { ...cable, code } : cable.home && !cable.from && cable.plugTo ? { ...cable, code } : cable) };
  const apply = (document: typeof saved, spec: typeof wiring) => applyAction({
    document, action: { type: "setTypicalWiring", typicalId: document.typicals.find((typical) => typical.kind === "camera")!.id, wiring: spec },
  });
  const baseline = apply(saved, wiring);
  const job = apply(baseline, { ...wiring, cables: wiring.cables.map((cable) => cable.id === local.id
    ? { ...cable, startConnector: "lc", endConnector: "rj45" } : cable) });
  const row = (doc: typeof job) => setScheduleOf(doc, "bom").groups.find(({ heading }) => heading === "Cables")?.rows.find(({ cells }) => cells[0] === code)?.cells;
  expect(row(baseline)?.[5]).toBe("1");
  expect(row(baseline)?.[6]).toMatch(orderText);
  expect(row(job)).toEqual(row(baseline));
  expect(JSON.stringify(setScheduleOf(job, "cable"))).toContain("Media converter chain");
  const pages = inspectIssuePdf(await renderIssuePdf(job)).text;
  const riser = pages.find((page) => page.includes("Media Converter Chain Riser"));
  expect(riser).toContain("Ethernet-over-Coax Extender / LC");
  expect(riser).toContain("Main unit / RJ45");
  expect(riser).toContain(code);
});

it("reports 25 V tap on an inferred bridged 70 V channel", async () => {
  await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "8,4", "--zone", "1 Hall");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,4", "--zone", "1 Hall", "--tap", "1 W @ 25 V");
  const warning = "25 V tap conflicts with 70 V amplifier output";
  for (const schedule of ["amps", "zones"]) {
    // A bridged NQ-A G2 channel runs 25 V too (Bogen spec sheet 740-00153C, "2-Ch. Bridged Mode ... @ 70V/25V/8 ohms"), so an untyped one-zone amp no longer reads as 70 V; owner OK 2026-12-02.
    expect(JSON.stringify(await cli.ok("schedule", "show", JOB, schedule))).not.toContain(warning);
  }
});
