import { strikeMainEntry } from "./sample-strike-door.ts";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { withDeviceField } from "../src/document/device.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { setScheduleOf, tableRows } from "../src/document/set-schedules/index.ts";
import { accessDoors } from "../src/document/set-schedules/access.ts";
import type { SetScheduleHost } from "../src/document/set-schedules/table.ts";
import { doorLockFail, fireWordsAgainst } from "../src/document/typical-gen/lock-fail.ts";
import { DOOR_A1 } from "../src/document/typical-gen/index.ts";
import { applyAction, parsePlot, serializePlot } from "../src/document/model.ts";
import { roundCableFeet } from "../src/document/pathways.ts";
import { allSheets } from "../src/document/sheet.ts";
import { markDiff, pageChanges } from "../src/document/recipes/compare.ts";
import { svgForHandles } from "../src/sheet/draw-ui.ts";
import { typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";
import { liveNoteText } from "../src/document/typical-note-refs.ts";
import { generatedColumn } from "../src/document/typical-drawing.ts";
import { defaultStroke, shownBox, type Shape } from "../src/document/shapes.ts";

/** UI audit 13: the Left list of round 12 (docs/ui/audit-ui/ROUND-13.md). */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));

beforeAll(() => {
  sample();
}, 180000);

/** The sample with Main Entry's door (A2, a fail-secure strike) typed "Unlock on FA: Yes". */
function mainEntryTypedYes(): PlotDocument {
  // A fail-secure strike main entry (the sample's main entry is A1 since 2026-11-03).
  const doc = strikeMainEntry(sample());
  const door = accessDoors(doc as unknown as SetScheduleHost).find((d) => d.door === "Main Entry")!;
  return { ...doc, devices: doc.devices.map((device) => (device.id === door.lead.id ? withDeviceField(device, "fireRelease", "Yes") : device)) };
}

describe("UI audit 13", { timeout: 60000 }, () => {
  it("names a sentence about the other kind of lock, not words that say what each kind does, and leaves the words as Schneider wrote them", () => {
    // Schneider's A1 says what each kind does: that fits either lock (hub job 133 gap 6), so it warns no more.
    expect(fireWordsAgainst("In the event of fire alarm, fail-safe lock allows free ingress and egress. Fail-secure lock allows free egress and no ingress.", "Fail Safe")).toEqual([]);
    expect(fireWordsAgainst("In the event of fire alarm, fail-secure lock allows free egress and no ingress.", "Fail Safe")).toEqual(["In the event of fire alarm, fail-secure lock allows free egress and no ingress."]);
    expect(fireWordsAgainst("Fail-secure strike stays locked from the entry side; people can always leave from the inside.", "Fail Secure")).toEqual([]);
    const lines = setWarnings(sample()).filter((w) => w.kind === "lockWords").map(setWarningText);
    expect(lines).toEqual([]);
    expect(DOOR_A1.notes?.paragraphs.some((p) => p.includes("Fail-secure lock allows free egress and no ingress."))).toBe(true);
  });

  it("warns on a typed Unlock on FA: Yes on a fail-secure Typical, and Lock Type and the ACM8 landing follow the door", () => {
    expect(setWarnings(sample()).filter((w) => w.kind === "fireTyped")).toEqual([]);
    const doc = mainEntryTypedYes();
    expect(setWarnings(doc).filter((w) => w.kind === "fireTyped").map(setWarningText)).toEqual([
      "Main Entry says Unlock on FA: Yes, but its Typical A5 has a fail-secure lock, which stays locked when a fire alarm cuts its power. Lock Type prints Fail Safe for this door. Use a fail-safe lock, or set Unlock on FA to No.",
    ]);
    const table = tableRows(setScheduleOf(doc, "access"));
    const lock = table[0]!.findIndex((cell) => cell.startsWith("Lock Type"));
    const fire = table[0]!.indexOf("Unlock on FA");
    const row = table.find((r) => r[table[0]!.indexOf("Point Name")] === "Main Entry")!;
    expect([row[lock], row[fire]]).toEqual(["Fail Safe", "Yes"]);
    const build = panelJob(doc).builds.find((b) => b.panel.tag === "ACP-1-01")!;
    const landing = build.landings.find((l) => l.door.name === "Main Entry")!;
    expect(terminationRows(landing).find((r) => r.cable === "L4" && r.color === "Red")?.panel).toMatch(/NC$/);
    // A typed No reads the lock alone: A1's strike with no fire release is Fail Secure.
    expect(doorLockFail(DOOR_A1.parts, DOOR_A1.cables, "fail-safe lock allows free ingress", "No")).toBe("Fail Secure");
    expect(doorLockFail(DOOR_A1.parts, DOOR_A1.cables, "fail-safe lock allows free ingress", "")).toBe("Fail Safe");
  });

  it("compares the Drawing List by what it says: a new row does not strike the Revision Log it moved down", () => {
    const locked = applyAction({ document: sample(), action: { type: "lockPages", sheetIds: ["A3"] } });
    const changed = applyAction({ document: locked, action: { type: "editFront", edit: { field: "attachment", index: 0, attachment: { title: "Fire Alarm Narrative" } } } });
    const page = allSheets(changed).find((one) => one.id === "A3")!;
    const diff = markDiff(changed, page);
    const said = (marks: typeof diff.added) => marks.flatMap((mark) => (mark.k === "text" ? [mark.text] : []));
    expect(said(diff.added)).toContain("Fire Alarm Narrative");
    expect(said(diff.gone)).not.toContain("Revision Log");
    expect(said(diff.gone)).toEqual([]);
    expect(pageChanges(changed, page).filter((change) => change.kind === "gone")).toEqual([]);
  });

  it("draws a turned label's selection outline turned with its words, with no square grips", () => {
    const geom = { kind: "text", origin: { xIn: 1, yIn: 1 }, widthIn: 2, heightIn: 0.3, text: "CR(L1)-A/B", face: "regular", sizePt: 6, rotDeg: -90 };
    const svg = svgForHandles({ id: "t1", layerId: "shapes", stroke: defaultStroke(), geom } as unknown as Shape, 96, 1);
    expect(svg).toMatch(/<path class="select-frame" d="M/);
    expect(svg).not.toMatch(/data-handle=/);
    const flat = svgForHandles({ id: "t2", layerId: "shapes", stroke: defaultStroke(), geom: { ...geom, rotDeg: undefined } } as unknown as Shape, 96, 1);
    expect(flat).toMatch(/<rect class="select-frame/);
    // A pick of several turned labels frames them as they show: tall, not wide.
    const box = shownBox({ id: "t1", layerId: "shapes", stroke: defaultStroke(), geom } as unknown as Shape);
    expect(box.heightIn).toBeGreaterThan(1.9);
    expect(box.widthIn).toBeLessThan(0.4);
  });

  it("prints O01's N1 note with this set's camera schedule page, not Schneider's SEC-N", () => {
    const doc = sample();
    const o01 = allSheets(doc).find((one) => one.id === "O1")!;
    const n1 = typicalsOnDetailSheet(doc, o01).find((t) => t.family === "N" && t.number === 1)!;
    expect(n1.notes).toContain("Reference to Sheet N01 for mounting type.");
    // The stored note keeps Schneider's words; only the print names the page.
    expect(doc.typicals.find((t) => t.id === n1.id)!.notes).toContain("Reference to SEC-N series drawings for mounting type.");
    // The same words give the same object, so the drawing is not built again.
    expect(typicalsOnDetailSheet(doc, o01).find((t) => t.id === n1.id)).toBe(n1);
    const words = JSON.stringify(generatedColumn(n1));
    expect(words).toContain("Reference to Sheet N01 for mounting type.");
    expect(words).not.toContain("SEC-N");
    const none = { sections: [{ letter: "N", sheets: [] }] };
    expect(liveNoteText(none, "Reference to SEC-N series drawings for mounting type.")).toBe("Reference to the Camera Schedule for mounting type.");
  });

  it("fills N01's Description, Surface and Installation for the multisensors from their Typical", () => {
    const table = tableRows(setScheduleOf(sample(), "camera"));
    const col = (name: string) => table[0]!.indexOf(name);
    const row = table.find((r) => r[col("Device Name")] === "C-1-09")!;
    expect([row[col("Device Description")], row[col("Surface")], row[col("Installation")], row[col("Wall Type")]]).toEqual(["Multisensor Camera", "Ceiling", "Pendant", "N/A"]);
    const blank = table.slice(1).filter((r) => /^C-/.test(r[col("Device Name")] ?? "") && ![r[col("Device Description")], r[col("Surface")], r[col("Installation")]].every(Boolean));
    expect(blank.map((r) => [r[col("Device Name")], r[col("Device Description")], r[col("Surface")], r[col("Installation")]])).toEqual([]);
  });

  it("rounds cable lengths the job's way: up, up unless a tenth over, or nearest, saved in the job", () => {
    expect([roundCableFeet(137.003), roundCableFeet(137.003, "upTenth"), roundCableFeet(137.2, "upTenth"), roundCableFeet(137.4, "nearest"), roundCableFeet(137.5, "nearest")]).toEqual([138, 137, 138, 137, 138]);
    const lengthOf = (doc: PlotDocument, tag: string) => {
      const table = tableRows(setScheduleOf(doc, "cable"));
      return table.find((row) => row[table[0]!.indexOf("From")] === tag)?.[table[0]!.indexOf("Length")];
    };
    // C-1-01's run is 137 ft to the inch; a hair of drawing error makes it 137.0x ft (a plan read off a PDF).
    const c = sample().devices.find((d) => d.name === "C-1-01")!;
    const sheetId = c.placement.kind === "placed" ? c.placement.sheetId : "";
    const hair = [0.003, -0.003, 0.0, 0.0].map((d, i) => (i < 2 ? { dxIn: d, dyIn: 0 } : { dxIn: 0, dyIn: i === 2 ? 0.003 : -0.003 }))
      .map((move) => applyAction({ document: sample(), action: { type: "moveDevices", sheetId, deviceIds: [c.id], ...move } }))
      .find((doc) => lengthOf(doc, "C-1-01") === "138 ft")!;
    expect(lengthOf(sample(), "C-1-01")).toBe("137 ft");
    const tenth = applyAction({ document: hair, action: { type: "setCableRounding", rounding: "upTenth" } });
    expect(lengthOf(tenth, "C-1-01")).toBe("137 ft");
    const nearest = applyAction({ document: hair, action: { type: "setCableRounding", rounding: "nearest" } });
    expect(nearest.cableRounding).toBe("nearest");
    expect(lengthOf(nearest, "C-1-01")).toBe("137 ft");
    expect(parsePlot(serializePlot(nearest)).cableRounding).toBe("nearest");
    expect(applyAction({ document: nearest, action: { type: "setCableRounding", rounding: "up" } }).cableRounding).toBeUndefined();
  });
});
