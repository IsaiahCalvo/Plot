import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { fieldSuggestions, readFieldPackage } from "../src/document/field-changes.ts";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { changedSentence, readWalkFile } from "../src/document/walk-import.ts";
import { walkPageTurns } from "../src/document/walk-page.ts";
import { surveyIdsOf, walkIdsOf } from "../src/document/walk-record.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";
import { landed, walkBytes, type KitNode } from "./walk-kit.ts";

/** A drawing that started in Survey, as Survey sends it: the kit's walk, said by Survey. */
async function surveyBytes(nodes: readonly KitNode[], { turn = 0, note = "" } = {}): Promise<Uint8Array> {
  const files = unzipSync(await walkBytes({ id: "doc-1", name: "Harbor", ...(note ? { note } : {}), pages: [{ id: "doc-1:1", floor: "1", turn }], nodes }));
  const pkg = JSON.parse(strFromU8(files["package.json"]!).replaceAll('"walkthru"', '"survey"'));
  // Survey gives the size as the page shows.
  if (turn % 180) for (const page of pkg.pages) [page.widthPt, page.heightPt] = [page.heightPt, page.widthPt];
  return zipSync({ ...files, "package.json": strToU8(JSON.stringify(pkg)) });
}
const NODES: KitNode[] = [{ id: "a", tag: "C-1", x: 0.2, y: 0.3 }, { id: "b", tag: "C-2", x: 0.7, y: 0.6 }, { id: "c", tag: "C-3", x: 0.5, y: 0.5 }];
const spot = (document: PlotDocument, id: string) => { const at = document.devices.find((one) => one.suiteId === id)!.placement; if (at.kind !== "placed") throw new Error("not placed"); return at; };
const reopened = (document: PlotDocument) => parsePlot(serializePlot(document));

/** KAL-1055: Survey may send its own job again before Plot answers. Plot takes what changed, as it does for a walk. */
describe("a job that started in Survey, sent again", () => {
  it("changes nothing when nothing changed", async () => {
    const bytes = await surveyBytes(NODES);
    const first = await landed(createProject({ name: "Harbor" }), readWalkFile(bytes, "survey"));
    const again = await landed(reopened(first.document), readWalkFile(bytes, "survey"));
    expect(again.plan.changes ?? []).toEqual([]);
    expect(again.document.devices).toHaveLength(3);
    expect(allSheets(again.document)).toHaveLength(allSheets(first.document).length);
  });

  it.each([0, 90, 180, 270])("puts a moved device on the same spot of the plan, page turned %i", async (turn) => {
    const first = await landed(createProject({ name: "Harbor" }), readWalkFile(await surveyBytes(NODES, { turn }), "survey"));
    // C-1 goes where C-2 is, and C-2 where C-1 was.
    const swapped = NODES.map((node) => (node.id === "a" ? { ...node, x: 0.7, y: 0.6 } : node.id === "b" ? { ...node, x: 0.2, y: 0.3 } : node));
    const bytes = await surveyBytes(swapped, { turn });
    const { document } = await landed(reopened(first.document), readWalkFile(bytes, "survey"));
    for (const [now, was] of [["a", "b"], ["b", "a"]] as const) {
      expect(spot(document, now).xIn).toBeCloseTo(spot(first.document, was).xIn, 3);
      expect(spot(document, now).yIn).toBeCloseTo(spot(first.document, was).yIn, 3);
    }
    // File, Import field changes reads the same file the same way.
    const { suggestions } = fieldSuggestions(document, readFieldPackage(bytes), await walkPageTurns(bytes, allSheets(document)));
    expect(suggestions).toEqual([]);
  });

  it("takes a new Tag, leaves one the designer changed, and names a device Survey deleted", async () => {
    const first = await landed(createProject({ name: "Harbor" }), readWalkFile(await surveyBytes(NODES), "survey"));
    const mine: PlotDocument = { ...first.document, devices: first.document.devices.map((one) => (one.suiteId === "b" ? { ...one, name: "DESIGN" } : one)) };
    const sent = await surveyBytes([{ ...NODES[0]!, tag: "FIELD-1" }, { ...NODES[1]!, tag: "FIELD-2" }], { note: "North door is locked." });
    const { document, plan } = await landed(reopened(mine), readWalkFile(sent, "survey"));
    expect(document.devices.map((one) => one.name).sort()).toEqual(["C-3", "DESIGN", "FIELD-1"]);
    expect(plan.changes!.map(({ words, ticked }) => [words, ticked])).toEqual([["Rename C-1 to FIELD-1", true], ["Rename DESIGN to FIELD-2", false]]);
    expect(plan.gone).toEqual(["C-3 on B01"]);
    // Plot's words name Survey. There was no walk.
    const page = renderWalkReviewHtml({ plan, source: "Survey", survey: true });
    for (const words of ["Changed in Survey", "Gone from Survey", "Note from Survey"]) expect(page).toContain(words);
    expect(page).not.toMatch(/\bwalk\b(?!-)/i);
    expect(changedSentence(plan)).toBe(" 1 change from Survey made. Survey's note is kept with this job.");
  });

  it("is found again on this device by Survey's id, and no job file calls it a walk", async () => {
    const { document } = await landed(createProject({ name: "Harbor" }), readWalkFile(await surveyBytes(NODES), "survey"));
    expect(surveyIdsOf(reopened(document))).toEqual({ surveyIds: ["doc-1"] });
    expect(walkIdsOf(document)).toEqual({});
    expect(kvjobPackage(document, [], "2026-12-30T00:00:00Z").job).not.toHaveProperty("walkIds");
  });

  it.each([0, 90, 270])("tells Survey the way up the plan first came, page turned %i", async (turn) => {
    const { document } = await landed(createProject({ name: "Harbor" }), readWalkFile(await surveyBytes(NODES, { turn }), "survey"));
    const page = kvjobPackage(reopened(document), allSheets(document).map((sheet) => ({ title: `${drawingNumber(sheet.id)} ${sheet.name}`, widthPt: 2592, heightPt: 1728 })), "2026-12-30T00:00:00Z").pages.find((one) => one.plan?.walk);
    expect(page!.plan!.walk!.rotate).toBe(turn);
  });
});
