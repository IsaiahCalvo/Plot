import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { parsePlot } from "../src/document/model.ts";
import { familyOfModel } from "../src/document/panel-layout/doors.ts";
import { licenseLines } from "../src/document/set-schedules/bom-licenses.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { BUILTIN_F129 } from "../src/document/typicals-builtin-f129.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Blind test set 8 round 1 (KAL-612), fixes 129.
 * - K3 Aiphone IX-MV7-HB-L master station and K4 Grandstream GSC3570 indoor station; a DS Block given one of those
 *   Models takes its Typical (job 03, job 02). The Verkada desk station license skips them.
 * - A53 Grandstream GDS3710 door, A54 Lenel intercom door with an L9092EU-RX mortise lock, A55 Mercury door with a
 *   QEL exit device, A56 a reader with keypad alone, I25 Lenel LNL-CK command keypad: each passes the circuit checker.
 * - The Aiphone IXW-MA relay adapter goes on a closet wall with `gear add` and onto the Bill of Materials (job 03).
 * - HID VertX panels: V100 boards (two doors each), a V1000 unless the Model names the V100 alone (job 01).
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
type Rows = { rows: { cells: Record<string, string> }[] };
async function rowsOf(job: string, schedule: string): Promise<Record<string, string>[]> {
  const shown = (await ok("schedule", "show", job, schedule)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f129-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("the new library Typicals", () => {
  it("each passes the circuit checker", () => {
    for (const typical of BUILTIN_F129) {
      const problems = checkCircuit(typical.wiring as never).problems.filter((p: any) => !p.excepted && p.severity !== "advice");
      expect(problems, typicalCode(typical)).toEqual([]);
    }
  });

  it("takes codes no other library Typical uses", () => {
    const codes = builtinTypicalsLibrary().typicals.map(typicalCode);
    for (const code of ["K3", "K4", "A53", "A54", "A55", "A56", "I25"]) expect(codes.filter((one) => one === code), code).toHaveLength(1);
  });

  it("names the parts the specs buy", () => {
    const words = (code: string) => JSON.stringify(BUILTIN_F129.find((t) => typicalCode(t) === code)?.parts);
    expect(words("K3")).toContain("IX-MV7-HB-L");
    expect(words("K4")).toContain("GSC3570");
    expect(words("A53")).toContain("GDS3710");
    expect(words("A54")).toContain("L9092EU-RX");
    expect(words("A55")).toContain("EPT-10");
    expect(words("A56")).toContain("RPK40");
  });
});

describe("master stations and the IXW-MA in a job", { timeout: 300_000 }, () => {
  const JOB = "Rec";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF-1", "--room", "Storage");
    await ok("device", "add", JOB, "--block", "DS", "--sheet", "B01", "--at", "4,4", "--model", "IX-MV7-HB-L");
    await ok("device", "add", JOB, "--block", "DS", "--sheet", "B01", "--at", "6,4", "--model", "GSC3570");
  }, 300_000);

  it("gives each master station its Typical and buys no Verkada desk license for them", async () => {
    const listed = (await ok("device", "list", JOB)) as { block: string; typical: string }[];
    expect(listed.filter((d) => d.block === "DS").map((d) => d.typical).sort()).toEqual(["K3", "K4"]);
    const doc = docOf(JOB);
    expect(licenseLines(doc as never, doc.devices).filter((l) => /^LIC-TX-/.test(l.part))).toEqual([]);
  });

  it("hangs an IXW-MA on the closet wall and buys it", async () => {
    await ok("gear", "add", JOB, "IDF-1", "IXW-MA");
    const rows = await rowsOf(JOB, "bom");
    expect(rows.find((r) => r["Part Number"] === "IXW-MA")?.Manufacturer).toBe("Aiphone");
  });
});

describe("HID VertX panels", { timeout: 300_000 }, () => {
  const JOB = "Vtx";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--room", "Storage");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "3,4", "--at", "4,4", "--at", "5,4", "--typical", "A1");
  }, 300_000);

  it("reads VertX words in the Model", () => {
    for (const model of ["V100", "HID VertX", "V1000", "VertX V1000"]) expect(familyOfModel(model), model).toBe("vertx");
    expect(familyOfModel("LP1502")).toBe("mercury");
  });

  it("runs V100s alone when the Model names the V100, in the Trove2V2", async () => {
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "V100");
    const shown = await ok("panel", "show", JOB, "ACP-1-01");
    expect(shown.family).toBe("HID VertX");
    expect(shown.enclosure).toBe("Trove2V2");
    expect(shown.boards.map((b: { model: string }) => b.model)).toEqual(["V100", "V100"]);
  });

  it("adds a V1000 for a new VertX system, and buys each board once", async () => {
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "HID VertX V1000");
    const shown = await ok("panel", "show", JOB, "ACP-1-01");
    expect(shown.boards.map((b: { model: string }) => b.model)).toEqual(["V1000", "V100", "V100"]);
    expect(shown.findings.join(" ")).not.toMatch(/two systems|not fit/i);
    const rows = (await rowsOf(JOB, "bom")).filter((r) => r.Item === "Board");
    expect(rows.find((r) => r["Part Number"] === "V100")?.Qty).toBe("2");
    expect(rows.find((r) => r["Part Number"] === "V1000")?.Qty).toBe("1");
  });
});
