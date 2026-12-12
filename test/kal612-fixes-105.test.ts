import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { issueFindings } from "../src/agent/issue-warnings.ts";
import { othersRowWords, withoutAllowance } from "../src/document/lock-others.ts";
import { parsePlot } from "../src/document/model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { rowWords } from "../src/document/typical-actions.ts";

/**
 * Blind test set 6 round 5 (KAL-612), fixes 105.
 * - `job locks <job> others` marks every door Typical's lock hardware by others, now and as library Typicals come in, and
 *   `job check` points to it when one door Typical buys its lock while another's is by others (jobs 03 and 04).
 * - A by-others row drops "(allowance)", and words that name their product print maker and model once (job 04).
 * - A line under Other Items that Plot now buys (turnstile bank, AMAG elevator controller) gets a "bought twice" finding (job 04).
 * - After `panel set --elevator-room`, a cab's floor select cable lands on the elevator controller, which takes its own
 *   A1 to the switch, and the tag of the closet it hangs in (job 04).
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const fails = async (...argv: string[]): Promise<string> => {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return reply.ok ? "" : String(reply.error);
};
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
type Rows = { rows: { cells: Record<string, string> }[] };
async function groupsOf(job: string, schedule: string): Promise<{ heading?: string; cells: Record<string, string>[] }[]> {
  const shown = (await ok("schedule", "show", job, schedule)) as Rows & { groups?: (Rows & { heading?: string })[] };
  return (shown.groups ?? [shown]).map((g) => ({ heading: (g as { heading?: string }).heading, cells: g.rows.map((r) => r.cells) }));
}
const rowsOf = async (job: string, schedule: string) => (await groupsOf(job, schedule)).flatMap((g) => g.cells);
const typicalText = async (job: string, code: string) => JSON.stringify(await ok("typical", "show", job, code));

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f105-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

describe("locks by the door supplier, job wide", { timeout: 300_000 }, () => {
  const JOB = "Locks";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "3,4", "--at", "4,4", "--typical", "A1");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,4", "--typical", "A49");
  }, 300_000);

  it("job check says the door Typicals disagree, and names the command", async () => {
    const hint = (await ok("job", "check", JOB)).checks.locksByOthers;
    expect(hint.others).toEqual(["A1"]);
    expect(hint.bought).toEqual(["A49"]);
    expect(hint.hint).toMatch(/A1 has its lock by others, while A49 buys its HES 1006-630\. .*plot job locks Locks others\./);
  });

  it("others marks the lock by others: no allowance words, no BOM buy row, no lock labor", async () => {
    const strikeLabor = async () => (await ok("labor", "show", JOB)).lines.filter((l: any) => /Lock: .*strike/i.test(l.task));
    expect((await strikeLabor()).length).toBeGreaterThan(0);
    expect((await ok("job", "locks", JOB)).locks).toBe("typical");
    const set = await ok("job", "locks", JOB, "others");
    expect(set.typicals).toContain("A49");
    expect((await ok("job", "locks", JOB)).locks).toBe("others");
    const a49 = await typicalText(JOB, "A49");
    expect(a49).toMatch(/1006-630 \(by others\)|1006-630.*byOthers":true/);
    expect(a49).not.toMatch(/\(allowance\)/);
    const bom = (await rowsOf(JOB, "bom")).filter((r) => /1006/.test(r["Part Number"] ?? ""));
    expect(bom.every((r) => /by others/i.test(JSON.stringify(r)))).toBe(true);
    expect(await strikeLabor()).toEqual([]);
    expect((await ok("job", "check", JOB)).checks.locksByOthers).toBeUndefined();
    expect(await fails("job", "locks", JOB, "others")).toMatch(/already by others/);
  });

  it("a library Typical added later comes in by others, and typical puts each one back", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "6,4", "--typical", "A50");
    expect(await typicalText(JOB, "A50")).not.toMatch(/\(allowance\)/);
    const back = await ok("job", "locks", JOB, "typical");
    expect(back.typicals).toEqual(expect.arrayContaining(["A49", "A50"]));
    expect(await typicalText(JOB, "A49")).toMatch(/\(allowance\)/);
    expect(docOf(JOB).overrides?.["job/door/locks/choice"]).toBeUndefined();
    expect(await fails("job", "locks", JOB, "typical")).toMatch(/Nothing changed/);
    expect(await fails("job", "locks", JOB, "maybe")).toMatch(/others or typical/);
  });
});

describe("parts words", () => {
  it("a row by others is no allowance", () => {
    expect(withoutAllowance("Electric Strike, fail secure, recessed (allowance)")).toBe("Electric Strike, fail secure, recessed");
    const row = { key: 3, description: "Electric Strike (allowance)", maker: "HES", partNumber: "1006-630", byOthers: true };
    expect(othersRowWords(row).description).toBe("Electric Strike");
    expect(othersRowWords({ ...row, byOthers: false }).description).toBe("Electric Strike (allowance)");
  });

  it("words that name their product print the maker and model once", () => {
    const read = rowWords({ keyText: "Electric Strike, fail secure, HES 1006-630 or equal", label: "", productId: "HES 1006-630" } as never);
    expect(read).toEqual({ description: "Electric Strike, fail secure", maker: "HES", partNumber: "1006-630 or equal" });
    const kept = rowWords({ keyText: "Electric Strike, HES 1006-630 (allowance)", label: "", productId: "HES 1006-630" } as never);
    expect(kept).toEqual({ description: "Electric Strike (allowance)", maker: "HES", partNumber: "1006-630" });
  });
});

describe("a line under Other Items that Plot now buys", { timeout: 300_000 }, () => {
  it("says the turnstile bank is bought twice, with the command to remove the line", async () => {
    const JOB = "Lanes";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("bom", "add", JOB, "--description", "Optical turnstile, 5 lanes (6 pedestals)", "--qty", "1");
    await ok("bom", "add", JOB, "--description", "Monitor Cast door license", "--qty", "1");
    const before = issueFindings(docOf(JOB)).map((f) => f.text).join("\n");
    expect(before).not.toMatch(/bought twice/);
    await ok("block", "add", JOB, "--name", "Turnstile", "--figure", "cardReader", "--category", "Doors", "--prefix", "TS", "--typical", "T1");
    await ok("device", "add", JOB, "--block", "Turnstile", "--sheet", "B01", "--at", "3,4", "--at", "4,4", "--at", "5,4");
    const found = issueFindings(docOf(JOB)).map((f) => f.text).filter((t) => /bought twice/.test(t));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/^Turnstiles bought twice: you added "Optical turnstile, 5 lanes \(6 pedestals\)" under Other Items, and Plot now buys the turnstile bank \(3 master and 1 end pedestal for 3 lanes on Type T1\)\. If your line was for these lanes, remove it: plot bom remove <job> --id \S+$/);
  });

  it("says the elevator controller is bought twice", async () => {
    const JOB = "Lift";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "3,4", "--typical", "G1");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
    await ok("bom", "add", JOB, "--description", "Elevator controller, 2 cabs", "--qty", "1");
    const found = issueFindings(docOf(JOB)).map((f) => f.text).filter((t) => /bought twice/.test(t));
    expect(found).toEqual([expect.stringMatching(/^Elevator controller bought twice: .*AMAG M2150-ELEV elevator controller \(ACP-ELEV-1-01\)/)]);
  });
});

describe("the elevator controller in the room he names", { timeout: 300_000 }, () => {
  const JOB = "Cabs";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Roof", "--floor", "R");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("closet", "add", JOB, "--floor", "R", "--name", "IDF", "--room", "EMR");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B02", "--at", "18,6.6", "--location", "EMR");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "3,4", "--at", "4,4", "--typical", "G1");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
  }, 300_000);

  it("beside its panel: the floor cable still runs to the panel's closet, and the controller takes an A1", async () => {
    const groups = await groupsOf(JOB, "cable");
    const floor = groups.flatMap((g) => g.cells).find((r) => r.From === "CR-1-01" && r.Cable === "E1");
    expect(floor?.To).toBe("ACP-ELEV-1-01");
    expect(floor?.Terminations).toBe("Red: Cab 1 floor relay NO, Black: Cab 1 floor relay C");
    const elev = groups.find((g) => g.heading === "Elevator Controllers")?.cells ?? [];
    expect(elev).toEqual([expect.objectContaining({ "Cable Tag": "ACP-ELEV-1-01", Cable: "A1", To: "Network Switch, MDF" })]);
  });

  it("in a named closet: it takes that closet's tag, the floor cables land on its relays, and panel show says the room", async () => {
    await ok("panel", "set", JOB, "ACP-1-01", "--elevator-room", "IDF");
    expect((await ok("panel", "show", JOB, "ACP-1-01")).elevatorRoom).toBe("IDF");
    const groups = await groupsOf(JOB, "cable");
    const floors = groups.flatMap((g) => g.cells).filter((r) => r.Cable === "E1");
    expect(floors.map((r) => [r.To, r.Terminations])).toEqual([
      ["ACP-ELEV-R-01", "Red: Cab 1 floor relay NO, Black: Cab 1 floor relay C"],
      ["ACP-ELEV-R-01", "Red: Cab 2 floor relay NO, Black: Cab 2 floor relay C"],
    ]);
    expect(floors.every((r) => /elevator machine room/.test(r.Pathway ?? "") && r["Termination Location"] === "IDF (EMR)")).toBe(true);
    const elev = groups.find((g) => g.heading === "Elevator Controllers")?.cells ?? [];
    expect(elev).toEqual([expect.objectContaining({ "Cable Tag": "ACP-ELEV-R-01", Cable: "A1", To: "Network Switch, IDF", Length: "10 ft" })]);
    const readers = groups.flatMap((g) => g.cells).filter((r) => r.From === "CR-1-01" && r.Cable !== "E1");
    expect(readers.map((r) => r.To)).toEqual(["ACP-1-01, board A"]);
  });
});
