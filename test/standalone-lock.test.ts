// Mt Vernon gap 2 (Nov 13): an owner's Schlage BE467F ENGAGE in basic mode stands alone, on four AA batteries.
// Its Type C1 drew no gateway, and Issue asked 30 times for a gateway and a voltage.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { parsePlot } from "../src/document/model.ts";
import { isStandaloneLock } from "../src/document/panel-layout/wireless.ts";
import { parseWiring } from "../src/document/typical-wiring-parse.ts";

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const SPEC = path.resolve("test/fixtures/c1-engage-standalone.json");

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-standalone-lock-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a standalone battery lock", () => {
  it("reads as standalone from its notes", () => {
    expect(isStandaloneLock(parseWiring(JSON.parse(readFileSync(SPEC, "utf8"))) ?? undefined)).toBe(true);
  });

  it("asks for no gateway and no voltage", async () => {
    const job = "Units";
    await ok("job", "new", job, "--name", job);
    const made = await ok("typical", "new", job, "--kind", "door", "--wiring", SPEC);
    const code = (made.changes.added as string[]).find((name) => name.startsWith("Typical "))!.slice(8);
    await ok("device", "add", job, "--block", "D", "--sheet", "B01", "--at", "5,5", "--at", "7,5", "--typical", code);
    const doc = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    const words = setWarnings(doc as never).map((w) => setWarningText(w as never));
    expect(words.filter((text) => /No gateway|No voltage/.test(text))).toEqual([]);
  });
});
