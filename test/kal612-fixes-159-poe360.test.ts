// KAL-612 fixes 159, item 1: an outdoor enclosure whose switch powers its own PoE ports from 120 VAC (NVT Phybridge CLEER,
// NV-CLR-024-10G) buys no Altronix POE360; the POE360 is the 56 VDC supply for Altronix's NetWay boards (DS_POE360;
// Carteret INT p.3: three POE360 for three NetWay boards).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { ownsPoeSupply } from "../src/document/wall-fields/enclosure-power.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-f159-poe-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const supplies = async () => ((await ok("gear", "list", "P", "IDF")).closets[0].boxes as { kind: string; model: string }[]).filter((b) => b.kind === "dcSupply").map((b) => b.model);

describe("POE360 beside a switch with its own AC supply (fixes 159)", () => {
  it("knows the CLEER switches", () => {
    expect(ownsPoeSupply("NV-CLR-024-10G")).toBe(true);
    expect(ownsPoeSupply("NETWAYSP8WP")).toBe(false);
  });

  it("buys POE360s for Plot's NetWay switch, none once the switch is a Phybridge CLEER, and back on undo", async () => {
    await ok("job", "new", "P", "--name", "P", "--systems", "Video Surveillance");
    await ok("closet", "add", "P", "--floor", "1", "--name", "IDF", "--kind", "outdoor", "--room", "At the panel");
    await ok("closet", "spot", "P", "IDF", "--sheet", "B01", "--at", "4,4");
    for (const x of [8, 9, 10, 11, 12, 13]) await ok("device", "add", "P", "--block", "Verkada CB62-E", "--sheet", "B01", "--at", `${x},8`, "--location", `Pole ${x}`, "--typical", "Q16");
    expect((await supplies()).length).toBeGreaterThan(0);
    expect(new Set(await supplies())).toEqual(new Set(["ALT-POE360"]));
    await ok("gear", "set", "P", "IDF", "SW-IDF", "--model", "NV-CLR-024-10G", "--maker", "NVT Phybridge");
    expect(await supplies()).toEqual([]);
    const bom = (await ok("schedule", "show", "P", "bom")).groups.flatMap((g: { rows: { cells: Record<string, string> }[] }) => g.rows.map((r) => r.cells));
    expect(bom.some((row: Record<string, string>) => row["Part Number"] === "ALT-POE360")).toBe(false);
    await ok("undo", "P");
    expect(new Set(await supplies())).toEqual(new Set(["ALT-POE360"]));
  }, 180_000);
});
