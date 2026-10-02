import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { DEVICE_COMMANDS } from "../src/agent/commands-device.ts";
import { presets } from "../src/agent/commands-library.ts";
import { TYPICALS_LIBRARY_FILE } from "../src/document/typicals-library.ts";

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
    const first = await ok("typical", "new", JOB, "--kind", "door", "--wiring", maglock);
    expect(first.changes.added).toEqual(["Typical B1"]);
    expect(first.note).toMatch(/Z9 is not a B code/);
    const strike = await presetFile("Door A5", "");
    expect((await ok("typical", "new", JOB, "--kind", "door", "--wiring", strike)).changes.added).toEqual(["Typical A1"]);
    // --family still wins.
    expect((await ok("typical", "new", JOB, "--kind", "door", "--family", "C", "--wiring", maglock)).changes.added).toEqual(["Typical C1"]);
  });

  it("keeps the wiring's own code when it is free, and says so when it renumbers", async () => {
    const a10 = await presetFile("Door A5", "A10");
    const kept = await ok("typical", "new", JOB, "--kind", "door", "--wiring", a10);
    expect(kept.changes.added).toEqual(["Typical A10"]);
    expect(kept.note).toBeUndefined();
    const again = await ok("typical", "new", JOB, "--kind", "door", "--wiring", a10);
    expect(again.changes.added).toEqual(["Typical A11"]);
    expect(again.note).toMatch(/A10 is already a Typical in this job, so the new one is A11/);
  });

  it("renumbers with typical code --to", async () => {
    await ok("typical", "new", JOB, "--kind", "door", "--wiring", await presetFile("Door B4"));
    await ok("typical", "code", JOB, "B4", "--to", "b12");
    expect((await ok("typical", "list", JOB)).map((t: { typical: string }) => t.typical)).toEqual(["B12"]);
    expect(((await runCommand(root, ["typical", "code", JOB, "B12", "--to", "12B"])) as { error?: string }).error).toMatch(/--to takes a code like A10/);
  });

  it("gives spec from the Typical's current code and title", async () => {
    await ok("typical", "new", JOB, "--kind", "door", "--wiring", await presetFile("Door B4"), "--subtitle", "Maglock door");
    await ok("typical", "code", JOB, "B4", "--family", "B", "--number", "7");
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
    // The card reader's default typical (A6) comes in with the first one, so the detail Sheet may already arrive at add.
    const added = await ok("device", "add", JOB, "--block", "CR");
    const tag = (await ok("device", "list", JOB))[0].device;
    const step = await ok("device", "set", JOB, tag, "--typical", "B4");
    expect(JSON.stringify([added, step.changes])).toMatch(/L01/);
  });

  it("save-to-library --dry-run writes nothing, and a shipped code is not hidden without --replace", async () => {
    const library = path.join(root, TYPICALS_LIBRARY_FILE);
    await ok("typical", "new", JOB, "--kind", "door", "--wiring", await presetFile("Door A5", "A1"));
    const shippedA1 = () => listed().then((codes) => codes.filter((c: string) => c === "A1").length);
    const listed = async () => (await ok("library", "list")).typicals.map((t: { typical: string }) => t.typical);
    expect(await shippedA1()).toBe(1);
    const refused = (await runCommand(root, ["typical", "save-to-library", JOB, "A1"])) as { ok: boolean; error?: string };
    expect(refused.ok).toBe(false);
    expect(refused.error).toMatch(/would hide the shipped library Typical A1 \(lib-door-a1/);
    expect(existsSync(library)).toBe(false);
    const dry = await ok("typical", "save-to-library", JOB, "A1", "--replace", "--dry-run");
    expect(dry).toMatchObject({ dryRun: true, wouldSave: "A1", hides: "lib-door-a1" });
    expect(existsSync(library)).toBe(false);
    expect(await ok("typical", "save-to-library", JOB, "A1", "--replace")).toMatchObject({ saved: "A1", hides: "lib-door-a1" });
    expect(existsSync(library)).toBe(true);
  });

});
