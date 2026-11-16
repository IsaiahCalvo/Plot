import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { modelFindings } from "../src/document/links/document.ts";

/**
 * KAL-672: Buildings in one job stay apart (blind tests 02 Bellmawr, 04 Amity, 05 NWR7). Tags are unique only
 * inside a Building, homing and backbones stay inside a Building unless the job is one campus, and schedules say
 * which Building each row is in.
 */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

async function twoSchools(): Promise<{ ok: (...argv: string[]) => Promise<any>; run: (...argv: string[]) => Promise<any>; doc: () => PlotDocument }> {
  root = mkdtempSync(path.join(tmpdir(), "plot-672-"));
  const run = async (...argv: string[]) => (await runCommand(root, argv)) as any;
  const ok = async (...argv: string[]) => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true); return r.result; };
  await ok("job", "new", "D", "--name", "D");
  await ok("sheet", "add", "D", "--section", "B", "--floor", "1");
  await ok("sheet", "building", "D", "B01", "--building", "Burke");
  await ok("sheet", "building", "D", "B02", "--building", "Bell Oaks");
  const doc = () => parsePlot(readFileSync(path.join(root, "D", "D.plt"), "utf8"));
  return { ok, run, doc };
}

describe("KAL-672: a tag is unique only inside its Building", () => {
  it("raises no tag warning for the same tag in two Buildings, and still does inside one", async () => {
    const { ok, doc } = await twoSchools();
    await ok("device", "add", "D", "--block", "C", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "D", "--block", "C", "--sheet", "B02", "--at", "5,5");
    const tagWarnings = () => modelFindings(doc()).filter((f) => /Blocks .*are tagged/.test(f.text)).map((f) => f.text);
    expect(doc().devices.map((d) => d.name)).toEqual(["C-1-01", "C-1-01"]);
    expect(tagWarnings()).toEqual([]);
    // Two in one Building still warn, and the warning names the Building.
    await ok("device", "add", "D", "--block", "C", "--sheet", "B02", "--at", "6,5", "--tag", "C-1-09");
    const raw = JSON.parse(readFileSync(path.join(root, "D", "D.plt"), "utf8"));
    raw.devices[2].name = "C-1-01";
    const twice = modelFindings(parsePlot(JSON.stringify(raw))).filter((f) => /are tagged/.test(f.text)).map((f) => f.text);
    expect(twice).toEqual(["Tag: 2 Blocks in Bell Oaks are tagged C-1-01."]);
  }, 120_000);

  it("takes a typed tag another Building already uses, and refuses one its own Building uses", async () => {
    const { ok, run, doc } = await twoSchools();
    await ok("device", "add", "D", "--block", "C", "--sheet", "B01", "--at", "5,5", "--tag", "EXT-1");
    // EDC's Bellmawr set restarts EXT-1 in each school.
    await ok("device", "add", "D", "--block", "C", "--sheet", "B02", "--at", "5,5", "--tag", "EXT-1");
    expect(doc().devices.map((d) => d.name)).toEqual(["EXT-1", "EXT-1"]);
    await ok("device", "add", "D", "--block", "C", "--sheet", "B02", "--at", "6,5");
    const refused = await run("device", "set", "D", "C-1-02", "--tag", "ext-1");
    expect(refused.ok).toBe(false);
    expect(refused.error).toMatch(/EXT-1 is already a tag in Bell Oaks\. Pick another tag\./);
  }, 120_000);
});
