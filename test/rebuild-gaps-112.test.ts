import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { pagingRiser } from "../src/document/systems/paging-riser.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";

/** ClickUp rebuild job 112 (Linwood: Nyquist head end swap on each school's existing 70 V wiring). */
const root = mkdtempSync(path.join(tmpdir(), "g112-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...a: string[]): Promise<any> => {
  const reply = await runCommand(root, a);
  if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
  return reply.result;
};

describe("rebuild gap 112-6", () => {
  it("an amplifier that feeds no new speaker still hangs in its closet; one its Typical puts in the existing rack takes no cabinet", async () => {
    await run("job", "new", "L", "--name", "L");
    await run("closet", "add", "L", "--floor", "1", "--name", "Office");
    await run("closet", "spot", "L", "Office", "--sheet", "B01", "--at", "4,10");
    await run("device", "add", "L", "--block", "AMP", "--sheet", "B01", "--at", "5,11", "--closet", "Office");
    await run("device", "add", "L", "--block", "AMP", "--sheet", "B01", "--at", "6,11", "--closet", "Office");
    const before = await run("gear", "list", "L");
    const amps = (r: any) => r.closets.flatMap((c: any) => c.boxes).filter((b: any) => /^AMP-/.test(b.tag));
    expect(amps(before).length).toBeGreaterThan(0);
    // The amps' Typical says they go in the school's existing rack: each is its own box, no 10U cabinet.
    const job = readdirSync(path.join(root, "L")).find((n) => n.endsWith(".plt"))!;
    const doc = JSON.parse(readFileSync(path.join(root, "L", job), "utf8"));
    const ampTypical = doc.typicals.find((t: any) => doc.devices.some((d: any) => d.name?.startsWith("AMP") && d.typical?.typicalId === t.id)) ?? doc.typicals.find((t: any) => t.family === "V" && /amplifier/i.test(t.subtitle));
    const code = `${ampTypical.family}${ampTypical.number}`;
    await run("typical", "edit", "L", code, "--subtitle", "Nyquist Amplifier in Existing PA Rack");
    const after = amps(await run("gear", "list", "L"));
    expect(after.map((b: any) => b.tag).sort()).toEqual(["AMP-1-01", "AMP-1-02"]);
    expect(after.every((b: any) => /in the existing rack$/.test(b.description))).toBe(true);
  }, 90_000);
});

describe("rebuild gap 112-3", () => {
  it("the Amplifier Schedule names a zone the amp lists with no new speaker, its taps Existing, not Spare", async () => {
    await run("job", "new", "Z", "--name", "Z");
    await run("closet", "add", "Z", "--floor", "1", "--name", "Office");
    await run("device", "add", "Z", "--block", "AMP", "--sheet", "B01", "--at", "5,11", "--closet", "Office", "--zone", "Gym @ 70 V, Outdoor South @ 70 V");
    const table = await run("schedule", "show", "Z", "amplifier");
    const rows = table.groups.flatMap((g: any) => g.rows).map((r: any) => [r.cells.Channel, r.cells.Zone, r.cells["Tap W Total"]]);
    expect(rows).toEqual([["1", "Gym", "Existing"], ["2", "Outdoor South", "Existing"]]);
  }, 60_000);
  it("the paging riser draws a bubble for each existing-wiring zone, on its amp's channel", () => {
    const job = readdirSync(path.join(root, "Z")).find((n) => n.endsWith(".plt"))!;
    const riser = pagingRiser(parsePlot(readFileSync(path.join(root, "Z", job), "utf8")) as never);
    expect(riser.boxes.filter((b) => b.id.startsWith("z-existing-")).map((b) => b.text)).toEqual(["Zone Gym: existing wiring, AMP-1-01 Ch 1", "Zone Outdoor South: existing wiring, AMP-1-01 Ch 2"]);
  });
  it("the Paging Zone Schedule lists each existing-wiring zone an amp names", async () => {
    const table = await run("schedule", "show", "Z", "paging zone");
    const rows = table.groups.flatMap((g: any) => g.rows).map((r: any) => [r.cells.Name, r.cells["Fed By (Amp, Channel)"], r.cells.Speakers]);
    expect(rows).toEqual([["Gym", "AMP-1-01, Ch 1", "Existing"], ["Outdoor South", "AMP-1-01, Ch 2", "Existing"]]);
  }, 60_000);
  it("the network riser draws a branch for each existing-wiring zone from the amp's closet", () => {
    const job = readdirSync(path.join(root, "Z")).find((n) => n.endsWith(".plt"))!;
    const model = buildRiserModel(parsePlot(readFileSync(path.join(root, "Z", job), "utf8")) as never);
    expect(model.groups.filter((g) => g.key.startsWith("existing-zone:")).map((g) => [g.head, g.cableText])).toEqual([
      ["To Zone Gym, AMP-1-01 Ch 1:", "Existing 70 V"], ["To Zone Outdoor South, AMP-1-01 Ch 2:", "Existing 70 V"],
    ]);
  });
});
