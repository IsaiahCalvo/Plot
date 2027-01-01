import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { cableTag, runsOf } from "../src/document/links/index.ts";
import { modelFindings } from "../src/document/links/document.ts";
import { cableFollowsTag } from "../src/document/links/own-tag-cable.ts";
import { drawingNumber } from "../src/document/sheet.ts";

/**
 * KAL-692: a cable tag is unique inside its Building and follows a tag he typed (blind tests 02 Bellmawr and
 * 04 Amity), and a Series can run one number across the whole job (blind test 05 NWR7, SPK-001 to SPK-024).
 */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

async function twoSchools(): Promise<{ ok: (...argv: string[]) => Promise<any>; run: (...argv: string[]) => Promise<any>; doc: () => PlotDocument }> {
  root = mkdtempSync(path.join(tmpdir(), "plot-692-"));
  const run = async (...argv: string[]) => (await runCommand(root, argv)) as any;
  const ok = async (...argv: string[]) => {
    const r = await run(...argv);
    expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true);
    return r.result;
  };
  await ok("job", "new", "D", "--name", "D");
  await ok("sheet", "add", "D", "--section", "B", "--floor", "1");
  await ok("sheet", "building", "D", "B01", "--building", "Burke");
  await ok("sheet", "building", "D", "B02", "--building", "Bell Oaks");
  const doc = () => parsePlot(readFileSync(path.join(root, "D", "D.plt"), "utf8"));
  return { ok, run, doc };
}

/** Device tag and its plan's drawing number ("INT-1@B02") to its cable tags. */
function cableTags(document: PlotDocument): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const sheets = document.sections.flatMap((section) => section.sheets);
  for (const run of runsOf(document)) {
    if (run.a.kind !== "device") continue;
    const device = document.devices.find((item) => item.id === (run.a as { deviceId: string }).deviceId)!;
    const sheetId = device.placement.kind === "placed" ? device.placement.sheetId : "";
    (out[`${device.name}@${drawingNumber(sheets.find((sheet) => sheet.id === sheetId)?.id ?? "")}`] ??= []).push(cableTag(document, run));
  }
  return out;
}

const shareTag = (document: PlotDocument): string[] => modelFindings(document).map((item) => item.text).filter((text) => /share tag/.test(text));

describe("which tags name their own cable", () => {
  it("is a tag he typed, not Plot's own form, an area tag under the rule's head, a door's or a zone line's", () => {
    expect(cableFollowsTag("INT-1", "C", "yy-zz")).toBe(true);
    expect(cableFollowsTag("EXT-FE-1", "C", "yy-zz")).toBe(true);
    expect(cableFollowsTag("4K-INT-7", "C", "yy-zz")).toBe(true);
    expect(cableFollowsTag("SPK-001", "SPK", "yy-zz")).toBe(true);
    expect(cableFollowsTag("C-1-01", "C", "yy-zz")).toBe(false);
    expect(cableFollowsTag("C-P1-07", "C", "yy-zz")).toBe(false);
    expect(cableFollowsTag("C-CH-07", "C", "xx-yy")).toBe(false);
    expect(cableFollowsTag("CR-5-EL", "CR", "D-xx-yy")).toBe(false);
    expect(cableFollowsTag("AMP-MAIN", "ZN", "yy-zz")).toBe(false);
  });
});

describe("KAL-692: cable tags in a job of two Buildings", () => {
  it("gives each school's C-1-01 the cable C-01-01 with no shared-tag warning, and still warns inside one", async () => {
    const { ok, doc } = await twoSchools();
    await ok("device", "add", "D", "--block", "CD43", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "D", "--block", "CD43", "--sheet", "B02", "--at", "5,5");
    const tags = cableTags(doc());
    expect(tags["C-1-01@B01"]).toEqual(["C-01-01"]);
    expect(tags["C-1-01@B02"]).toEqual(["C-01-01"]);
    expect(shareTag(doc())).toEqual([]);
    // A cable typed with that tag in Bell Oaks clashes there.
    await ok("device", "add", "D", "--block", "CD43", "--sheet", "B02", "--at", "8,5");
    const raw = JSON.parse(readFileSync(path.join(root, "D", "D.plt"), "utf8"));
    const second = raw.devices.find((device: { name: string }) => device.name === "C-1-02").id;
    for (const run of raw.cableRuns ?? raw.links?.cableRuns ?? []) if (run.a?.deviceId === second) run.label = "C-01-01";
    expect(shareTag(parsePlot(JSON.stringify(raw)))).toEqual(["Tag: Two cables share tag C-01-01. Give each its own label."]);
  }, 120_000);

  it("names a typed camera's cable for its tag, INT-1 in each school, where it printed C-01-21", async () => {
    const { ok, doc } = await twoSchools();
    for (const sheet of ["B01", "B02"]) {
      await ok("device", "add", "D", "--block", "CD43", "--sheet", sheet, "--at", "5,5", "--tag", "EXT-1");
      await ok("device", "add", "D", "--block", "CD43", "--sheet", sheet, "--at", "7,5", "--tag", "INT-1");
    }
    await ok("device", "add", "D", "--block", "CD43", "--sheet", "B01", "--at", "9,5");
    const tags = cableTags(doc());
    expect(tags["INT-1@B01"]).toEqual(["INT-1"]);
    expect(tags["INT-1@B02"]).toEqual(["INT-1"]);
    expect(tags["EXT-1@B02"]).toEqual(["EXT-1"]);
    // Plot's own tag beside them keeps its rule and its own number.
    const own = Object.keys(tags).find((key) => /^C-1-\d+@B01$/.test(key))!;
    expect(tags[own]).toEqual([`C-01-${own.slice(4, 6)}`]);
    expect(shareTag(doc())).toEqual([]);
  }, 120_000);
});

describe("KAL-692: one series across the job (NWR7, SPK-001 to SPK-024)", () => {
  it("numbers every speaker in sales' order over both Buildings and floors, and new ones carry on", async () => {
    const { ok, run, doc } = await twoSchools();
    await ok("sheet", "add", "D", "--section", "B", "--floor", "2");
    await ok("sheet", "building", "D", "B03", "--building", "Burke");
    // Sales' numbers, as the Old Tag: 3 in Bell Oaks, 1 and 4 on Burke's floor 2, 2 on Burke's floor 1.
    const drops: [string, string, string][] = [["B02", "5,5", "3"], ["B03", "5,5", "4"], ["B01", "5,5", "2"], ["B03", "8,5", "1"]];
    for (const [sheet, at, old] of drops) await ok("device", "add", "D", "--block", "SPK", "--sheet", sheet, "--at", at, "--oldTag", old);
    expect(doc().devices.map((device) => device.name).sort()).toEqual(["SPK-1-01", "SPK-1-01", "SPK-2-01", "SPK-2-02"]);
    await ok("device", "renumber", "D", "--block", "SPK", "--across", "job");
    const byOld = () => Object.fromEntries(doc().devices.map((device) => [device.fields?.oldTag ?? "", device.name]));
    expect(byOld()).toEqual({ "1": "SPK-001", "2": "SPK-002", "3": "SPK-003", "4": "SPK-004" });
    // A speaker dropped later takes the next number in the job's run, on any floor.
    await ok("device", "add", "D", "--block", "SPK", "--sheet", "B02", "--at", "9,5");
    expect(doc().devices.at(-1)!.name).toBe("SPK-005");
    // Its cable tag follows the tag: no floor, nothing shared.
    expect(shareTag(doc())).toEqual([]);
    // Delete closes the gap through the whole run.
    await ok("device", "delete", "D", "SPK-002");
    expect(Object.values(byOld()).sort()).toEqual(["SPK-001", "SPK-002", "SPK-003", "SPK-004"]);
    // --across floor sets it back to a run per floor of each Building, still in sales' order.
    await ok("device", "renumber", "D", "--block", "SPK", "--across", "floor");
    expect(byOld()).toEqual({ "1": "SPK-2-01", "3": "SPK-1-01", "4": "SPK-2-02", "": "SPK-1-02" });
    const bad = await run("device", "renumber", "D", "--block", "SPK", "--across", "wing");
    expect(bad.error).toBe("--across takes job or floor.");
  }, 120_000);

  it("numbers named Devices in the order named", async () => {
    const { ok, doc } = await twoSchools();
    for (const at of ["5,5", "7,5", "9,5"]) await ok("device", "add", "D", "--block", "SPK", "--sheet", "B01", "--at", at);
    await ok("device", "renumber", "D", "SPK-1-03", "SPK-1-01", "SPK-1-02", "--across", "job");
    expect(doc().devices.map((device) => device.name)).toEqual(["SPK-002", "SPK-003", "SPK-001"]);
  }, 120_000);
});

describe("KAL-692: door cables and issued sets", () => {
  it("gives each school's door D-1-01 the cable CR-D-01-01, not a moved number", async () => {
    const { ok, doc } = await twoSchools();
    for (const sheet of ["B01", "B02"]) await ok("device", "add", "D", "--block", "D", "--sheet", sheet, "--at", "5,5", "--typical", "A1");
    const tags = cableTags(doc());
    expect(tags["D-1-01@B01"]).toContain("CR-D-01-01");
    expect(tags["D-1-01@B02"]).toContain("CR-D-01-01");
    expect(shareTag(doc())).toEqual([]);
  }, 120_000);

  it("keeps the rule's tag on a typed camera whose set went out with it", async () => {
    const { ok, doc } = await twoSchools();
    await ok("device", "add", "D", "--block", "CD43", "--sheet", "B01", "--at", "5,5", "--tag", "INT-1");
    expect(cableTags(doc())["INT-1@B01"]).toEqual(["INT-1"]);
    const raw = JSON.parse(readFileSync(path.join(root, "D", "D.plt"), "utf8"));
    const id = raw.devices[0].id;
    raw.issues = [{ id: "issue-0", number: "0", date: "10/01/26", description: "Submittal", basis: "", by: "EDC", sheetIds: [], cableTags: { [id]: ["C-01-01"] } }];
    expect(cableTags(parsePlot(JSON.stringify(raw)))["INT-1@B01"]).toEqual(["C-01-01"]);
  }, 120_000);
});
