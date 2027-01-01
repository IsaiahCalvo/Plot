import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { applyWithHistory, createHistory, nameTheStep } from "../src/document/history.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { BUILTIN_A2, BUILTIN_A5 } from "../src/document/typicals-builtin-wiring.ts";
import { CARD_READER_OSDP, DOOR_A1 } from "../src/document/typical-gen/presets/door-a1.ts";
import { wiringDiagram } from "../src/document/typical-gen/wiring.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import type { WiringEdit } from "../src/document/typical-wiring.ts";
import { applyWiringEdit } from "../src/document/typical-wiring-edit.ts";
import { landingOf, wiringWarnings } from "../src/document/typical-wiring-check.ts";

const NOW = new Date("2026-10-01T12:00:00Z");
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action, now: NOW });

function job(): PlotDocument {
  const lib = builtinTypicalsLibrary();
  let doc = createProject({ name: "Terminals", now: NOW });
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A2, cableTypes: lib.cableTypes, id: "a2" });
  return act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A5, cableTypes: lib.cableTypes, id: "a5" });
}

const wire = (typicalId: string, edit: WiringEdit): PlotAction => ({ type: "editTypicalWiring", typicalId, edit });
const run = (spec: TypicalSpec, edits: WiringEdit[]): TypicalSpec => edits.reduce(applyWiringEdit, spec);
const reader = (spec: TypicalSpec) => spec.parts.find((p) => p.id === "CR")!;
const l1 = (spec: TypicalSpec) => spec.cables.find((c) => c.id === "L1")!;

describe("Example 1: the Wiegand reader edited into an OSDP reader", () => {
  const steps: WiringEdit[] = [
    ...["LED (GRN)", "Beeper", "Hold", "LED (RED)", "Tamper 2", "Tamper 1"].map((terminal): WiringEdit => ({ op: "deleteTerminal", part: "CR", terminal, unland: true })),
    { op: "renameTerminal", part: "CR", terminal: "+VDC", label: "+12 VDC" },
    { op: "renameTerminal", part: "CR", terminal: "Ground (RTN)", label: "GND" },
    { op: "renameTerminal", part: "CR", terminal: "Data 1", label: "RS-485 A" },
    { op: "renameTerminal", part: "CR", terminal: "Data 0", label: "RS-485 B" },
    { op: "moveTerminal", part: "CR", terminal: "RS-485 A", to: 0 },
    { op: "moveTerminal", part: "CR", terminal: "RS-485 B", to: 1 },
    { op: "deleteConductor", cable: "L1", conductor: 5 },
    { op: "deleteConductor", cable: "L1", conductor: 4 },
  ];

  it("ends with the OSDP terminals and L1 landed White A, Green B, Red +12, Black GND", () => {
    const out = run(BUILTIN_A2.wiring!, steps);
    expect(reader(out).terminals.map((t) => t.text ?? t.name)).toEqual(CARD_READER_OSDP.terminals.map((t) => t.text ?? t.name));
    expect(l1(out).conductors.map((k) => `${k.color}>${k.to[0]?.terminal}`)).toEqual(["Red>+12 VDC", "Black>GND", "White>RS-485 A", "Green>RS-485 B"]);
    expect(wiringWarnings(out)).toEqual([]);
    // The generator draws it: four reader pins, every L1 conductor on one.
    const drawn = wiringDiagram(out);
    expect(drawn.prims.filter((p) => p.t === "text" && p.tag === "terminalName").map((p) => (p as { s: string }).s)).toEqual(expect.arrayContaining(["RS-485 A: 3", "GND: 2"]));
  });

  it("refuses to delete a wired terminal unless asked to unland it", () => {
    expect(() => applyWiringEdit(BUILTIN_A2.wiring!, { op: "deleteTerminal", part: "CR", terminal: "Data 1" })).toThrow("White of L5 is landed on Data 1; unland it first");
    const out = applyWiringEdit(BUILTIN_A2.wiring!, { op: "deleteTerminal", part: "CR", terminal: "Data 1", unland: true });
    expect(wiringWarnings(out).map((w) => w.text)).toEqual(["Loose wire: L5 White is not landed. Land it on a terminal or mark it spare."]);
    // The reader's problem, not the door contact's.
    expect(wiringWarnings(out, "CR")).toHaveLength(1);
    expect(wiringWarnings(out, "DC")).toHaveLength(0);
  });

  it("each step is one undo step with its own name in History", () => {
    const history = createHistory();
    let doc = job();
    history.checkpoint({ document: doc, label: "start" });
    const before = doc;
    doc = applyWithHistory({ history, document: doc, action: wire("a2", steps[6]!), label: "Edit terminals" });
    expect(nameTheStep("Edit terminals", wire("a2", steps[6]!), before, doc)).toBe("Rename +VDC to +12 VDC");
    doc = applyWithHistory({ history, document: doc, action: wire("a2", steps[0]!), label: "Edit terminals" });
    expect(reader(doc.typicals[0]!.wiring!).terminals).toHaveLength(9);
    expect(reader(history.undo()!.document.typicals[0]!.wiring!).terminals).toHaveLength(10);
    expect(reader(history.undo()!.document.typicals[0]!.wiring!).terminals[0]!.name).toBe("+VDC");
    expect(reader(history.redo()!.document.typicals[0]!.wiring!).terminals[0]!.name).toBe("+12 VDC");
  });
});

describe("Example 2: the REX motion sensor gets power from L2", () => {
  it("adds two power terminals and lands L2 red and black on them", () => {
    let doc = job();
    doc = act(doc, wire("a5", { op: "addTerminal", part: "REX", label: "Power +" }));
    doc = act(doc, wire("a5", { op: "addTerminal", part: "REX", label: "Power −" }));
    doc = act(doc, wire("a5", { op: "land", cable: "L2", conductor: 2, to: { part: "REX", terminal: "Power +" } }));
    doc = act(doc, wire("a5", { op: "land", cable: "L2", conductor: 3, to: { part: "REX", terminal: "Power −" } }));
    const spec = doc.typicals.find((t) => t.id === "a5")!.wiring!;
    expect(spec.parts.find((p) => p.id === "REX")!.terminals.map((t) => t.name)).toEqual(["Relay 1 NO", "Relay 1 C", "Power +", "Power −"]);
    expect(landingOf(spec, "L2", 2)).toEqual({ part: "REX", terminal: "Power +" });
    expect(wiringWarnings(spec)).toEqual([]);
    // Saved and read back, the same wiring.
    const again = parsePlot(serializePlot(doc));
    expect(again.typicals.find((t) => t.id === "a5")!.wiring).toEqual(spec);
  });
});

describe("rename, reorder and landing rules", () => {
  it("a rename carries landings, resistors and internals with it", () => {
    const out = applyWiringEdit(DOOR_A1, { op: "renameTerminal", part: "LK", terminal: "REX NO", label: "RX NO" });
    const lock = out.parts.find((p) => p.id === "LK")!;
    expect(lock.internals!.some((i) => i.terminals.includes("RX NO"))).toBe(true);
    expect(out.cables.find((c) => c.id === "L2")!.conductors[0]!.to[0]!.terminal).toBe("RX NO");
  });

  it("two terminals may print the same words; the second gets its own name", () => {
    const out = applyWiringEdit(DOOR_A1, { op: "renameTerminal", part: "CR", terminal: "RS-485:B", label: "RS-485:A" });
    const terms = reader(out).terminals;
    expect(terms[1]).toMatchObject({ name: "RS-485:A (2)", text: "RS-485:A" });
    expect(l1(out).conductors[1]!.to[0]!.terminal).toBe("RS-485:A (2)");
  });

  it("warns about two wires on one terminal and a wire on a deleted terminal", () => {
    const twice = applyWiringEdit(DOOR_A1, { op: "land", cable: "L1", conductor: 1, to: { part: "CR", terminal: "RS-485:A" } });
    expect(wiringWarnings(twice).map((w) => w.kind)).toEqual(["twice"]);
    const gone = { ...DOOR_A1, parts: DOOR_A1.parts.map((p) => (p.id === "CR" ? { ...p, terminals: p.terminals.slice(1) } : p)) };
    expect(wiringWarnings(gone)[0]).toMatchObject({ kind: "missing", cable: "L1", conductor: 0 });
  });

  it("spare is a choice; landed nowhere is a warning", () => {
    const spare = applyWiringEdit(DOOR_A1, { op: "land", cable: "L1", conductor: 0, to: "spare" });
    expect(wiringWarnings(spare)).toEqual([]);
    const none = applyWiringEdit(DOOR_A1, { op: "land", cable: "L1", conductor: 0, to: "none" });
    expect(wiringWarnings(none)[0]!.kind).toBe("unlanded");
  });
});
