import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-130-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r; };
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, readdirSync(path.join(root, job)).find((n) => n.endsWith(".plt"))!), "utf8"));

/** ClickUp rebuild job 130 (Hillside rec building) gap 4: swap-part doubled a telephoto suffix in the heading. */
describe("rebuild gap 130-4", () => {
  it("swaps CB53-TE in a heading for CB63-TE, not CB63-TE-TE", async () => {
    await ok("job", "new", "J", "--name", "J");
    await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "Q1");
    await ok("typical", "edit", "J", "Q1", "--subtitle", "Verkada CB53-TE Telephoto Bullet");
    await ok("typical", "swap-part", "J", "Q1", "1", "--part", "CB63-TE");
    const q1 = docOf("J").typicals.find((t) => t.family === "Q" && t.number === 1)!;
    expect(q1.subtitle).toBe("Verkada CB63-TE Telephoto Bullet");
  }, 60_000);
});
