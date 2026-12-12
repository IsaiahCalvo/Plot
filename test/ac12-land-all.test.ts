// Avon and Hillsdale: an AC12 hung at its door runs its own CAT6 home, and Land all must land it
// on the closet switch (it skipped every panel, so Issue kept "Not landed" after the fix it asked for).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-ac12-land-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("Land all takes an AC12's own CAT6", () => {
  it("lands the door panel's A1 on the closet switch, and Issue no longer says Not landed", async () => {
    const job = "Doors";
    await ok("job", "new", job, "--name", job);
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "4,4");
    await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "10,6", "--model", "AC12");
    const tag = (await ok("device", "list", job)).find((d: any) => d.block === "ACP").device as string;
    await ok("device", "set", job, tag, "--cable", "A1");
    await ok("closet", "land-all", job);
    const acp = (await ok("device", "list", job)).find((d: any) => d.device === tag);
    expect(acp.patch.switch).toMatch(/^SW-MDF/);
    const issue = await ok("job", "issue", job, "--out", "set.pdf");
    expect((issue.warnings ?? []).filter((w: string) => w.includes(tag) && /Not landed|no cable takes it home/.test(w))).toEqual([]);
  });
});
