import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-lens-bom-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const lensRows = async (job: string): Promise<string[]> => {
  const bom = JSON.stringify(await ok("schedule", "show", job, "bom"));
  return [...bom.matchAll(/"Part Number":"(LENS(?:UPS|INT|ACI)[^"]*)","Qty":"(\d+)"/g)].map((m) => `${m[1]} x${m[2]}`).sort();
};

/** Lavallette (hub job 131 gap 2) and New Hanover (127 gap 7) typed every LENS head end extra by bom add. */
describe("a LENS head end buys its UPS, shelf and integrations", () => {
  it("buys the UPS, shelf and phone tie, the paging tie with paging, the access tie with doors; a typed line stands", async () => {
    await ok("job", "new", "L", "--name", "L");
    await ok("device", "add", "L", "--block", "LENS IP");
    expect(await lensRows("L")).toEqual(["LENSINTTEL2 x1", "LENSUPS1500a x1", "LENSUPSshelf x1"]);
    await ok("device", "add", "L", "--block", "SPK");
    await ok("device", "add", "L", "--block", "CR");
    expect(await lensRows("L")).toEqual(["LENSACI x1", "LENSINTPAG1 x1", "LENSINTTEL2 x1", "LENSUPS1500a x1", "LENSUPSshelf x1"]);
    await ok("bom", "add", "L", "--description", "LENS 1500VA UPS with wall shelf", "--maker", "Eastern DataComm", "--part", "LENSUPS1500 + LENSUPSSHELF", "--qty", "1");
    await ok("bom", "add", "L", "--description", "LENS paging integration", "--maker", "Eastern DataComm", "--part", "LENSINTPAG2", "--qty", "1");
    expect(await lensRows("L")).toEqual(["LENSACI x1", "LENSINTPAG2 x1", "LENSINTTEL2 x1", "LENSUPS1500 + LENSUPSSHELF x1"]);
  }, 60_000);
});
