import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { drawnPartClashes } from "../src/document/drawn-part-checks.ts";

/**
 * ClickUp job 59, Waldo International School (Nov 14): two TD63 intercoms on existing doors, each relaying into the
 * existing ACM8's input over a reused reader pair, one reused CAT6 and one new. Gaps 2 to 5.
 */

let root = "";
let file = "";
const JOB = "Waldo";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Row = { cells: Record<string, string> };
async function rows(table: string): Promise<Row[]> {
  const shown = await ok("schedule", "show", JOB, table);
  return [...(shown.rows instanceof Array ? shown.rows : []), ...(shown.groups ?? []).flatMap((group: { rows: Row[] }) => group.rows)];
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-waldo-"));
  file = path.join(root, (await ok("job", "new", JOB, "--name", JOB)).job);
  await ok("closet", "add", JOB, "--floor", "1", "--name", "IT Closet", "--room", "Elec. Closet");
  await ok("typical", "new", JOB, "--kind", "door", "--from-library", "A9");
  const typical = parsePlot(readFileSync(file, "utf8")).typicals.find((t) => typicalCode(t) === "A9")!;
  // The intercom row typed TD63; the lock, contact and REX rows are the door's existing hardware.
  const patch = typical.parts.map((part) =>
    /intercom/i.test(part.description) ? { key: part.key, partNumber: "TD63" } : /lock|strike|contact|exit/i.test(part.description) ? { key: part.key, existing: true } : { key: part.key },
  );
  await ok("typical", "edit", JOB, "A9", "--patch", JSON.stringify({ parts: patch }));
  await ok("cable", "add", JOB, "--code", "A1X", "--description", "Existing CAT6, trace and test before reuse", "--application", "Intercom data and PoE", "--existing");
  await ok("cable", "add", JOB, "--code", "L1X", "--description", "Existing reader cable, one isolated pair", "--application", "Intercom Relay 1 to the panel input", "--existing");
  await ok("device", "add", JOB, "--block", "IC", "--sheet", "B01", "--at", "5,5", "--typical", "A9");
  await ok("device", "add", JOB, "--block", "IC", "--sheet", "B01", "--at", "9,5", "--typical", "A9");
  await ok("device", "set", JOB, "IC-1-01", "--cable", "A1X, L1X");
  await ok("device", "set", JOB, "IC-1-02", "--cable", "A1, L1X");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("Waldo: intercoms on existing doors", () => {
  it("tags a reused CAT6 as the Typical's own data cable, so no two cables share a tag (gap 2)", async () => {
    const cable = await rows("cable");
    const tags = cable.map((row) => `${row.cells.From} ${row.cells.Cable} ${row.cells["Cable Tag"]}`);
    expect(tags).toEqual(expect.arrayContaining(["IC-1-01 A1X IC-01-01", "IC-1-01 L1X CR-D-01-01", "IC-1-02 A1 IC-01-02", "IC-1-02 L1X CR-D-01-02"]));
    const each = cable.map((row) => row.cells["Cable Tag"]);
    expect(new Set(each).size).toBe(each.length);
  });

  it("counts the Devices by the intercom row, not TBD (gap 4)", async () => {
    const bom = await rows("bom");
    const device = bom.find((row) => row.cells.Item === "A9" && /TD63|Intercom/.test(row.cells.Description ?? "") && row.cells.Qty === "2")!;
    expect(device.cells.Manufacturer).toBe("Verkada");
    expect(device.cells["Part Number"]).toBe("TD63");
  });

  it("names each door by its intercom on the pages, not a made-up D-1-01 (gap 5)", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "12,5", "--location", "IT Closet");
    await ok("device", "status", JOB, "ACP-1-01", "existing");
    const panels = await ok("panel", "list", JOB);
    expect(panels.existing.flatMap((panel: { doors: string[] }) => panel.doors)).toEqual(["IC-1-01", "IC-1-02"]);
  });

  it("swaps the drawn intercom to a TD63 from the library (gap 3)", async () => {
    const typical = parsePlot(readFileSync(file, "utf8")).typicals.find((t) => typicalCode(t) === "A9")!;
    const key = typical.parts.find((part) => part.partNumber === "TD63")!.key;
    await ok("typical", "swap-part", JOB, "A9", String(key), "--part", "verkada-td63");
    const after = parsePlot(readFileSync(file, "utf8")).typicals.find((t) => typicalCode(t) === "A9")!;
    expect(after.wiring?.parts.find((part) => part.kind === "intercom")?.productId).toBe("Verkada TD63");
    // The row reads the swapped part's maker and model, not its mount words, and Issue finds no clash.
    expect(after.parts.find((part) => part.key === key)).toMatchObject({ maker: "Verkada", partNumber: "TD63" });
    const job = parsePlot(readFileSync(file, "utf8"));
    expect(drawnPartClashes(job)).toEqual([]);
  });
});
