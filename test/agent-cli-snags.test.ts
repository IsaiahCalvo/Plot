import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { DEVICE_COMMANDS } from "../src/agent/commands-device.ts";
import { presets } from "../src/agent/commands-library.ts";

/**
 * Snags 7 to 10 from the Altronix proof (docs/ui/build-v4/agent-native/proof-log.md):
 * preset names repeat, a maglock door lands in family A, spec from keeps the
 * preset's title, and device set adds a detail Sheet without saying so.
 */

let root = "";
const JOB = "Snag Job";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

/** A shipped preset written to a file, with its code changed when asked. */
async function presetFile(name: string, code?: string): Promise<string> {
  const file = path.join(root, `${name.replace(/\W+/g, "-")}.json`);
  await ok("spec", "preset", name, "--out", file);
  if (code !== undefined) writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), code }));
  return file;
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-agent-snags-"));
  await ok("job", "new", JOB, "--name", JOB);
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("plot command layer: proof snags", () => {
  it("names every preset once, and the A1 copy with a Wiegand reader by its reader", async () => {
    const names = (await ok("spec", "presets")).map((p: { name: string }) => p.name);
    expect(new Set(names.map((n: string) => n.toLowerCase())).size).toBe(names.length);
    expect(names).toContain("Door A1");
    expect(names).toContain("Door A1-Wiegand");
    expect(presets().find((p) => p.name === "Door A1-Wiegand")!.spec.parts.find((p) => p.id === "CR")!.productId).toMatch(/^Wiegand/);
    const spec = JSON.parse(JSON.stringify(await ok("spec", "preset", "door a1-wiegand")));
    expect(spec.code).toBe("A1");
  });

  it("puts a maglock door in family B when the code does not say", async () => {
    const maglock = await presetFile("Door B4", "Z9");
    expect((await ok("typical", "new", JOB, "--kind", "door", "--wiring", maglock)).changes.added).toEqual(["Typical B1"]);
    const strike = await presetFile("Door A5", "");
    expect((await ok("typical", "new", JOB, "--kind", "door", "--wiring", strike)).changes.added).toEqual(["Typical A1"]);
    // The code's own letter still wins, and so does --family.
    expect((await ok("typical", "new", JOB, "--kind", "door", "--wiring", await presetFile("Door B4"))).changes.added).toEqual(["Typical B2"]);
    expect((await ok("typical", "new", JOB, "--kind", "door", "--family", "C", "--wiring", maglock)).changes.added).toEqual(["Typical C1"]);
  });

  it("gives spec from the Typical's current code and title", async () => {
    await ok("typical", "new", JOB, "--kind", "door", "--wiring", await presetFile("Door B4"), "--subtitle", "Maglock door");
    await ok("typical", "code", JOB, "B1", "--family", "B", "--number", "7");
    const spec = await ok("spec", "from", JOB, "B7");
    expect(spec.code).toBe("B7");
    expect(spec.title).toBe("Door Type B7 Layout and Wiring");
    expect(JSON.stringify(spec)).not.toContain("Door Type B4");
  });

  it("says in device set's help that --typical adds the detail Sheet, and the reply lists it", async () => {
    const help = DEVICE_COMMANDS.find((c) => c.name === "device set")!;
    expect(help.usage).toMatch(/--typical A1 \([^)]*detail Sheet/);
    expect(help.summary).toMatch(/detail Sheet \(like L01\)/);
    await ok("typical", "new", JOB, "--kind", "door", "--wiring", await presetFile("Door B4"));
    await ok("device", "add", JOB, "--block", "CR");
    const tag = (await ok("device", "list", JOB))[0].device;
    const step = await ok("device", "set", JOB, tag, "--typical", "B1");
    expect(JSON.stringify(step.changes)).toMatch(/L01/);
  });
});
