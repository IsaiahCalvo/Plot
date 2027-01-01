import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { DOOR_WIRELESS_C1 } from "../src/document/typical-gen/presets/door-wireless-c1.ts";

/** HALO proof snags 5 and 11: a sensor preset under a clear name with its kind, and a wiring file's notes and cable kept. */

let root = "";
const JOB = "Sensors";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-agent-sns-"));
  await ok("job", "new", JOB, "--name", "Sensors");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("plot command layer: ceiling sensors", () => {
  it("lists a sensor preset with the Typical kind it goes in", async () => {
    const list = (await ok("spec", "presets")) as { name: string; kind: string; context: string; use?: string }[];
    const sensor = list.find((p) => p.name === "Sensor M5")!;
    expect(sensor).toMatchObject({ kind: "misc", context: "sensor" });
    expect(sensor.use).toMatch(/Ceiling PoE sensor/);
    expect(list.find((p) => p.name.startsWith("Door"))?.kind).toBe("door");
  });

  it("typical new --wiring keeps the notes with their numbers, the default cable and the label rule", async () => {
    const spec = path.join(root, "m5.json");
    await ok("spec", "preset", "Sensor M5", "--out", spec);
    const raw = JSON.parse(readFileSync(spec, "utf8"));
    writeFileSync(spec, JSON.stringify(raw));
    await ok("typical", "new", JOB, "--kind", "misc", "--wiring", spec);
    const shown = await ok("typical", "show", JOB, "M5");
    expect(shown.notes).toEqual(raw.notes.paragraphs);
    expect(shown.notes[0]).toMatch(/^1\. /);
    expect(shown.defaultCable).toBe("A1");
    expect(shown.cableLabelRule).toBe("VS-yy-zz");
  });

  it("a wiring with no cable at all (a battery wireless lock) takes no cable, not TBD (South Amboy gap 15)", async () => {
    const spec = path.join(root, "c1.json");
    writeFileSync(spec, JSON.stringify(DOOR_WIRELESS_C1));
    await ok("typical", "new", JOB, "--kind", "door", "--wiring", spec);
    expect((await ok("typical", "show", JOB, "C1")).defaultCable).toBe("--");
  });

  it("--note still wins over the wiring's notes", async () => {
    const spec = path.join(root, "m5.json");
    await ok("spec", "preset", "Sensor M5", "--out", spec);
    await ok("typical", "new", JOB, "--kind", "misc", "--wiring", spec, "--note", "Only this.");
    expect((await ok("typical", "show", JOB, "M5")).notes).toEqual(["Only this."]);
  });
});
