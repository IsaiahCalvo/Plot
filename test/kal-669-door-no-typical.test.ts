import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";

/**
 * KAL-669, blind test 01 (Lopatcong MS), gaps 3 and 4. Three fire doors placed as a bare D, with no Typical:
 * Issue listed seven spec gaps for them and job check said ok. Issue (and so job check) now names them as
 * having no Typical. Whether such a door still takes a panel port, load and license is left as it was:
 * test/bughunt-12.test.ts expects a bare D to take a door port.
 */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function job(): PlotDocument {
  let doc = newProjectDocument({ name: "Doors" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  for (const [blockId, x] of [["block-cr", 4], ["block-cr", 6], ["block-d", 10], ["block-acp", 8]] as const) doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn: x, yIn: 4 });
  return doc;
}

describe("a door with no Typical", () => {
  const doc = job();
  const bare = doc.devices.find((d) => d.blockId === "block-d")!;
  const readers = doc.devices.filter((d) => d.blockId === "block-cr");

  it("builds the job the test means: two readers on a Typical, one door with none", () => {
    expect(bare.typical ?? null).toBeNull();
    expect(readers.every((d) => d.typical?.kind === "ref")).toBe(true);
  });

  it("is named on Issue as having no Typical, and the readers are not", () => {
    const lines = setWarnings(doc as never).map(setWarningText).filter((line) => /no Typical/.test(line));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(bare.name);
    for (const reader of readers) expect(lines[0]).not.toContain(reader.name);
  });
});
