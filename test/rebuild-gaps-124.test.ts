import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

describe("typical edit --replace-parts (Clifton, hub job 124 gaps 1 and 2)", () => {
  it("takes rows with no maker or key, and keeps the reader at its key", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "g124-"));
    const ok = async (...argv: string[]): Promise<any> => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "J", "--name", "J");
    await ok("device", "add", "J", "--block", "CR", "--typical", "library:A8");
    const patch = path.join(root, "p.json");
    writeFileSync(patch, JSON.stringify({ parts: [
      { description: "Junction Box", byOthers: true },
      { description: "Card Reader", maker: "Verkada", partNumber: "AD34", byOthers: true },
      { description: "Electric Strike, never electrified", existing: true },
    ] }));
    await ok("typical", "edit", "J", "A8", "--patch", patch, "--replace-parts");
    const rows: string[] = (await ok("typical", "show", "J", "A8")).parts;
    expect(rows[0]).toMatch(/^1\. (GRI, )?Door Contact(, 4460A)? \(not used\)/);
    expect(rows[1]).toMatch(/^2\. .*AD34/);
    expect(rows[2]).toMatch(/^3\. Electric Strike/);
  });
});
