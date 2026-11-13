import { describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import {
  isPatchingSheet,
  parsePatchingTsv,
  parsePatchingXlsx,
  patchingLinesOf,
  patchingPagesOf,
  patchingRowsOf,
  serializePatchingTsv,
  serializePatchingXlsx,
} from "../src/document/patching.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { allSheets } from "../src/document/sheet.ts";
import { gridViewOf } from "../src/sheet/schedule-grid-map.ts";
import { renderPatchingTableSvg } from "../src/sheet/patching-table.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

/** Two floors of cameras; IDF 2 is listed first, but the MDF is the main closet. */
function twoClosets(perFloor = 2): PlotDocument {
  let doc = schoolJob(2, { cameras: perFloor, doors: 0 });
  doc = withClosets(doc, [
    { id: "idf2", name: "IDF 2", floor: 2 },
    { id: "mdf", name: "MDF", floor: 1, room: "1-03" },
  ]);
  return act(doc, { type: "setMainCloset", closetId: "mdf" });
}

const shape = (doc: PlotDocument) => patchingLinesOf(doc).map((line) => (line.kind === "band" ? `# ${line.heading}` : line.row.tag));
const patchingSheets = (doc: PlotDocument) => allSheets(doc).filter(isPatchingSheet);

describe("the Patching Schedule on a job with two closets", () => {
  it("groups rows under each home closet, the main closet first", () => {
    expect(shape(twoClosets())).toEqual(["# MDF (1-03), switch by others", "C-1-01", "C-1-02", "# IDF 2, switch by others", "C-2-01", "C-2-02"]);
    expect(patchingRowsOf(twoClosets()).map((row) => row.closet)).toEqual(["MDF (1-03)", "MDF (1-03)", "IDF 2", "IDF 2"]);
  });

  it("moves a Device sent to another closet by hand", () => {
    let doc = twoClosets();
    const cam = doc.devices.find((device) => device.name === "C-2-01")!;
    doc = act(doc, { type: "setHomeCloset", deviceIds: [cam.id], closetId: "mdf" });
    expect(shape(doc)).toEqual(["# MDF (1-03), switch by others", "C-1-01", "C-1-02", "C-2-01", "# IDF 2, switch by others", "C-2-02"]);
  });

  it("is unchanged with one closet or none", () => {
    const bare = schoolJob(2, { cameras: 2, doors: 0 });
    const one = withClosets(bare, [{ id: "mdf", name: "MDF", floor: 1 }]);
    expect(shape(one)).toEqual(["C-1-01", "C-1-02", "C-2-01", "C-2-02"]);
    expect(patchingRowsOf(one)).toEqual(patchingRowsOf(bare));
    expect(serializePatchingTsv(one)).toBe(serializePatchingTsv(bare));
    expect(gridViewOf(one, "patching").columns[0]?.key).toBe("tag");
  });

  it("writes each heading on its own row in Excel, and reads the file back without them", async () => {
    const doc = twoClosets();
    const lines = serializePatchingTsv(doc).trimEnd().split(/\r?\n/).map((line) => line.split("\t")[0]);
    expect(lines).toEqual(["Tag", "MDF (1-03), switch by others", "C-1-01", "C-1-02", "IDF 2, switch by others", "C-2-01", "C-2-02"]);
    expect(parsePatchingTsv(serializePatchingTsv(doc)).map((row) => row.tag)).toEqual(["C-1-01", "C-1-02", "C-2-01", "C-2-02"]);
    const read = await parsePatchingXlsx(serializePatchingXlsx(doc));
    expect(read.map((row) => row.tag)).toEqual(["C-1-01", "C-1-02", "C-2-01", "C-2-02"]);
  });

  it("leads the desk grid with a Closet column in the same order", () => {
    const view = gridViewOf(twoClosets(), "patching");
    expect(view.columns[0]).toMatchObject({ key: "closet", title: "Closet", readOnly: false });
    expect(view.cells.map((row) => `${row[0]} ${row[1]}`)).toEqual(["MDF (1-03) C-1-01", "MDF (1-03) C-1-02", "IDF 2 C-2-01", "IDF 2 C-2-02"]);
  });

  it("bands each closet on the Patching Sheet and in the printed set", async () => {
    const doc = act(twoClosets(), { type: "buildPatchingSchedule" });
    const sheet = patchingSheets(doc)[0]!;
    const svg = renderPatchingTableSvg({ document: doc, sheet });
    const bands = [...svg.matchAll(/class="patching-band"[^>]*>([^<]*)</g)].map((match) => match[1]);
    expect(bands).toEqual(["MDF (1-03), switch by others", "IDF 2, switch by others"]);
    expect(svg.indexOf("MDF (1-03)")).toBeLessThan(svg.indexOf("C-1-01"));
    expect(svg.indexOf("C-1-02")).toBeLessThan(svg.indexOf(">IDF 2, switch by others<"));
    const raw = Buffer.from(await renderIssuePdf(doc)).toString("latin1");
    expect(raw).toContain("(MDF \\(1-03\\), switch by others) Tj");
    expect(raw).toContain("(IDF 2, switch by others) Tj");
  });

  it("repeats a closet's heading on the next Sheet and counts headings as lines", () => {
    // 21 cameras on floor 1 and 21 on floor 2: 42 rows and 2 headings.
    let doc = twoClosets(21);
    doc = act(doc, { type: "buildPatchingSchedule" });
    const pages = patchingPagesOf(doc);
    expect(patchingSheets(doc)).toHaveLength(pages.length);
    expect(pages.flat().filter((line) => line.kind === "row")).toHaveLength(42);
    for (const page of pages.slice(1)) expect(page[0]?.kind).toBe("band");
    for (const page of pages) expect(page.at(-1)?.kind).toBe("row");
  });

  it("adds a Patching Sheet when a new closet's heading needs the room", () => {
    // 30 rows and a heading fit one Sheet; 30 rows and two headings need two.
    let doc = schoolJob(2, { cameras: 15, doors: 0 });
    doc = withClosets(doc, [{ id: "mdf", name: "MDF", floor: 1 }]);
    doc = act(doc, { type: "buildPatchingSchedule" });
    expect(patchingSheets(doc)).toHaveLength(1);
    doc = withClosets(doc, [{ id: "idf2", name: "IDF 2", floor: 2 }]);
    expect(patchingSheets(doc)).toHaveLength(2);
    expect(patchingPagesOf(doc).flat().filter((line) => line.kind === "row")).toHaveLength(30);
  });
});
