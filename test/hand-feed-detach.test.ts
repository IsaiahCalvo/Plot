import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { enclosureScheduleRows, wallClosetKeysOnSheet } from "../src/document/wall-fields/sheets.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";
import { pageMarks } from "../src/document/recipes/page-marks.ts";
import { canDetach } from "../src/document/recipes/detach.ts";
import { markDiff, pageChanges } from "../src/document/recipes/compare.ts";
import { pageOutOfDate } from "../src/document/recipes/out-of-date.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
import { findPart } from "../src/document/hand-parts.ts";

/** Hand layouts feed G01 and the riser; wall, panel, schedule and detail pages Detach and Compare (BUILD-PLAN slices 13 and 18 leftovers). */

let school: PlotDocument;
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const sheet = (doc: PlotDocument, id: string): Sheet => allSheets(doc).find((one) => one.id === id)!;
const riserWords = (doc: PlotDocument) => riserItemsForSheet(doc, sheet(doc, "C1")).flatMap((item) => (item.kind === "text" ? [item.text] : []));
const rows = (doc: PlotDocument) => enclosureScheduleRows(doc as never);

/** A wall layout in G with plywood, a rack with a UPS and a switch, and an access panel; and a panel layout with its enclosure. */
function withHandLayouts(doc: PlotDocument): { doc: PlotDocument; wall: string; panel: string } {
  const before = new Set(allSheets(doc).map((s) => s.id));
  doc = act(doc, { type: "addHandLayout", section: "G", kind: "wall", title: "Owner Rack" });
  const wall = allSheets(doc).find((s) => s.handLayout && !before.has(s.id))!.id;
  for (const [part, x, y] of [["PLY", 0, 0], ["RACK12", 4, 4], ["AC42", 30, 4]] as const) doc = act(doc, { type: "addHandBox", sheetId: wall, part: { id: findPart(part)!.id }, xIn: x, yIn: y });
  for (const part of ["SMX2000LVUS", "JL675A"]) doc = act(doc, { type: "addHandBox", sheetId: wall, part: { id: findPart(part)!.id }, xIn: 0, yIn: 0, rack: "RACK-1" });
  const mid = new Set(allSheets(doc).map((s) => s.id));
  doc = act(doc, { type: "addHandLayout", section: "H", kind: "panel", title: "Owner Panel" });
  const panel = allSheets(doc).find((s) => s.handLayout && !mid.has(s.id))!.id;
  doc = act(doc, { type: "addHandBox", sheetId: panel, part: { id: "MN-CAB4A" }, xIn: 1, yIn: 1, tag: "ACP-1" });
  return { doc, wall, panel };
}

beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

describe("hand layouts feed the set", () => {
  it("lists a hand enclosure on G01 under its own page, then under the closet it is tied to, and shows the gear in that closet's riser box", () => {
    const plotRows = rows(school);
    const { doc, wall, panel } = withHandLayouts(school);
    const untied = rows(doc);
    // Plot's own rows stay as they were; the hand enclosure lists once, with its panel layout as its drawing.
    expect(untied.slice(0, plotRows.length)).toEqual(plotRows);
    const hand = untied.filter((row) => row.name === "ACP-1");
    expect(hand).toHaveLength(1);
    expect(hand[0]).toMatchObject({ location: `G0${wall.slice(1)}`, drawing: `H0${panel.slice(1)}` });
    expect(hand[0]!.notes).toMatch(/Not tied to a closet/);
    expect(riserWords(doc)).not.toContain("RACK-1");

    const tied = act(act(doc, { type: "setHandCloset", sheetId: wall, closetId: "closet-mdf" }), { type: "setHandCloset", sheetId: panel, closetId: "closet-mdf" });
    const after = rows(tied);
    const at = after.findIndex((row) => row.name === "ACP-1");
    expect(after[at]).toMatchObject({ location: "MDF (120)", floor: "1" });
    // Set in after MDF's own rows, so Location stays one merged cell.
    expect(after[at - 1]!.location).toBe("MDF (120)");
    const words = riserWords(tied);
    expect(words).toContain("RACK-1");
    expect(words.join("|")).toContain("UPS-1");
    expect(words).toContain("ACP-1");
    // Untied again, the riser drops it; old jobs never had it.
    expect(riserWords(act(tied, { type: "setHandCloset", sheetId: wall, closetId: null }))).not.toContain("RACK-1");
    expect(riserWords(school)).toEqual(riserWords(act(school, { type: "addHandLayout", section: "G", kind: "wall" })));
    // The tie survives save and reopen; a closet that is not there is refused.
    expect(sheet(parsePlot(serializePlot(tied)), wall).handLayout?.closet).toBe("closet-mdf");
    expect(() => act(tied, { type: "setHandCloset", sheetId: wall, closetId: "nope" })).toThrow(/no such closet/);
  }, 60_000);
});

describe("Detach on wall, panel, schedule and detail pages", () => {
  // H1 is the Panel Type page: the Board Schedule sits on G1 under the Enclosure Schedule.
  // G7 is the Wi-Fi Schedule's page, and the Camera Schedule rides it (#843: Sample School has no N01).
  for (const id of ["G1", "G2", "H1", "L1", "G4", "G7"]) {
    it(`turns ${id} into grouped Shapes that print the same words`, () => {
      const page = sheet(school, id);
      expect(canDetach(page)).toBe(true);
      const marks = pageMarks(school, page);
      expect(marks.length).toBeGreaterThan(5);
      const detached = act(school, { type: "detachPage", sheetId: id });
      const plain = sheet(detached, id);
      expect(plain.generated).toBeUndefined();
      expect(plain.detachedFrom?.key).toBe(page.generated!.key);
      expect(plain.shapes).toHaveLength(marks.length);
      const words = plain.shapes.flatMap((s) => (s.geom.kind === "text" ? [s.geom.text] : []));
      expect(words).toEqual(marks.flatMap((m) => (m.k === "text" ? [m.text] : [])));
      expect(plain.shapes.every((s) => s.geom.kind !== "text" || s.geom.face)).toBe(true);
      const groups = detached.groups.filter((g) => g.sheetId === id);
      expect(groups.length).toBeGreaterThan(0);
      // It stays put through another step and a reopen.
      const again = parsePlot(serializePlot(detached));
      expect(sheet(again, id).shapes).toHaveLength(marks.length);
      expect(allSheets(again).filter((s) => s.generated?.key === page.generated!.key)).toEqual([]);
      // A schedule that rode the page stays gone too: G7's key is the Wi-Fi one, and the Camera Schedule it carried
      // must not come back on a page of its own (#843: after a reopen N01 printed a second one).
      if (id === "G7") {
        expect(page.alsoSchedules).toContain("camera");
        expect(allSheets(again).filter((s) => s.generated && (s.sheetTable?.kind === "camera" || (s.alsoSchedules ?? []).includes("camera"))).map((s) => s.id)).toEqual([]);
      }
    }, 60_000);
  }

  it("keeps the pages after a detached one showing what they showed", () => {
    expect(wallClosetKeysOnSheet(act(school, { type: "detachPage", sheetId: "G2" }) as never, sheet(school, "G3"))).toEqual(wallClosetKeysOnSheet(school as never, sheet(school, "G3")));
    const o2 = typicalsOnDetailSheet(school, sheet(school, "O2")).map((t) => t.id);
    const detached = act(school, { type: "detachPage", sheetId: "O1" });
    expect(typicalsOnDetailSheet(detached, sheet(detached, "O2")).map((t) => t.id)).toEqual(o2);
  }, 60_000);
});

describe("Compare on G01", () => {
  it("clouds a new hand enclosure, and strikes a gone one", () => {
    const { doc, wall } = withHandLayouts(school);
    const locked = act(school, { type: "lockPages", sheetIds: ["G1"] });
    const grown = withHandLayouts(locked).doc;
    expect(pageOutOfDate(grown, sheet(grown, "G1"))).toBe(true);
    const added = pageChanges(grown, sheet(grown, "G1"));
    expect(added.some((change) => change.kind === "new")).toBe(true);
    expect(markDiff(grown, sheet(grown, "G1")).added.some((mark) => mark.k === "text" && mark.text === "ACP-1")).toBe(true);
    // Locked with the enclosure on, then deleted: its words are gone.
    const box = sheet(doc, wall).handLayout!.boxes.find((b) => b.tag === "ACP-1")!;
    const lockedWith = act(doc, { type: "lockPages", sheetIds: ["G1"] });
    const shrunk = act(lockedWith, { type: "deleteHandBox", sheetId: wall, box: box.id });
    expect(markDiff(shrunk, sheet(shrunk, "G1")).gone.some((mark) => mark.k === "text" && mark.text === `G0${wall.slice(1)}`)).toBe(true);
    expect(pageChanges(shrunk, sheet(shrunk, "G1")).length).toBeGreaterThan(0);
  }, 60_000);
});

describe("plot hand-gear closet", () => {
  it("ties a layout to a closet and unties it", { timeout: 120_000 }, async () => {
    const root = mkdtempSync(path.join(process.cwd(), ".plot-jobs-hand-feed-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: withHandLayouts(school).doc, path: path.join(root, "School", "School.plt") });
      const cli = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as { layout: { closet: string | null } };
      };
      const g = allSheets(withHandLayouts(school).doc).find((s) => s.handLayout?.kind === "wall")!.id.replace(/^G(\d)$/, "G0$1");
      expect((await cli("hand-gear", "closet", "School", g, "--closet", "MDF")).layout.closet).toBe("MDF");
      expect((await cli("hand-gear", "closet", "School", g, "--closet", "none")).layout.closet).toBeNull();
      await expect(cli("hand-gear", "closet", "School", g, "--closet", "Attic")).rejects.toThrow(/closet/i);
      await expect(cli("hand-gear", "closet", "School", g)).rejects.toThrow(/--closet/);
      const detached = (await runCommand(root, ["page", "detach", "School", "G02"])) as { ok: boolean };
      expect(detached.ok).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
