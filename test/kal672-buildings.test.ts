import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { modelFindings } from "../src/document/links/document.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { jobZoneCount } from "../src/document/systems/paging-zones.ts";
import { systemChecks } from "../src/document/systems/index.ts";
import { ampEquipment } from "../src/document/gear-model/paging-feeds.ts";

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

describe("KAL-672: a Device homes only inside its Building", () => {
  it("sends a speaker's line to its own school's amplifier, though both schools have an AMP-1-01", async () => {
    const { ok, doc } = await twoSchools();
    for (const sheet of ["B01", "B02"]) await ok("sheet", "own-site", "D", sheet);
    await ok("closet", "add", "D", "--floor", "1", "--building", "Burke", "--name", "MDF");
    await ok("closet", "add", "D", "--floor", "1", "--building", "Bell Oaks", "--name", "MDF");
    for (const sheet of ["B01", "B02"]) {
      await ok("device", "add", "D", "--block", "AMP", "--sheet", sheet, "--at", "3,3", "--zone", "1 Halls");
      await ok("device", "add", "D", "--block", "SPK", "--sheet", sheet, "--at", "8,3", "--zone", "1 Halls");
    }
    const job = doc();
    const speaker = job.devices.find((d) => d.name === "SPK-1-01" && d.placement.kind === "placed" && d.placement.sheetId === "B2")!;
    const rows = setScheduleOf(job, "cable").groups.flatMap((g) => g.rows).filter((row) => row.deviceIds[0] === speaker.id);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.cells.join(" | ")).toContain("MDF, Bell Oaks");
  }, 120_000);

  it("leaves a Device in a Building with no closet unhomed, and says so", async () => {
    const { ok, doc } = await twoSchools();
    await ok("closet", "add", "D", "--floor", "1", "--building", "Burke", "--name", "MDF");
    await ok("device", "add", "D", "--block", "C", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "D", "--block", "C", "--sheet", "B02", "--at", "5,5");
    const list = (await ok("device", "list", "D")) as any[];
    expect(list.find((d) => d.sheet === "B01").closet).toBe("MDF, Burke");
    expect(list.find((d) => d.sheet === "B02").closet ?? null).toBeNull();
    const texts = modelFindings(doc()).map((f) => f.text);
    expect(texts).toContain("Missing: Bell Oaks has no closet, so C-1-01 runs to none. Plot does not send it to another building's closet. Add a closet in Bell Oaks, or pick one for it with plot device set --closet.");
  }, 120_000);
});

describe("KAL-672: separate schools get no backbone between them", () => {
  const riser = async (ok: (...argv: string[]) => Promise<any>) => {
    const shown = await ok("riser", "show", "D");
    return { sites: shown.sites, titles: shown.sheets.map((s: any) => s.title), backbones: shown.backbones.map((b: any) => `${b.from} > ${b.to} ${b.cables}`) };
  };
  const closets = async (ok: (...argv: string[]) => Promise<any>) => {
    await ok("closet", "add", "D", "--floor", "1", "--building", "Burke", "--name", "MDF");
    await ok("closet", "add", "D", "--floor", "1", "--building", "Burke");
    await ok("closet", "add", "D", "--floor", "1", "--building", "Bell Oaks", "--name", "MDF");
    await ok("closet", "add", "D", "--floor", "1", "--building", "Bell Oaks");
  };

  it("reads two own-site plans at two addresses as separate sites", async () => {
    const { ok } = await twoSchools();
    for (const [sheet, address] of [["B01", "112 S Black Horse Pike"], ["B02", "256 Anderson Ave"]] as const) {
      await ok("sheet", "own-site", "D", sheet);
      await ok("sheet", "title", "D", sheet, "--field", "address", "--value", address);
    }
    await closets(ok);
    const now = await riser(ok);
    expect(now.sites).toBe("separate");
    expect(now.titles).not.toContain("Campus Backbone Riser");
    expect(now.backbones).toEqual(["IDF 1, Burke > MDF, Burke A1", "IDF 1, Bell Oaks > MDF, Bell Oaks A1"]);
  }, 120_000);

  it("keeps buildings on the set's one site a campus, and moves backbones home when the sites split", async () => {
    const { ok } = await twoSchools();
    await closets(ok);
    const campus = await riser(ok);
    expect(campus.sites).toBe("campus");
    expect(campus.backbones).toContain("MDF, Bell Oaks > MDF, Burke N1");
    expect(campus.backbones).toContain("IDF 1, Bell Oaks > MDF, Burke N1");
    // Splitting the sites drops the school-to-school backbone and sends Bell Oaks' IDF to its own MDF, not nowhere.
    await ok("riser", "sites", "D", "separate");
    const split = await riser(ok);
    expect(split.titles).not.toContain("Campus Backbone Riser");
    expect(split.backbones).toEqual(["IDF 1, Burke > MDF, Burke A1", "IDF 1, Bell Oaks > MDF, Bell Oaks A1"]);
    // He can say campus again.
    await ok("riser", "sites", "D", "campus");
    expect((await riser(ok)).sites).toBe("campus");
  }, 120_000);
});

describe("KAL-672: schedules, loads and counts keep each Building apart", () => {
  it("prints a Building column with each Building's rows together, only when there are two", async () => {
    const { ok, doc } = await twoSchools();
    await ok("device", "add", "D", "--block", "C", "--sheet", "B01", "--at", "5,5");
    expect(setScheduleOf(doc(), "camera").columns.map((c) => c.header)).not.toContain("Building");
    await ok("device", "add", "D", "--block", "C", "--sheet", "B02", "--at", "5,5");
    await ok("device", "add", "D", "--block", "C", "--sheet", "B01", "--at", "6,5");
    const table = setScheduleOf(doc(), "camera");
    const at = table.columns.findIndex((c) => c.header === "Building");
    expect(at).toBeGreaterThanOrEqual(0);
    expect(table.groups.flatMap((g) => g.rows).map((row) => row.cells[at])).toEqual(["Burke", "Burke", "Bell Oaks"]);
    const cable = setScheduleOf(doc(), "cable");
    expect(cable.columns.map((c) => c.header)).toContain("Building");
  }, 120_000);

  it("counts each school's zones once and loads each closet's UPS with its own amplifiers", async () => {
    const { ok, doc } = await twoSchools();
    for (const sheet of ["B01", "B02"]) await ok("sheet", "own-site", "D", sheet);
    await ok("closet", "add", "D", "--floor", "1", "--building", "Burke", "--name", "MDF");
    await ok("closet", "add", "D", "--floor", "1", "--building", "Bell Oaks", "--name", "MDF");
    for (const sheet of ["B01", "B02"]) {
      await ok("device", "add", "D", "--block", "AMP", "--sheet", sheet, "--at", "3,3", "--zone", "1 Halls");
      await ok("device", "add", "D", "--block", "SPK", "--sheet", sheet, "--at", "8,3", "--zone", "1 Halls");
      await ok("device", "add", "D", "--block", "AMP", "--sheet", sheet, "--at", "3,4", "--zone", "2 Rooms");
      await ok("device", "add", "D", "--block", "SPK", "--sheet", sheet, "--at", "8,4", "--zone", "2 Rooms");
    }
    const job = doc();
    // Halls and Rooms in each school: four zones, not six.
    expect(jobZoneCount(job)).toBe(4);
    const amps = job.devices.filter((d) => d.name.startsWith("AMP"));
    const perAmp = ampEquipment(amps[0]!, job as never).amps ?? 0;
    // Each school's two amplifiers stay under its UPS; all four together would not.
    expect(perAmp * 2).toBeLessThanOrEqual(10);
    expect(perAmp * 4).toBeGreaterThan(10);
    expect(systemChecks(job).filter((f) => f.key.includes("ups"))).toEqual([]);
  }, 120_000);
});
