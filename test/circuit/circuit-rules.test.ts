import { describe, expect, it } from "vitest";
import { builtinWirings, checkCircuit } from "../../src/document/circuit/index.ts";
import { generateTypical } from "../../src/document/typical-gen/index.ts";
import { undrawnConductors } from "../../src/document/typical-gen/detail.ts";
import { DOOR_VERKADA_STRIKE } from "../../src/document/typical-gen/presets/door-verkada.ts";
import { DOOR_VERKADA_MAGLOCK } from "../../src/document/typical-gen/presets/door-verkada-maglock.ts";
import { DOOR_VERKADA_INTERCOM } from "../../src/document/typical-gen/presets/door-verkada-intercom.ts";
import { cameraTypical } from "../../src/document/typical-gen/camera-typical.ts";
import type { CableSpec, TypicalSpec } from "../../src/document/typical-gen/types.ts";

/**
 * The checks added after the EDC library audit (audit/edc-library-audit.md,
 * audit/edc-library-fixes.md). Each broken example is a mistake the audit
 * found in a built typical, or one an installer could make the same way.
 */

const texts = (spec: TypicalSpec, kind: string) => checkCircuit(spec).problems.filter((p) => p.kind === kind).map((p) => p.text);
/**
 * A fiber pole with a media converter and its own supply on F1, the way N13 was
 * first built. N13 now uses a NetWay switch with a built-in supply (Isaiah,
 * 2026-10-02), but a job can still draw a converter fed by a supply.
 */
const CONVERTER_POLE = cameraTypical({
  code: "N13",
  title: "Camera Type N13: Pole, Fiber, Media Converter",
  camera: "CD63-E",
  views: [{ mount: "pole", caption: "Pole Mounted - Exterior", exterior: true }],
  enclosures: [{ id: "JB", label: "Weatherproof Junction Box (by others)" }],
  cableCode: "N1",
  chain: [
    { kind: "converter", label: "Media Converter", within: "JB", connector: "lc", ports: ["SFP", "PoE Out"] },
    { kind: "camera", feed: "Outdoor Patch Cable" },
  ],
  sides: [{ kind: "psu", label: "Power Supply", feeds: 0, code: "F1", cable: "F1", within: "JB", home: "120VAC (by others)" }],
});

const withCable = (spec: TypicalSpec, id: string, f: (c: CableSpec) => CableSpec): TypicalSpec => ({ ...spec, cables: spec.cables.map((c) => (c.id === id ? f(c) : c)) });

describe("checks from the EDC library audit", () => {
  it("catches a power cable drawn with no conductors (N13's F1 as first built)", () => {
    const bad = withCable(CONVERTER_POLE, "P1", (c) => ({ ...c, conductors: [] }));
    expect(texts(bad, "wires")).toEqual(["No wires: F1 runs from the power supply with no conductors. Add each conductor the cable has, so you can land it."]);
  });

  it("catches a cable that has conductors but leaves them off the drawing", () => {
    // N13 as first built: F1 drawn as one bold line between the converter and its supply.
    const segments = generateTypical(CONVERTER_POLE).wiring.segments.map((s) => (s.net.startsWith("P1") ? { ...s, net: "P1" } : s));
    expect(undrawnConductors(CONVERTER_POLE, segments)).toEqual(["F1 Red", "F1 Black"]);
    for (const { name, spec } of builtinWirings()) {
      const out = generateTypical(spec);
      expect(out.report.undrawn, name).toEqual([]);
    }
    // It draws every built-in wiring: 3 seconds alone, past the usual 5 on a busy machine.
  }, 30_000);

  it("catches the motion sensor powered from the reader's own port (A6 as first built)", () => {
    // The note said "L2 Red +, Black −" beside "L1 Red +, Black −": an installer lands both on the one reader port.
    const bad = withCable(DOOR_VERKADA_STRIKE, "L2", (c) => ({ ...c, homeTerminals: { ...c.homeTerminals, Red: "+", Black: "-" }, homeRatings: { Red: { port: "reader port", mA: 250 } } }));
    expect(texts(bad, "overload")).toEqual([
      "Overload: the access control panel's reader port feeds the card reader (250 mA) and the motion sensor (65 mA), 315 mA in all. It gives 250 mA at most. Power one of them from another output.",
    ]);
    expect(texts(DOOR_VERKADA_STRIKE, "overload")).toEqual([]);
  });

  it("catches a fire alarm release the door operation promises but nothing wires (B5 as first built)", () => {
    const bad = withCable(DOOR_VERKADA_MAGLOCK, "L4", ({ fireRelease: _, ...c }) => c);
    expect(texts(bad, "unwired")).toEqual([
      "Not wired: the door operation says the maglock releases on a fire alarm, but nothing cuts its power when the alarm goes off. Wire a fire alarm relay into its power, or change the words.",
    ]);
  });

  it("catches a REX signal the door operation promises with no REX contact wired (L2 left in the box)", () => {
    const bad = withCable(DOOR_VERKADA_STRIKE, "L2", (c) => ({ ...c, conductors: c.conductors.map((k) => (k.color === "White" || k.color === "Green" ? { ...k, to: [], spare: true } : k)) }));
    expect(texts(bad, "unwired")).toEqual(["Not wired: the door operation says a request-to-exit device signals the panel, but no REX contact is wired to the panel."]);
  });

  it("catches a maglock wired straight to the panel when the REX should break its power", () => {
    // L4 Red landed on the lock's + with no splice through the sensor relay and the button.
    const direct = withCable(DOOR_VERKADA_MAGLOCK, "L4", (c) => ({ ...c }));
    const bad: TypicalSpec = { ...direct, boxSplices: (direct.boxSplices ?? []).filter((s) => !s.ends.some((e) => e.cable === "L4")) };
    bad.cables = bad.cables.map((c) => (c.id === "E1" || c.id === "D1" ? { ...c, conductors: c.conductors.map((k) => ({ ...k, spare: true, to: [] })) } : c));
    expect(texts(bad, "unwired")).toContain("Not wired: the door operation says the REX breaks the maglock's power, but no REX contact is in its power.");
  });

  it("catches a door release relay on the unsecured side (A9 without its 2026-10-02 ruling)", () => {
    // A9's TD53 is the door's own controller: its relay 1 triggers the lock power supply, kept by a written exception.
    const bad = { ...DOOR_VERKADA_INTERCOM, circuitExceptions: undefined };
    expect(texts(bad, "exposed")).toEqual([
      "Exposed release: the intercom's relay 1 is on the unsecured side and wired to open the door. Anyone who takes the intercom off the wall can short its wires and get in. Move the release relay to the secure side.",
    ]);
    expect(checkCircuit(DOOR_VERKADA_INTERCOM).problems.find((p) => p.kind === "exposed")?.excepted).toMatch(/Ruled 2026-10-02/);
  });

  it("finds none of these in any built-in typical", () => {
    for (const { name, spec } of builtinWirings()) {
      // A finding a typical keeps on purpose carries its written reason (A9's ruled intercom relay).
      const found = checkCircuit(spec).problems.filter((p) => ["wires", "overload", "unwired", "exposed"].includes(p.kind) && !p.excepted);
      expect(found, name).toEqual([]);
    }
  });
});
