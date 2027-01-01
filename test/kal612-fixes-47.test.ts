import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { buildDiagramModel } from "../src/document/system-page/diagram-model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { hornReachFt } from "../src/document/systems/horn-coverage.ts";

/**
 * KAL-612 fixes 47 (blind test 3 job 03, Simon & Schuster warehouse paging, round 1 items 11 to 15), on a school:
 * - "Zone 9" typed as people write it is zone 9: no "Zone Zone 9 Speakers".
 * - A zone Plot stepped up to 14/2 is in step with its speakers' Typical.
 * - A paging-only job draws no LENS box on its System Diagram.
 * - Labor counts the head end's matrix mixer, I/O controller and phone as devices on E51, as EDC's calculator does.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "1,2");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "1,1");
  await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--zone", "Zone 9");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Cells = Record<string, string>;
const rows = async (table: string): Promise<Cells[]> => ((await ok("schedule", "show", JOB, table)).groups as { rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
const ten = ["4,4", "8,4", "12,4", "16,4", "20,4", "24,4", "28,4", "32,4", "34,10", "34,16"].flatMap((at) => ["--at", at]);

describe("a zone typed with the word Zone", () => {
  it("reads as zone 9 on the schedules", async () => {
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "4,4", "--at", "8,4", "--zone", "Zone 9", "--location", "Classroom 101");
    const cable = JSON.stringify(await rows("cable"));
    expect(cable).not.toMatch(/Zone Zone/);
    expect(cable).toMatch(/Zone 9 Speakers/);
    expect((await rows("zones")).some((row) => row.Zone === "9")).toBe(true);
  });
});

describe("speaker wire Plot steps up", () => {
  it("stays in step with the speakers' Typical", async () => {
    // Bogen's chart read as feet x watts = one constant per gauge moves each wire band out (owner OK 2026-12-02): was 1" = 40'-0".
    await ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 60'-0\"");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", ...ten, "--zone", "9", "--location", "Classroom 101");
    expect((await rows("zones")).find((row) => row.Zone === "9")?.Cable).toBe("U1L");
    const shown = await ok("schedule", "show", JOB, "cable");
    expect(shown.sync.line).toBe("Matches the plan.");
  });
});

describe("a paging job with no LENS", () => {
  it("draws no LENS box on its System Diagram", () => {
    const doc = readPlot(path.join(root(), FILE)).document;
    expect(JSON.stringify(buildDiagramModel(doc as never))).not.toMatch(/LENS/);
  });
});

describe("Nyquist device set-up hours", () => {
  it("count the head end's matrix mixer and I/O controller with the amplifier", async () => {
    const lines = (await ok("labor", "show", JOB)).lines as { rate: string; qty: number; devices: string[] }[];
    const devices = lines.filter((line) => line.rate === "nq.device");
    const total = devices.reduce((sum, line) => sum + line.qty, 0);
    expect(devices.flatMap((line) => line.devices).join(" ")).toMatch(/NQ-P0100/);
    expect(devices.flatMap((line) => line.devices).join(" ")).toMatch(/NQ-E7010/);
    expect(total).toBeGreaterThanOrEqual(3);
    // A new head end in EDC's own cabinet replaces nothing.
    expect(lines.some((line) => line.rate === "nq.replace" || line.rate === "nq.maintenance")).toBe(false);
  });
});

describe("a horn's reach from Bogen's BDT30A chart", () => {
  it("is about 80 ft at 30 W, 57 ft at 15 W and 40 ft at 7.5 W", () => {
    expect([hornReachFt(97, 30), hornReachFt(97, 15), hornReachFt(97, 7.5)]).toEqual([81, 57, 40]);
  });
});
