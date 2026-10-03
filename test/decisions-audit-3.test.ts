import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { bubbleDiameterIn, bubbleWordsIn, compactCableText } from "../src/document/tag-bubble.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { specGaps } from "../src/document/spec-facts.ts";
import { libraryCopySteps } from "../src/agent/library.ts";
import { withClosets } from "./riser-helpers.ts";

/** Decisions audit 3 (docs/ui/build-v4/DECISIONS-AUDIT-3.md): one test per fix. */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const set = (doc: PlotDocument, tag: string, field: string, value: string): PlotDocument =>
  act(doc, { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: field as never, value } as PlotAction);

/** One MDF with an AMP feeding three speakers in zone 1, and a LENS IP head end with two strobes. */
function school(): PlotDocument {
  let doc = newProjectDocument({ name: "Audit Three" });
  doc = withClosets(doc, [{ id: "mdf", name: "MDF", floor: 1 }]);
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan")!.id;
  const drop = (blockId: string, xIn: number, yIn: number) => (doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn, yIn }));
  drop("block-lens-ip", 20, 2);
  drop("block-amp", 20, 4);
  for (let n = 0; n < 2; n += 1) drop("block-st-i", 2 + n, 10);
  for (let n = 0; n < 3; n += 1) drop("block-spk", 2 + n, 14);
  doc = set(doc, "AMP-1-01", "zone", "1");
  for (const d of doc.devices.filter((x) => x.name.startsWith("SPK"))) doc = set(doc, d.name, "zone", "1 Halls");
  return doc;
}

describe("plan bubbles count a long cable list one way (fix 1)", () => {
  const types = builtinTypicalsLibrary().cableTypes;
  const plain = [{ name: "C-1-01", cable: "A1", typical: "N1" }, { name: "SPK-1-01", cable: "U1", typical: "V11" }];

  it("prints four codes as the first and a count, like a three-code list that does not fit", () => {
    expect(compactCableText("N1,A1,A4,U1", types)).toBe("N1+3");
    expect(compactCableText("A1,U1,U3", types)).toBe("A1,U1,U3");
  });

  it("never grows the Sheet's bubbles for a four-code list, and the counted words fit", () => {
    const long = { name: "C-1-02", cable: compactCableText("N1,A1,A4,U1", types), typical: "M9" };
    const d = bubbleDiameterIn([...plain, long], 9);
    // Before: "N1,A1+2" read as two codes, so it set every bubble on the Sheet.
    const before = bubbleDiameterIn([...plain, { ...long, cable: "N1,A1+2" }], 9);
    const three = bubbleDiameterIn([...plain, { ...long, cable: "N1,A1,A4" }], 9);
    expect(d).toBe(three);
    expect(before).toBeGreaterThan(d);
    expect(bubbleWordsIn(long, d, 9).cable).toBe("N1+3");
  });
});

describe("the wall layout draws the AMP its Typical names (fix 2)", () => {
  const amp = (doc: PlotDocument) => wallFieldPlan(doc).gear[0]!.wall.filter((i) => i.kind === "pagingHead");

  it("hangs V18's NQ-A4060-G2 in its 10U cabinet, with no UTI1, not a TPU60B", () => {
    const items = amp(school());
    expect(items.map((i) => i.tag)).toEqual(["AMP-1-01"]);
    expect(items[0]!.partNumber).toBe("NQ-A4060-G2");
    expect(items[0]!.description).toContain("10U Wall Cabinet");
    expect(items[0]!.lands).toHaveLength(3);
  });

  it("keeps the TPU60B and its UTI1 when the AMP's Model says TPU60B", () => {
    const items = amp(set(school(), "AMP-1-01", "model", "TPU60B"));
    expect(items.map((i) => `${i.tag} ${i.partNumber}`)).toEqual(["UTI-1-01 UTI1", "AMP-1-01 TPU60B"]);
  });
});

describe("Issue asks no spec facts of the LENS head end (fix 3)", () => {
  it("leaves LENS-1-01 off the device-row facts, as it does an ACP: the wall layout draws its cabinet", () => {
    const tags = specGaps(school()).flatMap((gap) => gap.tags);
    expect(tags).not.toContain("LENS-1-01");
  });
});

describe("a Typical code in neither the job nor the library (fix 4)", () => {
  const root = mkdtempSync(path.join(tmpdir(), "plot-audit3-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("says so in plain words instead of the desk action's error", () => {
    const doc = newProjectDocument({ name: "Codes" });
    expect(() => libraryCopySteps(root, doc, "N6")).toThrow("There is no Typical N6 in this job or the EDC library");
    expect(libraryCopySteps(root, doc, "A7")).toHaveLength(1);
    expect(libraryCopySteps(root, doc, "none")).toEqual([]);
  });
});
