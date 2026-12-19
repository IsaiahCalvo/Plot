import { describe, expect, it } from "vitest";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { CELLULAR_M7 } from "../src/document/typical-gen/presets/cellular.ts";
import { INTRUSION_M6 } from "../src/document/typical-gen/presets/intrusion.ts";
import { productModel } from "../src/document/typical-gen/symbols/products/index.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { cableTypeByCode, defaultCableTypes } from "../src/document/cable-types.ts";
import type { CableSpec, Conductor, TypicalSpec } from "../src/document/typical-gen/types.ts";

/**
 * M6 (Honeywell VISTA-21iP intrusion alarm) and M7 (WilsonPro Enterprise 1300
 * booster). Each broken copy below is a mistake an installer could make; the
 * comment names it. Sources: docs/ui/build-v3/typical-gen/intrusion-cellular.md.
 */

const texts = (spec: TypicalSpec) => checkCircuit(spec).problems.map((p) => p.text);
const withConductor = (spec: TypicalSpec, cable: string, color: string, f: (k: Conductor) => Conductor): TypicalSpec => ({
  ...spec,
  cables: spec.cables.map((c) => (c.id === cable ? { ...c, conductors: c.conductors.map((k) => (k.color === color ? f(k) : k)) } : c)),
});
const withCable = (spec: TypicalSpec, id: string, f: (c: CableSpec) => CableSpec): TypicalSpec => ({ ...spec, cables: spec.cables.map((c) => (c.id === id ? f(c) : c)) });

describe("M6 intrusion alarm", () => {
  it("passes the circuit checker and draws every conductor", () => {
    expect(texts(INTRUSION_M6)).toEqual([]);
    const t = generateTypical(INTRUSION_M6);
    expect(t.report.undrawn).toEqual([]);
    expect(t.report.conflicts).toEqual([]);
    // Four 2000 ohm zone resistors would be three zones here, plus the 820 ohm bell resistor.
    expect(t.wiring.resistors.length).toBe(4);
    const words = t.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : []));
    for (const w of ["2kΩ", "820Ω", "D3", "D4", "L3", "E2", "A1"]) expect(words).toContain(w);
  });

  it("puts each end-of-line resistor at the device", () => {
    for (const c of INTRUSION_M6.cables) for (const k of c.conductors) if (k.resistor) expect(k.to[0]?.part, `${c.id} ${k.color}`).not.toBe("PNL");
  });

  it("catches the resistor left at the panel", () => {
    // The tech twists the 2k onto the zone 2 return at the panel's screw, not at the door contact.
    const broken = withConductor(INTRUSION_M6, "DC", "Black", (k) => ({ ...k, to: [...k.to].reverse() }));
    expect(texts(broken)).toEqual(["Resistor at the panel: zone 2's 2000 Ω resistor sits at the panel, so a cut wire still reads as normal. Move it to the last device."]);
  });

  it("catches a zone with no resistor", () => {
    // The motion detector's resistor is forgotten: White lands straight on terminal 4.
    const broken = withConductor(INTRUSION_M6, "MD", "White", (k) => ({ ...k, resistor: undefined }));
    expect(texts(broken)).toEqual(["No end-of-line resistor: zone 3 closes with no resistor, so a short on its wires reads as normal. Put a 2000 Ω resistor at the last device."]);
  });

  it("catches the wrong resistor value", () => {
    // A 1k from another panel's kit goes on the glass break.
    const broken = withConductor(INTRUSION_M6, "GB", "White", (k) => ({ ...k, resistor: { ...k.resistor!, ohms: 1000 } }));
    expect(texts(broken)).toEqual(["Wrong resistor: zone 5 reads 1000 Ω at rest. The panel needs 2000 Ω at the last device."]);
  });

  it("catches a device that cannot change its zone", () => {
    // Both zone conductors land on one lead of the door contact, so the contact is out of the loop.
    const broken = withConductor(INTRUSION_M6, "DC", "Black", (k) => ({ ...k, to: [{ part: "DC", terminal: "A" }, ...k.to.slice(1)] }));
    expect(texts(broken)).toEqual(["Not supervised: when the door contact changes over, zone 2 still reads normal, so the panel never sees it. Wire its alarm contact in series with the loop."]);
  });

  it("catches a glass break looped on its open contact", () => {
    // The resistor goes from NO to EOL instead of NC to EOL: the zone is open at rest.
    const broken = withConductor(INTRUSION_M6, "GB", "White", (k) => ({ ...k, resistor: { ...k.resistor!, across: "NO" } }));
    expect(texts(broken)).toContain("Open loop: zone 5 is open at rest, so the panel shows a fault. Close it through each device and a 2000 Ω end-of-line resistor.");
  });

  it("uses Honeywell's stencils at true scale", () => {
    expect(productModel("honeywell/VISTA-21iP").views.front!.size).toEqual([12.5, 14.5]);
    expect(productModel("honeywell/6160").views.front!.size).toEqual([7.375, 5.3125]);
    expect(productModel("honeywell/IS3035").views.front!.size).toEqual([2.24, 3.86]);
  });
});

describe("M7 cellular booster", () => {
  it("passes the circuit checker", () => {
    expect(texts(CELLULAR_M7)).toEqual([]);
    const t = generateTypical(CELLULAR_M7);
    expect(t.report.conflicts).toEqual([]);
    const words = t.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : []));
    expect(words.filter((w) => w === "J2").length).toBeGreaterThanOrEqual(7);
  });

  it("catches an ungrounded surge protector", () => {
    // The ground wire is never run to the surge protector's ground screw.
    const broken = withCable({ ...CELLULAR_M7, avLines: CELLULAR_M7.avLines!.filter((l) => l.cable !== "GND") }, "GND", (c) => ({ ...c, conductors: [{ color: "Green", to: [], spare: true }] }));
    expect(texts(broken)).toEqual(["Ungrounded surge protector: the surge protector on the donor antenna's coax has no ground wire, so a lightning strike reaches the amplifier. Run its ground lug to the building ground."]);
  });

  it("catches a donor run with no surge protector", () => {
    // The donor coax goes straight to the amplifier's OUTSIDE port.
    const broken = withCable(CELLULAR_M7, "DN1", (c) => ({ ...c, plugTo: "AMP" }));
    const fixed = { ...broken, avLines: broken.avLines!.map((l) => (l.cable === "DN1" ? { ...l, drops: [{ part: "AMP", lands: ["OUT1"] }] } : l)).filter((l) => l.cable !== "DN2"), cables: broken.cables.filter((c) => c.id !== "DN2") };
    expect(texts(fixed)).toEqual(["No surge protector: the donor antenna's coax reaches the amplifier with no grounded surge protector on it. Put one where the coax enters the building and ground it."]);
  });
});

describe("library and cable codes", () => {
  it("lists M6 and M7 as built-in misc typicals", () => {
    const ids = builtinTypicalsLibrary().typicals.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(["lib-misc-m6", "lib-misc-m7"]));
  });

  it("has J2 (1/2 in 50 ohm coax) and D4 (detector 22/4)", () => {
    const seed = defaultCableTypes();
    expect(cableTypeByCode(seed, "J2")!.description).toContain("50 Ω");
    expect(cableTypeByCode(seed, "D4")!.description).toBe("22AWG – 4C");
  });
});
