import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * KAL-612 fixes 37 (blind test 2 job 08, OWNCS paging):
 * - Item 11: EDC hangs an analog backup path beside the Nyquist head end (Nyquist PA Rev G p.1 and p.6): two TPU250,
 *   one RB1224 a zone, an AL600ULACMCB, two RBSNTTL in a BC100, a VAR1 on a PRS40C for the gym, and a DDU250 mic.
 *   `closet backup` hangs the set, and the DDU250 stays beside a placed Nyquist phone.
 * - Item 14: Plot knows the NQ-ZPMS-G2 gooseneck mic EDC puts in the office (p.7, M-1-02).
 * - Item 12: a speaker in a lay-in grid takes V20 (CSD2X2VRU), one at a stair V22 (MB8TSLVR), and `--tap` sets the
 *   line voltage EDC chose (2 W @ 25 V), so `closet amps` packs single channels.
 */

const { ok, fails, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "3,3");
  await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "4,3", "--zone", "1 Classrooms, 2 Gym");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--at", "9,8", "--at", "10,8", "--zone", "1 Classrooms");
  await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "12,8", "--zone", "2 Gym");
  await cli.ok("block", "add", JOB, "--name", "PH", "--figure", "deskStation", "--category", "Paging");
  await cli.ok("device", "add", JOB, "--block", "PH", "--sheet", "B01", "--at", "5,3", "--model", "NQ-T1000");
});

type Cells = Record<string, string>;
const bom = async (): Promise<Cells[]> => ((await ok("schedule", "show", JOB, "bom")).groups as { rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
const qty = (rows: Cells[], part: string): number => rows.filter((row) => row["Part Number"] === part).reduce((sum, row) => sum + Number(row.Qty), 0);

describe("closet backup (item 11)", () => {
  it("hangs EDC's backup set, sized to the zones, and keeps the DDU250 beside the phone", async () => {
    await ok("device", "set", JOB, "SPK-1-01", "SPK-1-02", "SPK-1-03", "--tap", "2 W @ 25 V");
    expect(qty(await bom(), "DDU250")).toBe(0);
    const reply = await ok("closet", "backup", JOB, "MDF");
    expect(Object.fromEntries(reply.backup.map((line: { box: string; qty: number }) => [line.box, line.qty]))).toEqual({ TPU250: 2, RB1224: 2, AL600CB: 1, RBSNTTL: 2, BC100: 1, VAR1: 1, PRS40C: 1 });
    const rows = await bom();
    expect(qty(rows, "TPU250")).toBe(2);
    expect(qty(rows, "RB1224")).toBe(2);
    expect(qty(rows, "AL600ULACMCB")).toBe(1);
    expect(qty(rows, "RBSNTTL")).toBe(2);
    expect(qty(rows, "VAR1")).toBe(1);
    expect(qty(rows, "DDU250")).toBe(1);
    expect(qty(rows, "NQ-T1100")).toBe(0);
    const boxes = (await ok("gear", "list", JOB, "MDF")).closets[0].boxes as { tag: string; model: string }[];
    expect(boxes.filter((box) => box.model === "TPU250").map((box) => box.tag)).toEqual(["BA-1", "BA-2"]);
  });

  it("adds only what is missing on a second run, and refuses a job with no zone", async () => {
    await ok("closet", "backup", JOB, "MDF");
    expect((await ok("closet", "backup", JOB, "MDF")).changed).toBe(false);
    expect(qty(await bom(), "TPU250")).toBe(1);
    await ok("device", "set", JOB, "SPK-1-01", "SPK-1-02", "SPK-1-03", "HRN-1-01", "--zone", "");
    await ok("device", "set", JOB, "AMP-1-01", "--zone", "");
    expect((await fails("closet", "backup", JOB, "MDF")).error).toMatch(/no zone to back up/);
  });

  it("never offers a backup box as a swap for the Nyquist head end", async () => {
    const boxes = (await ok("gear", "list", JOB, "MDF")).closets[0].boxes as { kind: string; swaps: string[] }[];
    for (const box of boxes.filter((one) => one.kind === "pagingHead")) expect(box.swaps).not.toContain("TPU250");
  });
});

describe("the gooseneck paging mic (item 14)", () => {
  it("knows the NQ-ZPMS-G2 as the office's paging station", async () => {
    await ok("device", "delete", JOB, "PH-1-01");
    expect(qty(await bom(), "NQ-T1100")).toBe(1);
    await ok("device", "add", JOB, "--block", "PH", "--sheet", "B01", "--at", "5,3", "--model", "NQ-ZPMS-G2");
    const rows = await bom();
    expect(rows.find((row) => row["Part Number"] === "NQ-ZPMS-G2")?.Description).toMatch(/Zone Paging Microphone Station/);
    expect(qty(rows, "NQ-T1100")).toBe(0);
  });
});

describe("speaker by room and tap (item 12)", () => {
  const typicalOf = (tag: string): string => {
    const doc = readPlot(path.join(root(), FILE)).document;
    const device = doc.devices.find((one) => one.name === tag)!;
    const typical = doc.typicals.find((one) => device.typical?.kind === "ref" && one.id === device.typical.typicalId)!;
    return typical.library?.id ?? typicalCode(typical);
  };

  it("takes V20 in a grid ceiling, V22 at a stair, and keeps V11 elsewhere", async () => {
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B02", "--at", "4,4", "--ceilingType", "2x2 grid");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B02", "--at", "6,4", "--location", "Stair 1");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B02", "--at", "8,4");
    expect([typicalOf("SPK-2-01"), typicalOf("SPK-2-02"), typicalOf("SPK-2-03")]).toEqual(["lib-av-v20", "lib-av-v22", "lib-av-v11"]);
    const rows = await bom();
    expect(qty(rows, "CSD2X2VRU")).toBe(1);
    expect(qty(rows, "MB8TSLVR")).toBe(1);
  });

  it("packs 25 V zones on single channels", async () => {
    const before = (await ok("closet", "amps", JOB)).closets[0];
    expect(before.zones.every((zone: { lineV: number }) => zone.lineV === 70)).toBe(true);
    await ok("device", "set", JOB, "SPK-1-01", "SPK-1-02", "SPK-1-03", "HRN-1-01", "--tap", "2 W @ 25 V");
    const after = (await ok("closet", "amps", JOB)).closets[0];
    expect(after.zones.map((zone: { lineV: number; watts: number }) => [zone.lineV, zone.watts])).toEqual([[25, 6], [25, 2]]);
  });
});
