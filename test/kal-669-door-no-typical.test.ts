import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";

/**
 * KAL-669, blind test 01 (Lopatcong MS), gaps 3 and 4. Three fire doors placed as a bare D, with no Typical:
 * Issue listed seven spec gaps for them and job check said ok. Issue (and so job check) now names them as
 * having no Typical. A door with no Typical and nothing on it takes no panel port, power load or license; a door
 * with a contact beside it is a monitored door and keeps its port (test/bughunt-12.test.ts).
 */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function job(contact = false): PlotDocument {
  let doc = newProjectDocument({ name: "Doors" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  for (const [blockId, x] of [["block-cr", 4], ["block-cr", 6], ["block-d", 10], ["block-acp", 8]] as const) doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn: x, yIn: 4 });
  if (contact) doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-dc", xIn: 10.2, yIn: 4 });
  return doc;
}

const landed = (doc: PlotDocument) => panelJob(doc as never).builds.flatMap((build) => build.landings.map((landing) => landing.door.lead.id));
const licensed = (doc: PlotDocument) => bomSchedule(doc as never).groups.flatMap((g) => g.rows).filter((row) => /^LIC-AC/.test(row.cells[1] ?? "") || /door licen/i.test(row.cells.join(" "))).flatMap((row) => row.deviceIds ?? []);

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

  it("takes no panel port, power load or license when nothing is on it", () => {
    expect(landed(doc)).toHaveLength(2);
    expect(landed(doc)).not.toContain(bare.id);
    const budget = panelJob(doc as never).builds.flatMap((build) => build.landings).filter((landing) => landing.door.lead.id === bare.id);
    expect(budget).toEqual([]);
    expect(licensed(doc).length).toBeGreaterThan(0);
    expect(licensed(doc)).not.toContain(bare.id);
  });
});

describe("a door with no Typical and a contact beside it", () => {
  const doc = job(true);
  const door = doc.devices.find((d) => d.blockId === "block-d")!;

  it("is a monitored door and keeps its panel port", () => {
    expect(doc.devices.some((d) => d.blockId === "block-dc")).toBe(true);
    expect(landed(doc)).toHaveLength(3);
    expect(landed(doc)).toContain(door.id);
  });
});
