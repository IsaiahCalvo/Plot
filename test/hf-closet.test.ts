import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { abbreviationsInSet } from "../src/document/abbreviations.ts";
import { defaultFrontMatter } from "../src/document/front-matter.ts";
import { runCommand } from "../src/agent/commands.ts";

/** Run Plot commands in a throwaway jobs folder. */
async function inJob<T>(body: (ok: (...argv: string[]) => Promise<any>, run: (...argv: string[]) => Promise<any>) => Promise<T>): Promise<T> {
  const root = mkdtempSync(path.join(tmpdir(), "plot-closet-"));
  try {
    const run = async (...argv: string[]) => (await runCommand(root, argv)) as any;
    const ok = async (...argv: string[]) => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
    return await body(ok, run);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

/** KAL-626: a device code lists only when the job has that kind of Device (jobs 29 gap 10, 19 gap 8). */
describe("KAL-626: device codes need a Device", () => {
  const codes = (texts: string[], printed: string[], kinds: string[]) => abbreviationsInSet(defaultFrontMatter(), texts, printed, new Set(kinds)).map((a) => a.code);
  it("drops C, CR, D and ESL on a paging job", () => {
    expect(codes(["SPK-1-01"], ["C", "D", "CR", "ESL", "AFF"], ["SPK"])).toEqual(["AFF"]);
  });
  it("keeps C on a camera job and door hardware on a door job", () => {
    expect(codes(["C-1-01"], ["ESL"], ["C"])).toEqual(["C"]);
    expect(codes(["D-1-01"], ["ESL", "CR", "C"], ["D"])).toEqual(["CR", "D", "ESL"]);
  });
  it("lists a paging job's own codes and no room name", () =>
    inJob(async (ok) => {
      await ok("job", "new", "R", "--name", "R");
      await ok("device", "add", "R", "--block", "SPK", "--sheet", "B01", "--at", "5,5");
      await ok("device", "set", "R", "SPK-1-01", "--location", "ESL 208");
      await ok("device", "add", "R", "--block", "HRN", "--sheet", "B01", "--at", "7,5");
      const front = await ok("front", "show", "R");
      const listed = front.abbreviations.map((a: any) => a.code);
      for (const code of ["C", "CR", "D", "ESL"]) expect(listed).not.toContain(code);
      // The SPT15A is an outdoor horn: exterior with no Location word (Fort Lee gap 6).
      expect(front.legendPrints.join(" | ")).toMatch(/horn, exterior/i);
    }), 120_000);
});
