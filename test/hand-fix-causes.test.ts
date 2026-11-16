import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** KAL-621: the door contact and REX on the library's own doors name the part EDC buys, not TBD. */
describe("KAL-621: library door rows name EDC's parts", () => {
  const lib = builtinTypicalsLibrary() as unknown as { typicals: { family: string; number: number; parts: { description: string; maker: string; partNumber: string; byOthers: boolean }[] }[] };
  const byCode = (code: string) => lib.typicals.find((t) => `${t.family}${t.number}` === code)!;
  it.each(["A1", "A2", "A3", "A5", "B6", "B7", "E1", "A10"])("%s buys a GRI 4460A contact", (code) => {
    const row = byCode(code).parts.find((p) => /Door Contact/.test(p.description))!;
    expect(`${row.maker} ${row.partNumber}`).toBe("GRI 4460A");
  });
  it.each(["A5", "B6", "B7"])("%s buys a Bosch DS160 REX", (code) => {
    const row = byCode(code).parts.find((p) => /Motion Sensor/.test(p.description))!;
    expect(`${row.maker} ${row.partNumber}`).toBe("Bosch DS160");
  });
});

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** KAL-631: a Typical note naming a Typical asked the detail page index, which read the notes again, round and round. */
describe("KAL-631: a Typical note that names a Typical", () => {
  it("issues the set", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-631-"));
    try {
      const ok = async (...argv: string[]) => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
      await ok("job", "new", "R", "--name", "R");
      await ok("device", "add", "R", "--block", "C", "--sheet", "B01", "--at", "5,5");
      await ok("typical", "edit", "R", "N2", "--note", "See {sheet:typical:N2}.");
      await ok("sheet", "notes", "R", "B01", "--add", "See {sheet:typical:N2}.");
      expect((await ok("job", "issue", "R")).pages).toBeGreaterThan(1);
    } finally { rmSync(root, { recursive: true, force: true }); }
  }, 120_000);
});
