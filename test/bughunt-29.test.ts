// Bughunt 29: bughunt 28's left list, then a revision of the Sample School (docs/ui/build-v4/BUGHUNT-29.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { noteText } from "../src/document/note-refs.ts";
import { RISER_NOTE } from "../src/document/general-notes.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { indoorOutsideText } from "../src/document/indoor-outdoor.ts";
import { cloudsFromPastIssues, pastCloudsText } from "../src/document/cloud-delta.ts";
import { deviceHome } from "../src/document/closet-homes.ts";
import { setBodyFace } from "../src/document/typical-gen/geometry.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { rackPrims } from "../src/document/wall-fields/draw-rack.ts";
import { allSheets, drawingNumber, type Sheet } from "../src/document/sheet.ts";

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
const warnings = (doc: PlotDocument): string[] => setWarnings(doc as never).map((w) => setWarningText(w as never));
const sheetOf =(doc: PlotDocument, id: string): Sheet => allSheets(doc).find((one) => one.id === id)!;
/** The riser Sheet whose title names this building. */
const riserOf = (doc: PlotDocument, building: string): string =>
  drawingNumber(allSheets(doc).find((one) => one.kind === "riser" && one.name.endsWith(building))!.id);

/** Two buildings and a site plan: MDF in the Admin Building, IDF in the Warehouse. */
async function campus(job: string): Promise<PlotDocument> {
  await ok("job", "new", job, "--name", job);
  await ok("sheet", "add", job, "--section", "B", "--name", "Admin Building", "--floor", "1");
  await ok("sheet", "add", job, "--section", "B", "--name", "Warehouse", "--floor", "1");
  await ok("sheet", "building", job, "B2", "--building", "Admin Building");
  await ok("sheet", "building", job, "B3", "--building", "Warehouse");
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF", "--room", "114", "--building", "Admin Building");
  await ok("closet", "spot", job, "MDF", "--sheet", "B2", "--at", "10,10");
  await ok("closet", "add", job, "--floor", "1", "--name", "IDF", "--room", "210", "--building", "Warehouse");
  await ok("closet", "spot", job, "IDF", "--sheet", "B3", "--at", "10,10");
  await ok("riser", "main", job, "MDF");
  for (const sheet of ["B2", "B3"]) for (const x of [4, 6]) await ok("device", "add", job, "--block", "WAP", "--sheet", sheet, "--at", `${x},8`);
  await ok("closet", "land-all", job);
  return docOf(job);
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh29-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 29: bughunt 28's left list", () => {
  it("points a campus building's general note 3 at its own building's riser, not the backbone page (Left 1)", async () => {
    const doc = await campus("Campus");
    const admin = riserOf(doc, "Admin Building");
    const warehouse = riserOf(doc, "Warehouse");
    expect(admin).not.toBe("C01");
    expect(noteText(doc, RISER_NOTE, sheetOf(doc, "B2"))).toBe(`See ${admin} for closets, backbones and head-end equipment.`);
    expect(noteText(doc, RISER_NOTE, sheetOf(doc, "B3"))).toBe(`See ${warehouse} for closets, backbones and head-end equipment.`);
    // The site plan has no building: it keeps the campus backbone page.
    expect(noteText(doc, RISER_NOTE, sheetOf(doc, "B1"))).toBe("See C01 for closets, backbones and head-end equipment.");
  });

  it("points each school's note 3 at its own riser on separate sites, which have no campus page (Nov 9 audit, South Amboy)", async () => {
    const job = "Sites";
    await campus(job);
    await ok("riser", "sites", job, "separate");
    const doc = docOf(job);
    const warehouse = riserOf(doc, "Warehouse");
    expect(warehouse).not.toBe(riserOf(doc, "Admin Building"));
    expect(noteText(doc, RISER_NOTE, sheetOf(doc, "B3"))).toBe(`See ${warehouse} for closets, backbones and head-end equipment.`);
  });

  it("warns when Duplicate leaves two doors with one number, with Show me on the copy (Left 3)", async () => {
    const job = "Doors";
    await ok("job", "new", job, "--name", job);
    await ok("closet", "add", job, "--floor", "1", "--name", "IDF", "--room", "105");
    await ok("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "10,10");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "4,8", "--door", "G1");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "6,8", "--door", "101");
    // An in and an out reader on one door share its number: no warning.
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "6.4,8", "--door", "101");
    expect(warnings(docOf(job)).filter((w) => w.includes("own number"))).toEqual([]);
    await ok("sheet", "duplicate", job, "B01", "--floor", "1");
    const doc = docOf(job);
    const same = setWarnings(doc as never).filter((w) => w.kind === "sameDoor");
    expect(same.map((w) => setWarningText(w))).toEqual([
      expect.stringMatching(/^CR-1-\d\d and CR-1-\d\d sit on two doors numbered G1, so the schedules can.t tell them apart\. Give each door its own number\.$/),
      expect.stringMatching(/two doors numbered 101/),
    ]);
    // Show me goes to the copy's reader, on the new Sheet.
    const copy = doc.devices.find((device) => device.id === (same[0] as { deviceId: string }).deviceId)!;
    expect(copy.placement.kind === "placed" && copy.placement.sheetId).not.toBe("B1");
  });

  it("keeps a long switch name in its rack bar, by its tag, not on a leader beside the rack (Left 4)", async () => {
    const job = "Booth";
    await ok("job", "new", job, "--name", job);
    for (const [name, x] of [["MDF", 10], ["Guard Booth", 20]] as const) {
      await ok("closet", "add", job, "--floor", "1", "--name", name, "--room", `1${x}`);
      await ok("closet", "spot", job, name, "--sheet", "B01", "--at", `${x},10`);
      await ok("device", "add", job, "--block", "WAP", "--sheet", "B01", "--at", `${x},8`);
    }
    await ok("closet", "land-all", job);
    const doc = docOf(job);
    // The wall Sheets measure words in Arial, as they print (wall-fields/columns.ts).
    const prev = setBodyFace("arial");
    try {
      const rack = (name: string) => rackPrims(closetGear(doc as never, closetsOf(doc as never).find((c) => c.name.startsWith(name))!, 2), () => 5)!.prims;
      const labels = (name: string) => rack(name).filter((p) => p.t === "text" && String(p.tag).startsWith("itemLabel:sw")).map((p) => (p as { s: string }).s);
      expect(labels("MDF")).toEqual(["SW-MDF, PoE Switch, 24P (by others)"]);
      expect(labels("Guard Booth")).toEqual(["SW-Guard Booth (by others)"]);
      expect(rack("Guard Booth").filter((p) => p.tag === "leader")).toEqual([]);
    } finally {
      setBodyFace(prev);
    }
  });

  it("names a closet called for its building once in the outdoor-cable warning (Left 2)", () => {
    const mdf = { id: "c1", name: "MDF", building: "Admin Building" } as never;
    const booth = { id: "c2", name: "Guard Booth", building: "Guard Booth" } as never;
    expect(indoorOutsideText({ deviceId: "d", tag: "CR-1-05", codes: ["L"], from: mdf, to: booth })).toBe(
      "Indoor cable outdoors: CR-1-05's L is rated for indoors only, and it rides the backbone from MDF in Admin Building to Guard Booth. Use a cable rated for outdoors, or land CR-1-05 on a panel in MDF.",
    );
  });
});

describe("bughunt 29: a revision of the Sample School", () => {
  /** What each page of an issue shows: its generated key, or its id for a page he draws. */
  const shown = (doc: PlotDocument, number: string): string[] => {
    const issue = doc.issues!.find((item) => item.number === number)!;
    return issue.sheetIds.map((id) => { const sheet = sheetOf(doc, id); return sheet?.generated ? `${sheet.generated.recipe}|${sheet.generated.key}` : id; }).sort();
  };

  it("keeps an issue's X and title block row on the pages it went out on when a new page pushes Plot's pages down", async () => {
    const job = "Revised";
    await ok("job", "new", job, "--name", job);
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "10,10");
    await ok("closet", "add", job, "--floor", "1", "--name", "IDF 1", "--room", "110");
    await ok("closet", "spot", job, "IDF 1", "--sheet", "B01", "--at", "20,10");
    for (const x of [4, 6, 18]) await ok("device", "add", job, "--block", "WAP", "--sheet", "B01", "--at", `${x},8`);
    await ok("closet", "land-all", job);
    await ok("front", "revision", job, "--description", "Submittal", "--number", "0");
    const before = docOf(job);
    const went = shown(before, "0");
    expect(went).toContain("schedule|schedule:cable:1");
    // Revision 1: a second floor's IDF puts a third wall layout page ahead of the Cable Schedule.
    await ok("sheet", "add", job, "--section", "B", "--name", "Second Floor", "--floor", "2");
    await ok("closet", "add", job, "--floor", "2", "--name", "IDF 2", "--room", "210");
    await ok("device", "add", job, "--block", "WAP", "--sheet", "B02", "--at", "6,8");
    await ok("closet", "land-all", job);
    const after = docOf(job);
    expect(allSheets(after).length).toBeGreaterThan(allSheets(before).length);
    expect(shown(after, "0")).toEqual(went);
  });

  it("keeps the Devices by the MDF's home run on the MDF when IDF 1's tag goes on the plan", async () => {
    const job = "Tagged";
    await ok("job", "new", job, "--name", job);
    await ok("closet", "add", job, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("closet", "add", job, "--floor", "1", "--name", "IDF 1", "--room", "110");
    // The MDF shows only by the end of a home run "TO MDF" at the east end, as on the Sample School.
    await ok("pathway", "add", job, "--sheet", "B01", "--kind", "homeRun", "--points", "24,4 26,4", "--to", "MDF");
    await ok("device", "add", job, "--block", "WAP", "--sheet", "B01", "--at", "25,8");
    await ok("device", "add", job, "--block", "WAP", "--sheet", "B01", "--at", "5,8");
    await ok("closet", "spot", job, "IDF 1", "--sheet", "B01", "--at", "6,10");
    const doc = docOf(job);
    const home = (tag: string) => deviceHome(doc as never, doc.devices.find((d) => d.name === tag)!)?.closet.name;
    expect(home("WAP-1-02")).toBe("IDF 1");
    expect(home("WAP-1-01")).toBe("MDF");
  });

  it("lists clouds that say a revision already gone out, for the Issue dialog to name while it records the next", async () => {
    const job = "Clouded";
    await ok("job", "new", job, "--name", job);
    await ok("device", "add", job, "--block", "WAP", "--sheet", "B01", "--at", "5,8");
    await ok("front", "revision", job, "--description", "Submittal", "--number", "0");
    // The change for revision 1, clouded before Issue records it: the cloud takes the newest row, 0.
    const cloud = (x: number) => JSON.stringify({ type: "drawCloud", sheetId: "B1", a: { xIn: x, yIn: 5 }, b: { xIn: x + 3, yIn: 7 } });
    await ok("act", job, "--action", cloud(4));
    let doc = docOf(job);
    expect(sheetOf(doc, "B1").shapes.filter((s) => s.geom.kind === "cloud").map((s) => s.revision)).toEqual(["0"]);
    expect(pastCloudsText(cloudsFromPastIssues(doc as never), "1")).toBe("A cloud on B01 says revision 0, which already went out. If it marks a change in revision 1, set its Revision to 1. Else take it off.");
    await ok("act", job, "--action", cloud(10));
    doc = docOf(job);
    expect(pastCloudsText(cloudsFromPastIssues(doc as never), "1")).toBe("Clouds on B01 say revision 0, which already went out. If they mark a change in revision 1, set each Revision to 1. Else take them off.");
    // A job with no issue yet has nothing gone out.
    const fresh = "Fresh";
    await ok("job", "new", fresh, "--name", fresh);
    await ok("act", fresh, "--action", cloud(4));
    expect(cloudsFromPastIssues(docOf(fresh) as never)).toEqual([]);
  });
});
