// ClickUp rebuild gaps, Nov 14: Linde Alpha (hub job 109 gaps 1 and 5): a job of backbone fiber only buys its fiber.
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

describe("a backbone-only job (hub job 109)", () => {
  it("prints a Bill of Materials and Cable Schedule with the fiber and its enclosures, and names its riser Network", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-109-"));
    try {
      const ok = async (...argv: string[]): Promise<any> => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
        return reply.result;
      };
      await ok("job", "new", "N", "--name", "N");
      await ok("closet", "add", "N", "--floor", "1", "--building", "Main");
      await ok("closet", "add", "N", "--floor", "1", "--building", "Shed", "--name", "IDF");
      for (const name of ["MDF", "IDF"]) await ok("closet", "wall", "N", name, "--rack", "none");
      const bom = JSON.stringify(await ok("schedule", "show", "N", "bom"));
      expect(bom).toContain("Fiber Enclosure");
      expect(bom).toContain("Fiber Optic Backbone");
      const titles = (await ok("sheet", "list", "N")).map((sheet: { title: string }) => sheet.title);
      expect(titles.some((title: string) => /Schedules/.test(title))).toBe(true);
      expect(titles).not.toContain("Security Systems Riser");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});

describe("BOM rows with no model (hub job 108 gap 4)", () => {
  it("keeps two TBD parts of different words on their own rows", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-108-"));
    try {
      const ok = async (...argv: string[]): Promise<any> => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
        return reply.result;
      };
      await ok("job", "new", "N", "--name", "N");
      await ok("closet", "add", "N", "--floor", "1");
      await ok("device", "add", "N", "--block", "PA", "--typical", "V30");
      const patch = { parts: [
        { key: 40, maker: "TBD", description: "Wireless Mic Receiver", partNumber: "Model to confirm" },
        { key: 41, maker: "TBD", description: "Tablet", partNumber: "Model to confirm" },
      ] };
      await ok("typical", "edit", "N", "V30", "--patch", JSON.stringify(patch));
      const bom = JSON.stringify(await ok("schedule", "show", "N", "bom"));
      expect(bom).toContain("Wireless Mic Receiver");
      expect(bom).toContain("Tablet");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
