// KAL-612 fixes 159, item 2: `closet wall --rack 6` buys a true 6U, the Echogear EDC's camera calculator buys
// ("ECHOGEAR 6U Compact Wall Rack", Hillsdale Memorial Park, Verkada Calculator 3.7 row 46); --rack 8 buys the 8U EWR-8-17SD.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const frame = (job: string) => wallFieldPlan(parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8")) as never).gear[0]!.rack!.frame;

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f159-rack-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("closet wall --rack 6 and 8 (fixes 159)", () => {
  it("6 buys the Echogear EGAV-PRE6U600D and says how to get the EWR; 8 buys the EWR-8-17SD with no note", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "R", "--block", "CD43", "--sheet", "B01", "--at", "4,4", "--at", "5,4");
    const six = await ok("closet", "wall", "R", "MDF", "--rack", "6");
    expect(six.notes).toEqual(["Plot buys Echogear's 6U wall rack, the EGAV-PRE6U600D. Middle Atlantic makes no 6U closed wall rack: for its 8U EWR-8-17SD, give --rack 8; for the 10U EWR-10-17SD, --rack 10."]);
    expect([frame("R").units, frame("R").maker, frame("R").partNumber]).toEqual([6, "Echogear", "EGAV-PRE6U600D"]);
    const list = (await ok("closet", "list", "R")).closets as { name: string; rack: string }[];
    expect(list.find((c) => c.name === "MDF")!.rack).toBe("6e");
    const words = ((await ok("override", "list", "R")).overrides as { words: string }[]).map((one) => one.words);
    expect(words).toContain("Rack in MDF: 6U wall rack");
    const eight = await ok("closet", "wall", "R", "MDF", "--rack", "8U");
    expect(eight.notes).toBeUndefined();
    expect([frame("R").units, frame("R").partNumber]).toEqual([8, "EWR-8-17SD"]);
    expect(((await ok("override", "list", "R")).overrides as { words: string }[]).map((one) => one.words)).toContain("Rack in MDF: 8U wall rack");
  }, 90_000);
});
