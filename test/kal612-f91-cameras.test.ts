import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/** KAL-612 blind test set 6, fixes 91: camera models, mounts and head-end parts. */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f91-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const run = async (...argv: string[]): Promise<Record<string, unknown>> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return (reply as unknown as { result: Record<string, unknown> }).result;
};

type Row = Record<string, string>;
const rowsOf = (value: unknown): Row[] => {
  const out: Row[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === "object") {
      const record = node as Record<string, unknown>;
      if (typeof record["Part Number"] === "string") out.push(record as Row);
      Object.values(record).forEach(walk);
    }
  };
  walk(value);
  return out;
};

describe("the BOM buys the Block's camera", () => {
  it("buys a WV-S8544L Block's camera on R10, the WV-S8543's wall bracket (Battery Garage bug 3)", async () => {
    await run("job", "new", "Bom", "--name", "Bom");
    await run("device", "add", "Bom", "--block", "i-PRO WV-S8544L", "--typical", "R10");
    await run("device", "add", "Bom", "--block", "i-PRO WV-S8543");
    const rows = rowsOf(await run("schedule", "show", "Bom", "bom")).filter((row) => /^WV-S854/.test(row["Part Number"]!));
    expect(rows.map((row) => row["Part Number"]).sort()).toEqual(["WV-S8543", "WV-S8544L"]);
    // A typed Model still wins over the Block's.
    await run("device", "set", "Bom", "C-1-01", "--model", "WV-S8574L");
    const typed = rowsOf(await run("schedule", "show", "Bom", "bom")).filter((row) => /^WV-S85/.test(row["Part Number"]!));
    expect(typed.map((row) => row["Part Number"]).sort()).toEqual(["WV-S8543", "WV-S8574L"]);
  }, 60_000);

  it("keeps the new model when an end-of-sale Block takes the Typical of the model its maker names instead", async () => {
    await run("job", "new", "Eos", "--name", "Eos");
    await run("device", "add", "Eos", "--block", "Verkada CB62-TE", "--typical", "Q18");
    const rows = rowsOf(await run("schedule", "show", "Eos", "bom")).filter((row) => /^CB6/.test(row["Part Number"]!));
    expect(rows.map((row) => row["Part Number"])).toEqual(["CB63-TE"]);
  }, 60_000);
});
