import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { panelAtDoor } from "../src/document/panel-at-door.ts";

/** ClickUp rebuild job 113 (Norwood: Verkada ENGAGE and PIM hubs on AC12 RS-485 buses). */

describe("rebuild gaps 113 (CLI)", () => {
  it("gaps 1-2: Verkada hubs come from the library with a back box, and a panel with several hubs buys an AL175ULX", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "g113-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await run("job", "new", "N", "--name", "N");
    await run("typical", "new", "N", "--kind", "misc", "--from-library", "M17");
    await run("typical", "new", "N", "--kind", "misc", "--from-library", "M18");
    await run("block", "add", "N", "--name", "GWE", "--figure", "gateway", "--typical", "M17");
    await run("block", "add", "N", "--name", "PIM", "--figure", "gateway", "--typical", "M18");
    for (let k = 0; k < 4; k++) await run("device", "add", "N", "--block", "GWE", "--panel", "ACP-1-03");
    await run("device", "add", "N", "--block", "PIM", "--panel", "ACP-1-07");
    const bom = await run("schedule", "show", "N", "bom");
    const rows = bom.groups.flatMap((g: { rows: { cells: Record<string, string> }[] }) => g.rows).map((row: { cells: Record<string, string> }) => row.cells);
    expect(rows.find((row: Record<string, string>) => row["Part Number"] === "ACCX-HUB-GWE")?.Qty).toBe("4");
    // Three hubs past the first at 330 mA: 0.99 A, one supply. The lone PIM hub takes its door port's power.
    const supply = rows.find((row: Record<string, string>) => row["Part Number"] === "AL175ULX");
    expect(supply?.Qty).toBe("1");
    const check = await run("job", "check", "N");
    expect(JSON.stringify(check)).not.toMatch(/back box/i);
  }, 90_000);

  it("gap 3: a placed AC12 he sent to a closet by hand hangs in that closet, so its hub doors terminate there", () => {
    const placed = { kind: "placed", sheetId: "s", xIn: 1, yIn: 1 } as never;
    const ac12 = { placement: placed, fields: { model: "AC12", location: "Mail Room" } } as never;
    expect(panelAtDoor(ac12)).toBe(true);
    expect(panelAtDoor({ ...(ac12 as object), homeClosetId: "c1" } as never)).toBe(false);
    expect(panelAtDoor({ placement: placed, fields: { model: "AC12", location: "Door 101" }, homeClosetId: "c1" } as never)).toBe(true);
  });
});
