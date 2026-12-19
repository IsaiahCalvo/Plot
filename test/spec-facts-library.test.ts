import { describe, expect, it } from "vitest";
import { applyActionsInOneSync, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { setWarnings } from "../src/document/issue-checks.ts";
import { missingFacts, specGaps, type SpecFact } from "../src/document/spec-facts.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode, type Typical } from "../src/document/typicals.ts";
import { allSheets } from "../src/document/sheet.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";

/** Spec facts across the whole library (rulings 2026-10-03, docs/spec/v2/typicals-decisions.md). */

const LIB = builtinTypicalsLibrary();
const byCode = (code: string): Typical => LIB.typicals.find((t) => typicalCode(t) === code)!;

/**
 * A job with one Device per Typical (or per given Typicals), each on its own copy. Built in two steps, the drops
 * and then the copies, as a walk import does (applyActionsInOneSync): one step per edit laid the set schedules out
 * again after each of 1,278 edits, ten minutes for the whole library, and the facts come out the same.
 */
function job(typicals: readonly Typical[] = LIB.typicals): PlotDocument {
  let doc = newProjectDocument({ name: "Library" });
  const sheet = allSheets(doc).find((s) => s.id.startsWith("B"))!.id;
  const before = doc.devices.length;
  doc = applyActionsInOneSync(
    doc,
    typicals.map((_, i): PlotAction => ({ type: "dropDevice", sheetId: sheet, blockId: "block-pa", xIn: 2 + (i % 9), yIn: 3 + Math.floor(i / 9) * 0.3 })),
  );
  const ids = doc.devices.slice(before).map((device) => device.id);
  return applyActionsInOneSync(
    doc,
    typicals.flatMap((typical, i): PlotAction[] => [
      { type: "copyLibraryTypical", typical, cableTypes: LIB.cableTypes, id: `job-${i}` },
      { type: "setDeviceTypical", deviceIds: [ids[i]!], value: { kind: "ref", typicalId: `job-${i}` } },
    ]),
  );
}

/** The facts one Typical's Device is missing. */
function missing(typical: Typical): SpecFact[] {
  const doc = job([typical]);
  return missingFacts(doc, doc.devices[0]!);
}

/** A copy of a library Typical with its wiring changed. */
function edited(code: string, wiring: (spec: TypicalSpec) => TypicalSpec, rest: Partial<Typical> = {}): Typical {
  const typical = byCode(code);
  return { ...typical, ...rest, wiring: wiring(typical.wiring!) };
}

describe("a job using every library Typical", () => {
  const doc = job();

  it("issues with no spec-fact warning", () => {
    const left = doc.devices.map((d, i) => [typicalCode(LIB.typicals[i]!), missingFacts(doc, d)] as const).filter(([, m]) => m.length);
    expect(left).toEqual([]);
    expect(specGaps(doc)).toEqual([]);
    expect(setWarnings(doc).filter((w) => w.kind === "specFact")).toEqual([]);
  }, 15_000); // Full issue checks across the entire library exceeded 5 s on a shared CI runner.
});

describe("the rulings, one by one", () => {
  it("takes a voltage from where the cable goes: V7 and V8 home to a PoE switch, V4 to a 120 VAC circuit, X7's 12 VDC barrel cord", () => {
    for (const code of ["V7", "V8", "V4", "X7"]) expect(missing(byCode(code)), code).toEqual([]);
    const v7 = edited("V7", (s) => ({ ...s, cables: s.cables.map((c) => ({ ...c, home: "To Switch (By Others)" })) }));
    expect(missing(v7)).toContain("voltage");
  });

  it("reads whole words: Evacuate on X4's button box is not a voltage", () => {
    const x4 = byCode("X4");
    const noDry = edited("X4", (s) => ({ ...s, parts: s.parts.map((p) => (p.id === "BB" ? { ...p, kind: "other" as const } : p)) }));
    expect(missing(x4)).toEqual([]);
    expect(missing(noDry)).toContain("voltage");
  });

  it("takes no voltage for a data outlet (J1 to J3) or a dry-contact button box (X3, X4)", () => {
    for (const code of ["J1", "J2", "J3", "X3", "X4"]) expect(missing(byCode(code)), code).toEqual([]);
  });

  it("names the maker's voltage where the part had none: A2's reader, M7's UPS, V15's PoE, the DNA-510's adapter, Z8's master clock", () => {
    for (const code of ["A2", "M7", "V15", "V16", "X12", "Z8"]) expect(missing(byCode(code)), code).toEqual([]);
    const a2 = byCode("A2");
    expect(a2.wiring!.parts.find((p) => p.id === "CR")!.productId).toContain("+12 VDC");
    expect(byCode("M7").wiring!.cables.find((c) => c.id === "PWR")!.home).toBe("To 120 VAC UPS Receptacle (By Others)");
    expect(byCode("V15").wiring!.parts.find((p) => p.id === "IO")!.terminals.map((t) => t.text)).toContain("RJ45 (PoE)");
    for (const code of ["V16", "X12"]) expect(byCode(code).wiring!.parts.find((p) => p.id === "DNA")!.terminals.map((t) => t.text)).toContain("13.8 VAC Adapter");
    expect(byCode("Z8").wiring!.parts.find((p) => p.id === "MC")!.terminals.map((t) => t.text)).toContain("120 VAC Cord");
  });

  it("counts a battery clock's battery as its voltage (Z2 to Z4)", () => {
    for (const code of ["Z2", "Z3", "Z4"]) expect(missing(byCode(code)), code).toEqual([]);
    expect(byCode("Z4").parts[0]!.description).toContain("Battery");
  });

  it("terminates a field cable on the head end the detail draws: amplifier zone, LENS strip, 66 block, converter, PCMCPU", () => {
    for (const code of ["V11", "V14", "V15", "V16", "X2", "X3", "X4", "X5", "X6", "X10", "X11", "Z7", "Z8"]) expect(missing(byCode(code)), code).toEqual([]);
  });

  it("does not count V11's next speakers as where the line ends", () => {
    const noAmp = edited("V11", (s) => ({
      ...s,
      parts: s.parts.filter((p) => p.id !== "AMP"),
      cables: s.cables.map((c) => ({ ...c, conductors: c.conductors.map((k) => ({ ...k, to: k.to.filter((t) => t.part !== "AMP") })) })),
    }));
    expect(missing(noAmp)).toContain("termination");
  });

  it("asks no label, termination or back box of a Device with no field cable: X7, X9, Z2, Z3, Z6", () => {
    for (const code of ["X7", "X9", "Z2", "Z3", "Z6"]) expect(missing(byCode(code)), code).toEqual([]);
  });
});

describe("the check still catches what is really missing", () => {
  it("checks the lead mount and actual source terminals of media runs", () => {
    const withoutMount = edited("W6", (s) => ({
      ...s, parts: s.parts.map((part) => part.id === s.leadPart ? { ...part, slot: "wall" as const } : part),
    }));
    expect(missing(withoutMount)).toContain("backBox");
    const broken = edited("M90", (s) => ({
      ...s, avLines: s.avLines?.map((line) => line.from ? { ...line, from: { ...line.from, lands: ["missing"] } } : line),
    }));
    expect(missing(broken)).toContain("termination");
  });

  it("requires a connected mains terminal before counting a factory power adapter", () => {
    const unplugged = edited("M92", (s) => ({
      ...s, cables: s.cables.map((cable) => cable.home ? { ...cable, plugTo: "missing:AC" } : cable),
    }));
    expect(missing(unplugged)).toContain("voltage");
  });

  it("flags a strobe whose cable lands nowhere, has no label and gives no voltage", () => {
    const bare = edited(
      "X5",
      (s) => ({
        ...s,
        parts: s.parts.filter((p) => p.id === "STB").map((p) => ({ ...p, drawMa: undefined, productId: "Strobe", label: "Strobe", keyText: "Strobe", terminals: p.terminals.map((t) => ({ ...t, text: undefined })) })),
        cables: s.cables.filter((c) => c.id === "S1").map((c) => ({ ...c, conductors: c.conductors.map((k) => ({ ...k, to: k.to.filter((t) => t.part === "STB") })) })),
      }),
      { cableLabelRule: "", parts: [{ ...byCode("X5").parts[0]!, description: "Strobe", maker: "", partNumber: "" }] },
    );
    expect(missing(bare)).toEqual(expect.arrayContaining(["backBox", "voltage", "label", "termination"]));
  });

  it("still asks a clock that takes a cable for its label and termination", () => {
    const wired = edited("Z2", (s) => s, { defaultCable: byCode("Z7").defaultCable });
    expect(missing(wired)).toEqual(expect.arrayContaining(["label", "termination"]));
  });
});
