import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-632: each building numbers its own tags from 01, as EDC's designs do (Greenwich job 150 gap 3,
 * Denville job 156 gap 2, Great Meadows job 163 gap 6).
 */
describe("KAL-632: tags start again in each building", () => {
  it("numbers each building from 01, keeps old tags, and asks which building a shared tag means", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-632-"));
    try {
      const run = async (...argv: string[]) => (await runCommand(root, argv)) as any;
      const ok = async (...argv: string[]) => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
      await ok("job", "new", "G", "--name", "G");
      await ok("sheet", "add", "G", "--section", "B", "--floor", "1");
      // Before any building is named, tags run on across the floor, as today.
      await ok("device", "add", "G", "--block", "C", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "G", "--block", "C", "--sheet", "B02", "--at", "5,5");
      const names = async () => ((await ok("device", "list", "G")) as any[]).map((d) => d.device) as string[];
      expect(await names()).toEqual(["C-1-01", "C-1-02"]);
      await ok("sheet", "building", "G", "B01", "--building", "Nehaunsey MS");
      await ok("sheet", "building", "G", "B02", "--building", "Broad St");
      // Naming the buildings rewrites no tag.
      expect(await names()).toEqual(["C-1-01", "C-1-02"]);
      // A new camera counts within its own building.
      await ok("device", "add", "G", "--block", "C", "--sheet", "B01", "--at", "6,5");
      await ok("device", "add", "G", "--block", "C", "--sheet", "B02", "--at", "6,5");
      expect(await names()).toEqual(["C-1-01", "C-1-02", "C-1-02", "C-1-03"]);
      // Renumbering Broad St's cameras starts that building at 01.
      const list = (await ok("device", "list", "G")) as any[];
      const broad = list.filter((d) => d.sheet === "B02").map((d) => d.id);
      await ok("device", "renumber", "G", ...broad);
      expect(((await ok("device", "list", "G")) as any[]).filter((d) => d.sheet === "B02").map((d) => d.device)).toEqual(["C-1-01", "C-1-02"]);
      // A tag two buildings share is never picked at random.
      const shared = await run("device", "set", "G", "C-1-01", "--description", "x");
      expect(shared.ok).toBe(false);
      expect(JSON.stringify(shared)).toMatch(/more than one building/);
      await ok("device", "set", "G", "Broad St/C-1-01", "--description", "Lobby");
      await ok("device", "set", "G", "B01/C-1-01", "--description", "Office");
      const after = (await ok("device", "list", "G")) as any[];
      expect(after.find((d) => d.sheet === "B02" && d.device === "C-1-01").description).toBe("Lobby");
      expect(after.find((d) => d.sheet === "B01" && d.device === "C-1-01").description).toBe("Office");
      // An unplaced camera has no building, so it numbers past every building on the floor.
      await ok("device", "add", "G", "--block", "C", "--floor", "1");
      expect((await names()).at(-1)).toBe("C-1-04");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 120_000);

  it("closes a gap in one building only", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-632b-"));
    try {
      const ok = async (...argv: string[]) => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
      await ok("job", "new", "D", "--name", "D");
      await ok("sheet", "add", "D", "--section", "B", "--floor", "1");
      await ok("sheet", "building", "D", "B01", "--building", "Valleyview");
      await ok("sheet", "building", "D", "B02", "--building", "Riverview");
      for (const at of ["3,3", "4,3", "5,3"]) await ok("device", "add", "D", "--block", "C", "--sheet", "B01", "--at", at);
      for (const at of ["3,3", "4,3"]) await ok("device", "add", "D", "--block", "C", "--sheet", "B02", "--at", at);
      const rows = async () => ((await ok("device", "list", "D")) as any[]).map((d) => `${d.sheet} ${d.device}`);
      expect(await rows()).toEqual(["B01 C-1-01", "B01 C-1-02", "B01 C-1-03", "B02 C-1-01", "B02 C-1-02"]);
      await ok("device", "delete", "D", "B01/C-1-01");
      expect(await rows()).toEqual(["B01 C-1-01", "B01 C-1-02", "B02 C-1-01", "B02 C-1-02"]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 120_000);
});
