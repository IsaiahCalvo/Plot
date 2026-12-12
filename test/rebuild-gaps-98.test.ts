// ClickUp rebuild gaps, Nov 14: Haledon Municipal Complex (hub job 98), Verkada doors with in/out readers.
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

async function haledon(run: (ok: (...argv: string[]) => Promise<any>) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-98-"));
  try {
    const ok = async (...argv: string[]) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "H", "--name", "H");
    await ok("closet", "add", "H", "--floor", "1");
    await ok("device", "add", "H", "--block", "ACP", "--sheet", "B01", "--at", "5,5");
    await run(ok);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const licenses = (bom: unknown): number => {
  let qty = 0;
  const walk = (o: unknown) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === "object") {
      const cells = (o as { cells?: Record<string, string> }).cells;
      if (cells && !Array.isArray(cells) && cells["Part Number"] === "LIC-AC-5Y-CAP") qty += Number(cells.Qty);
      Object.values(o).forEach(walk);
    }
  };
  walk(bom);
  return qty;
};

describe("Haledon Municipal (hub job 98)", () => {
  it("joins an exit reader to its door: one door, one license, its own reader port after the door's (gaps 1, 4)", async () => {
    await haledon(async (ok) => {
      await ok("device", "add", "H", "--block", "CR", "--sheet", "B01", "--at", "20,20", "--typical", "A6", "--door", "D-1-05");
      await ok("device", "add", "H", "--block", "CR", "--sheet", "B01", "--at", "40,20", "--typical", "A6", "--door", "D-1-04");
      await ok("device", "add", "H", "--block", "CR", "--sheet", "B01", "--at", "21,20", "--typical", "A13", "--door", "D-1-05 Exit");
      const show = await ok("panel", "show", "H", "ACP-1-01");
      expect(show.landings.map((landing: { door: string; port: number }) => [landing.door, landing.port])).toEqual([
        ["D-1-04", 1],
        ["D-1-05", 2],
        ["D-1-05 Exit", 3],
      ]);
      expect(licenses(await ok("schedule", "show", "H", "bom"))).toBe(2);
      const doorRows = (await ok("schedule", "show", "H", "door")).rows as { Tag: string }[];
      expect(doorRows.map((row) => row.Tag)).toEqual(["CR-1-01", "CR-1-02"]);
    });
  });

  it("joins an exit reader whose Door names the door's Tag", async () => {
    await haledon(async (ok) => {
      await ok("device", "add", "H", "--block", "CR", "--sheet", "B01", "--at", "20,20", "--typical", "A6");
      await ok("device", "add", "H", "--block", "CR", "--sheet", "B01", "--at", "21,20", "--typical", "A13", "--door", "CR-1-01 exit");
      const show = await ok("panel", "show", "H", "ACP-1-01");
      expect(show.landings.map((landing: { door: string }) => landing.door)).toEqual(["D-1-01", "D-1-01 Exit"]);
      expect(licenses(await ok("schedule", "show", "H", "bom"))).toBe(1);
    });
  });

  it("prints a typed lock model's own words on the BOM, not the Typical's strike (gap 2)", async () => {
    const { lockModelWords } = await import("../src/document/lock-models.ts");
    const drawn = "Electric Strike, recessed, fail-secure";
    expect(lockModelWords("HES 9500-630", drawn)).toBe("Electric Strike, surface mount, for rim exit devices");
    expect(lockModelWords("Sargent MLRK1", drawn)).toBe("Motorized Latch Retraction Kit");
    expect(lockModelWords("Acme 123", drawn)).toBe("Electric Strike");
    await haledon(async (ok) => {
      await ok("device", "add", "H", "--block", "CR", "--sheet", "B01", "--at", "20,20", "--typical", "A6");
      await ok("device", "set", "H", "CR-1-01", "--lockModel", "HES 9500-630");
      const bom = JSON.stringify(await ok("schedule", "show", "H", "bom"));
      expect(bom).toContain("Electric Strike, surface mount, for rim exit devices");
    });
  });

  // A pinned intercom door is a door on the AC panel: Verkada sells "One door license per door on" its controllers, on top
  // of the intercom license (help.verkada.com, Manage your licenses; licence lane, 2026-11-16). Own-controller intercoms take none.
  it("lands a TD33 door on the panel port he pins, and it takes a door license there (gap 3)", async () => {
    await haledon(async (ok) => {
      await ok("device", "add", "H", "--block", "CR", "--sheet", "B01", "--at", "20,20", "--typical", "A6");
      await ok("device", "add", "H", "--block", "IC", "--sheet", "B01", "--at", "30,20", "--typical", "A11");
      expect((await ok("panel", "show", "H", "ACP-1-01")).landings).toHaveLength(1);
      await ok("panel", "set", "H", "ACP-1-01", "--model", "AC43");
      await ok("panel", "port", "H", "IC-1-01", "--board", "A", "--port", "3");
      const show = await ok("panel", "show", "H", "ACP-1-01");
      expect(show.landings.map((landing: { devices: string[]; port: number }) => [landing.devices[0], landing.port])).toEqual([["CR-1-01", 1], ["IC-1-01", 3]]);
      expect(show.findings).toEqual([]);
      expect(licenses(await ok("schedule", "show", "H", "bom"))).toBe(2);
    });
  });
});
