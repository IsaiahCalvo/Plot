import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { deviceSymbol } from "../src/document/plan-symbols.ts";
import { findBlock } from "../src/document/device.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";

/**
 * Blind test set 9 round 5 (KAL-612), fix 160 item 2. Baxter ES (job 02) bug 1: the gym's lone V40 call switch ran its
 * U3 to the closet switch, drew a speaker, counted 2 h as a Nyquist device, and the gym's V38 still bought its NQ-E7020.
 * Bug 2: the riser drew each V38's in-room U2 call switch leg as a run to the closet. Bogen NQ-GA10P (750-00020): an
 * analog call switch lands on the module's call input; AtlasIED VPB-1A is a momentary push button.
 */

type Row = { cells: Record<string, string> };
type Schedule = { groups: { rows: Row[] }[] };
const rows = (table: Schedule): Record<string, string>[] => table.groups.flatMap((group) => group.rows.map((row) => row.cells));

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

describe("fix 160 item 2: a lone vandal call switch by a V38 speaker", () => {
  const cli = useJob(async (c) => {
    await c.ok("closet", "add", JOB, "--floor", "1", "--name", "TR1");
    await c.ok("device", "add", JOB, "--block", "SPK", "--typical", "V38", "--sheet", "B01", "--at", "8,8", "--location", "406 Gym", "--zone", "Gym");
    await c.ok("device", "add", JOB, "--block", "SPK", "--typical", "V38", "--sheet", "B01", "--at", "14,8", "--location", "Classroom 104", "--zone", "Classrooms");
    await c.ok("device", "add", JOB, "--block", "SPK", "--typical", "V40", "--sheet", "B01", "--at", "8,9", "--location", "406 Gym", "--zone", "Gym");
    await c.ok("closet", "land-all", JOB);
  });

  it("runs the U3 in the room to the gym speaker's call input, not the closet switch", async () => {
    const cable = rows(await cli.ok("schedule", "show", JOB, "cable"));
    const u3 = cable.find((row) => row.From === "SPK-1-03")!;
    expect(u3).toMatchObject({ Cable: "U3", To: "SPK-1-01 IP Speaker Module, Call Switch Input", "Termination Location": "SPK-1-01, 406 Gym" });
    // The gym speaker pulls no CAN leg to a switch it no longer has; the classroom's still does.
    expect(cable.filter((row) => row.Cable === "U2").map((row) => row.From)).toEqual(["SPK-1-02"]);
  });

  it("buys one call switch for the gym: the VPB-1A, not V38's NQ-E7020 too", async () => {
    const bom = rows(await cli.ok("schedule", "show", JOB, "bom"));
    expect(bom.find((row) => row["Part Number"] === "NQ-E7020")?.Qty).toBe("1");
    expect(bom.find((row) => row["Part Number"] === "VPB-1A")?.Qty).toBe("1");
  });

  it("takes no Nyquist device hours of its own: the gym speaker's cover its switch", async () => {
    const labor = (await cli.ok("labor", "show", JOB)) as { lines: { rate: string; qty: number; devices: string[] }[] };
    const device = labor.lines.find((line) => line.rate === "nq.device")!;
    expect(device.devices.join(" ")).not.toMatch(/SPK-1-03/);
    expect(device.qty).toBe(2);
  });

  it("draws a push button, and the riser shows neither the switch nor any U2 into the closet", async () => {
    const doc = readPlot(path.join(cli.root(), FILE)).document;
    const sw = doc.devices.find((device) => device.name === "SPK-1-03")!;
    const spk = doc.devices.find((device) => device.name === "SPK-1-01")!;
    expect(deviceSymbol(doc, sw, findBlock(doc.stencil, sw.blockId)!)).toMatch(/^button/);
    expect(deviceSymbol(doc, spk, findBlock(doc.stencil, spk.blockId)!)).toMatch(/^speaker/);
    const model = JSON.stringify(buildRiserModel(doc as never));
    expect(model).not.toMatch(/SPK-1-03/);
    const codes = new Set(doc.cableTypes.filter((type) => /^U[23]$/.test(type.code)).map((type) => type.id));
    expect([...codes].some((id) => model.includes(`"cableTypeId":"${id}"`))).toBe(false);
  });

  it("never lands a switch in a named room on a speaker in another named room", async () => {
    await cli.ok("device", "add", JOB, "--block", "SPK", "--typical", "V40", "--sheet", "B01", "--at", "12,8", "--location", "Locker Room");
    const cable = rows(await cli.ok("schedule", "show", JOB, "cable"));
    expect(cable.find((row) => row.From === "SPK-1-04")?.To).toBe("IP Speaker Module, Call Switch Input");
    const bom = rows(await cli.ok("schedule", "show", JOB, "bom"));
    expect(bom.find((row) => row["Part Number"] === "NQ-E7020")?.Qty).toBe("1");
  });
});
