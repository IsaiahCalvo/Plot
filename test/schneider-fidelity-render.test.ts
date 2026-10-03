import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { bubbleDiameterIn, bubbleWordsIn } from "../src/document/tag-bubble.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { detailPages, needsFullSheet } from "../src/document/detail-sheets.ts";
import { detailItems, MAX_DETAIL_SCALE } from "../src/document/detail-layout.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { panelPageDrawing, panelPages } from "../src/document/panel-layout/pages.ts";
import { allSheets, titleBlockScaleLabel, type Sheet } from "../src/document/sheet.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { SET_SCHEDULE_INFO } from "../src/document/set-schedules/index.ts";

/** Schneider fidelity audit (docs/ui/build-v4/SCHNEIDER-FIDELITY.md): what the issued pages print. */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const library = builtinTypicalsLibrary();
const lib = (id: string) => library.typicals.find((t) => t.id === id)!;

/** One plan Sheet: two A1 doors on an ACP, and A5's door contact with its two 1 kΩ resistors. */
function doors(): PlotDocument {
  let doc = newProjectDocument({ name: "Doors" });
  for (const id of ["lib-door-a1", "lib-door-a5"]) doc = act(doc, { type: "copyLibraryTypical", typical: lib(id), cableTypes: library.cableTypes, id: `t-${id}` });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  for (const [blockId, x] of [["block-cr", 4], ["block-cr", 6], ["block-acp", 8]] as const) doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn: x, yIn: 4 });
  const [a, b] = doc.devices.filter((d) => d.blockId === "block-cr");
  doc = act(doc, { type: "setDeviceTypical", deviceIds: [a!.id], value: { kind: "ref", typicalId: "t-lib-door-a1" } });
  return act(doc, { type: "setDeviceTypical", deviceIds: [b!.id], value: { kind: "ref", typicalId: "t-lib-door-a5" } });
}

describe("plan bubbles", () => {
  it("keeps the Sheet's bubbles their size when one head end runs three cable codes, and counts them in its bubble", () => {
    const plain = [{ name: "C-1-01", cable: "A1", typical: "N1" }, { name: "SPK-1-01", cable: "U1", typical: "V11" }];
    const head = { name: "PA-1-01", cable: "A1,U1,U3", typical: "V17" };
    const d = bubbleDiameterIn([...plain, head], 9);
    // Before: 1.065 in on the audit's B01, two thirds bigger than its 0.65 in neighbours.
    expect(d).toBeLessThan(bubbleDiameterIn(plain, 9) * 1.15);
    expect(bubbleWordsIn(head, d, 9).cable).toBe("A1+2");
    expect(bubbleWordsIn(plain[0]!, d, 9)).toEqual(plain[0]);
    // A pair of codes, Schneider's "L,A1", still prints whole.
    expect(bubbleWordsIn({ name: "IC-1-01", cable: "A1,L", typical: "A9" }, d, 9).cable).toBe("A1,L");
  });
});

describe("title blocks", () => {
  it("print Drawing Scale None on every Sheet that is not a plan, as SE-011 does", () => {
    const doc = act(doors(), { type: "createSheet", section: "C" });
    const kinds = (sheet: Sheet) => sheet.kind === "riser" || sheet.kind === "detail" || sheet.kind === "schedule";
    const shown = allSheets(doc).filter(kinds);
    expect(shown.length).toBeGreaterThan(0);
    for (const sheet of shown) expect(titleBlockScaleLabel(sheet)).toBe("None");
  });

  it("call the door schedule Access Control Point Schedule, never Access Point (a Wi-Fi word)", () => {
    expect(SET_SCHEDULE_INFO.access.title).toBe("Access Control Point Schedule");
  });
});

describe("panel layouts", () => {
  it("break each conductor for its cable and color words, never through them", () => {
    const job = panelJob(doors() as never);
    const page = panelPages(job, () => "L01", 21).find((p) => p.kind === "type")!;
    const prims = panelPageDrawing(job, page, 32, 21, () => "L01").prims;
    const words = prims.filter((p): p is Extract<typeof p, { t: "text" }> => p.t === "text" && /^L\d (White|Green|Red|Black)$/.test(p.s));
    expect(words.length).toBeGreaterThan(6);
    const lines = prims.filter((p): p is Extract<typeof p, { t: "line" }> => p.t === "line" && Math.abs(p.y1 - p.y2) < 1e-9);
    for (const word of words) {
      const row = lines.filter((l) => Math.abs(l.y1 - (word.y - 0.035)) < 1e-6);
      expect(row.length).toBe(2);
      expect(row.some((l) => Math.min(l.x1, l.x2) < word.x && Math.max(l.x1, l.x2) > word.x)).toBe(false);
    }
  });
});

describe("detail sheets", () => {
  it("never blow a small detail up past the size door details print at, nor give it a Sheet of its own", () => {
    for (const id of ["lib-clock-z2", "lib-clock-z3", "lib-clock-z4"]) {
      expect(needsFullSheet(lib(id), 2)).toBe(false);
      const item = detailItems({ typicals: [lib(id)], cableTypes: [], columns: 2, w: 32.6, h: 23.4 }).find((i) => i.kind === "generated")!;
      expect(item.kind === "generated" && item.scale).toBeLessThanOrEqual(MAX_DETAIL_SCALE);
    }
    expect(detailPages([lib("lib-clock-z1"), lib("lib-clock-z2"), lib("lib-clock-z3"), lib("lib-clock-z4")], 2)).toHaveLength(2);
    // V17's head-end cabinet still takes the whole Sheet (bughunt 2, finding 15).
    expect(needsFullSheet(lib("lib-av-v17"), 2)).toBe(true);
  });
});

describe("the issued PDF", () => {
  it("names the ohm sign's glyph as Liberation Sans does, so 1 kΩ never prints as a box", async () => {
    const doc = doors();
    const l01 = allSheets(doc).findIndex((s) => s.id.startsWith("L"));
    const bytes = await renderIssuePdf(doc, { kind: "range", from: l01 + 1, to: l01 + 1 });
    const text = Buffer.from(bytes).toString("latin1");
    expect(text).toMatch(/\/Differences \[ 129 \/Omegagreek \]/);
    expect(text).not.toMatch(/\/BaseFont \/LiberationSans[^>]*\/Differences \[ 129 \/Omega \]/);
  });
});
