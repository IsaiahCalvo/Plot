// KAL-612 fixes 159, item 4: `typical new --from-library <code> --again` takes a number no library Typical of its family
// holds, so a library code brought in later keeps its own code (an N1 copy as N2 made library N2, an Axis camera, come
// in as N3, and `--typical N2` hints named the copy).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { nextTypicalNumber, typicalCode } from "../src/document/typicals.ts";
import { parsePlot } from "../src/document/model.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-f159-again-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

describe("a second library copy's code (fixes 159)", () => {
  it("skips every library code of the family, and the library's own A6 then comes in as A6", async () => {
    const past = nextTypicalNumber(builtinTypicalsLibrary().typicals, "A");
    await ok("job", "new", "T", "--name", "T");
    await ok("typical", "new", "T", "--from-library", "A5");
    const again = await ok("typical", "new", "T", "--from-library", "A5", "--again");
    expect(again.changes.added).toEqual([`Typical A${past}`]);
    expect(again.label).toBe(`Add Typical A${past}, a second copy of library A5`);
    expect((await ok("typical", "new", "T", "--from-library", "A6")).changes.added).toEqual(["Typical A6"]);
    // A third copy goes one past the second.
    expect((await ok("typical", "new", "T", "--from-library", "A5", "--again")).changes.added).toEqual([`Typical A${past + 1}`]);
    // Undo takes the copy and its code back in one step.
    await ok("undo", "T");
    const codes = parsePlot(readFileSync(path.join(root, "T", "T.plt"), "utf8")).typicals.map(typicalCode);
    expect(codes).toContain(`A${past}`);
    expect(codes).not.toContain(`A${past + 1}`);
  }, 120_000);
});
