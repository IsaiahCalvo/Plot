// Watchung after Land all: each distributed amplifier lands on port 1 of its own IDF switch.
// Its uplink tag (V18 "AMP-yy-zz") must keep the amplifier's number, not the port, or every amp prints AMP-01-01.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { cableTag, runsOf } from "../src/document/links/index.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-amp-tag-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("amplifier uplink tags after Land all", () => {
  it("keeps each amplifier's own number when every amp lands on port 1 of its own IDF", async () => {
    const job = "Amps";
    await ok("job", "new", job, "--name", job);
    for (const [name, x] of [["IDF 1", 4], ["IDF 2", 20]] as const) {
      await ok("closet", "add", job, "--floor", "1", "--name", name);
      await ok("closet", "spot", job, name, "--sheet", "B01", "--at", `${x},10`);
    }
    await ok("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", "3,8", "--zone", "1");
    await ok("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", "21,8", "--zone", "2");
    await ok("device", "add", job, "--block", "AMP", "--sheet", "B01", "--at", "4,11", "--zone", "1", "--closet", "IDF 1");
    await ok("device", "add", job, "--block", "AMP", "--sheet", "B01", "--at", "20,11", "--zone", "2", "--closet", "IDF 2");
    await ok("closet", "land-all", job);
    const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
    const doc = parsePlot(readFileSync(path.join(root, job, file), "utf8"));
    const amps = doc.devices.filter((device) => device.name.startsWith("AMP"));
    const tags = amps.map((amp) => {
      const run = runsOf(doc as never).find((item) => item.a.kind === "device" && item.a.deviceId === amp.id && item.b.kind === "port")!;
      expect(run, `${amp.name} lands on a switch port`).toBeTruthy();
      return cableTag(doc as never, run);
    });
    expect(tags).toEqual(["AMP-01-01", "AMP-01-02"]);
    expect(setWarnings(doc as never).map((w) => setWarningText(w as never)).filter((text) => /share tag/.test(text))).toEqual([]);
  });
});
