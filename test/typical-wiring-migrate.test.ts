import { describe, expect, it } from "vitest";
import { parseWiring } from "../src/document/typical-wiring-parse.ts";
import { parseTypical } from "../src/document/typicals-parse.ts";
import { BUILTIN_A1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { mergeLibraries, parseTypicalsLibrary, savePartToLibrary, emptyTypicalsLibrary } from "../src/document/typicals-library.ts";
import { DOOR_A1, CARD_READER_WIEGAND, withWiegandReader } from "../src/document/typical-gen/presets/door-a1.ts";
import { DOOR_STRIKE } from "../src/document/typical-gen/presets/door-strike.ts";
import { CAMERA_N1 } from "../src/document/typical-gen/presets/camera-n1.ts";
import { wiringDiagram } from "../src/document/typical-gen/wiring.ts";
import type { Prim } from "../src/document/typical-gen/geometry.ts";

describe("reading wiring from older files", () => {
  it("turns bare terminal names into terminals and a bare empty landing into a spare", () => {
    const old = {
      code: "A1",
      title: "Old",
      context: DOOR_A1.context,
      parts: [{ ...DOOR_A1.parts[4], terminals: ["1", "2", "2"] }, { id: "CR", label: "Card Reader", terminals: [{ name: "A" }, { name: 7 }] }],
      cables: [{ id: "L2", code: "L2", conductors: [{ color: "Red", to: [] }, { color: "White", to: [{ part: "CR", terminal: "A" }] }, { color: 5 }] }],
    };
    const spec = parseWiring(old)!;
    expect(spec.parts[0]!.terminals).toEqual([{ name: "1" }, { name: "2" }, { name: "2 (2)", text: "2" }]);
    expect(spec.parts[1]!.terminals.map((t) => t.name)).toEqual(["A", "7"]);
    expect(spec.cables[0]!.conductors).toEqual([{ color: "Red", to: [], spare: true }, { color: "White", to: [{ part: "CR", terminal: "A" }] }]);
  });

  it("a Typical without wiring stays without; one with junk wiring drops it", () => {
    const { wiring: _gone, ...bare } = BUILTIN_A1;
    expect(parseTypical(JSON.parse(JSON.stringify(bare))).wiring).toBeUndefined();
    expect(parseTypical({ ...JSON.parse(JSON.stringify(bare)), wiring: "nope" }).wiring).toBeUndefined();
    expect(parseTypical(JSON.parse(JSON.stringify(BUILTIN_A1))).wiring).toEqual(JSON.parse(JSON.stringify(DOOR_A1)));
  });
});

describe("library parts", () => {
  it("ships the Wiegand reader and no OSDP reader", () => {
    const names = (builtinTypicalsLibrary().parts ?? []).map((p) => p.name);
    expect(names).toContain("Wiegand reader, HID Signo terminal strip");
    // No generic OSDP reader; Verkada's own readers (AD34, AD64) speak only OSDP and come as themselves (jobs 85, 90).
    expect(names.filter((n) => /osdp/i.test(n) && !/verkada/i.test(n))).toEqual([]);
  });

  it("saves a part under a name, reads it back, and a second save is version 2", () => {
    const osdp = { ...CARD_READER_WIEGAND, terminals: [{ name: "RS-485 A", pin: "3" }, { name: "RS-485 B", pin: "4" }] };
    let lib = savePartToLibrary(emptyTypicalsLibrary(), "OSDP reader, 4 terminals", osdp, new Date("2026-10-01T00:00:00Z"));
    lib = savePartToLibrary(lib, "OSDP reader, 4 terminals", osdp);
    const back = parseTypicalsLibrary(JSON.stringify(lib));
    expect(back.parts).toEqual([{ id: "osdp-reader-4-terminals", name: "OSDP reader, 4 terminals", part: osdp, version: 2 }]);
    const shown = mergeLibraries(builtinTypicalsLibrary(), back);
    expect(shown.parts!.map((p) => p.id)).toContain("osdp-reader-4-terminals");
    expect(shown.parts!.map((p) => p.id)).toContain("wiegand-reader-hid-signo");
  });
});

describe("terminal symbols", () => {
  const circles = (prims: Prim[]) => prims.filter((p) => p.tag === "symbol:openTerminal");
  it("every terminal is the same open circle; no slashed screw circle anywhere", () => {
    for (const spec of [DOOR_A1, withWiegandReader(DOOR_A1), DOOR_STRIKE, CAMERA_N1]) {
      const prims = wiringDiagram(spec).prims;
      expect(prims.some((p) => p.tag === "symbol:screwTerminal")).toBe(false);
      for (const p of circles(prims)) {
        expect(p.t).toBe("path");
        expect((p as { fill?: string }).fill).toBe("#ffffff");
      }
    }
    // A1: SE-011's ten reader terminals, three contact leads, five lock leads.
    expect(circles(wiringDiagram(DOOR_A1).prims)).toHaveLength(18);
  });

  it("filled dots stay for splices only", () => {
    const dots = wiringDiagram(DOOR_A1).prims.filter((p) => p.t === "circle" && p.fill === "#000");
    expect(dots.every((p) => p.tag === "dot")).toBe(true);
  });
});
