import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { findCrossings } from "../src/document/typical-gen/check.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { BUILTIN_F163 } from "../src/document/typicals-builtin-f163.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/**
 * KAL-612 fixes 163 (blind test set 10 round 1: doors and openings). Job 01 is the fire station, job 02 the three-school
 * access retrofit, job 03 the intercom and access school. The bugs are in kal612-fixes-163-bugs.test.ts.
 */

let root = "";
const run = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (job: string, table: string) => {
  const shown = (await run("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f163-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

async function panelJob(job: string): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("closet", "add", job, "--floor", "1", "--name", "MDF");
  await run("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await run("panel", "set", job, "ACP-1-01", "--model", "MP1502");
}

describe("a Mercury door Typical names its reader (item 5, job 02: 21 readers TBD)", () => {
  it("buys a Schlage MT11 on A48, A52 and A59 doors, never TBD", async () => {
    await panelJob("RD");
    for (const [typical, x] of [["A48", 2], ["A52", 3], ["A59", 4]] as const) {
      await run("device", "add", "RD", "--block", "CR", "--sheet", "B01", "--at", `${x},3`, "--typical", typical);
    }
    const leads = (await cells("RD", "bom")).filter((row) => ["A48", "A52", "A59"].includes(row.Item ?? "") && (row.Description ?? "").startsWith(row.Item ?? "-"));
    expect(leads.map((row) => row.Item).sort()).toEqual(["A48", "A52", "A59"]);
    for (const row of leads) expect([row.Manufacturer, row["Part Number"]]).toEqual(["Schlage", "MT11"]);
  }, 240_000);
});

const code = (t: { family: string; number: number }) => `${t.family}${t.number}`;

describe("the operator and pair Typicals (items 1, 3 and 4)", () => {
  it("adds D6, A61, A62 and A63 on codes no other library Typical takes", () => {
    expect(BUILTIN_F163.map(code)).toEqual(["D6", "A61", "A62", "A63"]);
    const codes = builtinTypicalsLibrary().typicals.map(code);
    for (const one of BUILTIN_F163) expect(codes.filter((c) => c === code(one))).toHaveLength(1);
  });

  it.each(BUILTIN_F163.map((t) => [code(t), t] as const))("%s passes the circuit checker and draws its wiring", (_, typical) => {
    const spec = typical.wiring!;
    expect(checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    const out = generateTypical(spec);
    expect(out.report.conflicts).toEqual([]);
    expect(out.report.undrawn).toEqual([]);
    // D6, A61 and A62 nest the sequencer's runs with no crossing; A63 keeps B9's pair wiring and its six.
    expect(findCrossings(out.wiring.segments).length).toBe(code(typical) === "A63" ? 6 : 0);
  });

  it("D6 has no reader and no lock; its sequencer is bought and the operator by others (job 02 G001 101-A1)", () => {
    const d6 = BUILTIN_F163[0]!;
    expect(d6.parts.map((row) => row.description).join(" | ")).not.toMatch(/Reader|Lock/);
    expect(d6.parts.find((row) => row.partNumber === "CX-33")).toMatchObject({ maker: "Camden", byOthers: false });
    expect(d6.parts.find((row) => /Door Operator/.test(row.description))).toMatchObject({ byOthers: true });
  });

  it("A61 and A62 buy the KP1A key switch; A62 and A63 the IX-DA; the operator doors note the held open alarm", () => {
    const [, a61, a62, a63] = BUILTIN_F163;
    for (const t of [a61!, a62!]) expect(t.parts.some((row) => row.partNumber === "KP1A")).toBe(true);
    for (const t of [a62!, a63!]) expect(t.parts.some((row) => row.partNumber === "IX-DA")).toBe(true);
    for (const t of [a61!, a62!, a63!]) expect(t.notes.join(" ")).toMatch(/Held Open Alarm/);
    expect(a61!.wiring!.parts.map((part) => part.id)).toContain("SEQ");
  });

  it("buys a contact on each leaf of A63's pair, and its station (job 01 vestibule pair)", async () => {
    await run("job", "new", "PR", "--name", "PR");
    await run("device", "add", "PR", "--block", "CR", "--sheet", "B01", "--at", "3,3", "--typical", "A63");
    const bom = await cells("PR", "bom");
    expect(bom.find((row) => row["Part Number"] === "4460A")?.Qty).toBe("2");
    expect(bom.find((row) => row["Part Number"] === "IX-DA")?.Qty).toBe("1");
  }, 240_000);
});

describe("job operators (item 1)", () => {
  it("buys the operator and push plates when the contractor furnishes them, and puts them back by others", async () => {
    await run("job", "new", "OP", "--name", "OP");
    await run("device", "add", "OP", "--block", "CR", "--sheet", "B01", "--at", "3,3", "--typical", "D6");
    expect((await run("job", "operators", "OP")).operators).toBe("others");
    expect((await cells("OP", "bom")).some((row) => row["Part Number"] === "4642")).toBe(false);
    expect((await run("job", "operators", "OP", "contractor")).typicals).toEqual(["D6"]);
    const bought = await cells("OP", "bom");
    expect(bought.find((row) => row["Part Number"] === "CM-45/4")).toMatchObject({ Manufacturer: "Camden", Qty: "2" });
    expect(bought.some((row) => row["Part Number"] === "4642" && row.Manufacturer === "LCN")).toBe(true);
    // A Typical that comes in later is bought the same way.
    await run("device", "add", "OP", "--block", "CR", "--sheet", "B01", "--at", "5,3", "--typical", "A48");
    expect((await run("typical", "show", "OP", "A48")).parts.join(" | ")).toMatch(/LCN, Automatic Door Operator, Low Energy, Push Side Mount, 4642/);
    await run("job", "operators", "OP", "others");
    expect((await run("typical", "show", "OP", "D6")).parts[0]).toBe("1. Automatic Door Operator (by others)");
  }, 240_000);
});

describe("--leaves 2 on a single-door Typical (item 2, job 02 gap 3)", () => {
  it("buys a contact on each leaf and says so; on a Typical with no contact it says Plot can't", async () => {
    await run("job", "new", "LV", "--name", "LV");
    const added = await run("device", "add", "LV", "--block", "CR", "--sheet", "B01", "--at", "3,3", "--typical", "A59", "--leaves", "2");
    expect(added.leaves).toEqual([expect.stringMatching(/^CR-1-01 is a pair of doors on A59.*door contact for each leaf, and one lock and power transfer/)]);
    const bom = await cells("LV", "bom");
    expect(bom.find((row) => row["Part Number"] === "4460A")?.Qty).toBe("2");
    expect(bom.find((row) => row["Part Number"] === "EPT-10")?.Qty).toBe("1");
    const none = await run("device", "add", "LV", "--block", "CR", "--sheet", "B01", "--at", "5,3", "--typical", "D6", "--leaves", "2");
    expect(none.leaves).toEqual([expect.stringMatching(/^Plot can't make CR-1-02 a pair on D6/)]);
    const set = await run("device", "set", "LV", "CR-1-01", "--leaves", "2");
    expect(set.leaves).toHaveLength(1);
  }, 240_000);
});
