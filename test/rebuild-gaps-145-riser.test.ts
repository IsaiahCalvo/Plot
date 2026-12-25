import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";

/** ClickUp rebuild job 145 (Rumson: Nyquist head end swap on 13 existing-wiring zones), gap 2. */
const root = mkdtempSync(path.join(tmpdir(), "g145-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...a: string[]): Promise<any> => {
  const reply = await runCommand(root, a);
  if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
  return reply.result;
};

describe("rebuild gap 145-2", () => {
  it("lists existing-wiring zones by amp and channel, and lands them on the amps, not the patch panel", async () => {
    await run("job", "new", "R", "--name", "R");
    await run("closet", "add", "R", "--floor", "1", "--name", "IT");
    await run("device", "add", "R", "--block", "AMP", "--sheet", "B01", "--at", "5,11", "--closet", "IT", "--zone", "Upper Gym @ 70 V, Auditorium @ 70 V");
    await run("device", "add", "R", "--block", "AMP", "--sheet", "B01", "--at", "6,11", "--closet", "IT", "--zone", "Outdoor @ 70 V, Cafeteria @ 70 V");
    const job = readdirSync(path.join(root, "R")).find((n) => n.endsWith(".plt"))!;
    const model = buildRiserModel(parsePlot(readFileSync(path.join(root, "R", job), "utf8")) as never);
    expect(model.groups.filter((g) => g.key.startsWith("existing-zone:")).map((g) => g.head)).toEqual([
      "To Zone Upper Gym, AMP-1-01 Ch 1:", "To Zone Auditorium, AMP-1-01 Ch 2:", "To Zone Outdoor, AMP-1-02 Ch 1:", "To Zone Cafeteria, AMP-1-02 Ch 2:",
    ]);
    const closet = model.closets.find((c) => c.closet.name === "IT")!;
    const toAmps = closet.direct?.find((d) => /Existing 70 V/.test(d.code));
    expect(toAmps?.code).toBe("(4) Existing 70 V");
    expect(toAmps?.lines).toEqual(["AMP-1-01", "AMP-1-02"]);
    // The amps print once, in the run's box, not again as loose head-end gear.
    expect(closet.headEnd.map((h) => h.name)).not.toContain("AMP-1-01");
  }, 90_000);
});
