import { describe, expect, it } from "vitest";
import { boxesText } from "../src/document/set-schedules/bom.ts";

describe("one short composite run is a 100 ft cut (South River trailer, hub job 116 gap 3)", () => {
  it("orders 100 ft for a 75 ft run and reels past that", () => {
    expect(boxesText({ runs: 1, feet: 75, measured: 1 }, "Composite", true)).toBe("; order 100 ft, cut length");
    expect(boxesText({ runs: 3, feet: 300, measured: 3 }, "Composite", true)).toBe("; order 1 reel of 500 ft");
  });
});

import { runCommand } from "../src/agent/commands.ts";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

describe("a swap takes the old model's notes with it (hub job 116 gap 1)", () => {
  it("TD33 notes give way to library A9's TD53 notes", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "g116-"));
    const ok = async (...argv: string[]): Promise<any> => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "J", "--name", "J");
    await ok("device", "add", "J", "--block", "CR", "--typical", "library:A11");
    const code = (await ok("typical", "list", "J")).map((t: { typical: string }) => t.typical).find((c: string) => c.startsWith("A"));
    const before = (await ok("typical", "show", "J", code)).notes.join("\n");
    expect(before).toMatch(/TD33/);
    await ok("typical", "swap-part", "J", code, "IC", "--from", "A9");
    const after = (await ok("typical", "show", "J", code)).notes.join("\n");
    expect(after).not.toMatch(/TD33/);
    expect(after).toMatch(/TD53/);
    expect((await ok("typical", "show", "J", code)).heading).toMatch(/TD53 Intercom Door/);
  });
});

import { rowWords } from "../src/document/typical-actions.ts";

describe("key words with a comma after the model (Woodland Park, hub job 118 gap 5)", () => {
  it("takes the product's model, not the words after the last comma", () => {
    const row = rowWords({ label: "REX", keyText: "ACSI, K-103 REX Switch Kit for the SARGENT 8810, wired to the AD-400 RTX", productId: "ACSI K-103" });
    expect([row.maker, row.partNumber]).toEqual(["ACSI", "K-103"]);
    expect(row.description).toBe("K-103 REX Switch Kit for the SARGENT 8810, wired to the AD-400 RTX");
  });
});
