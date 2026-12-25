import { describe, expect, it } from "vitest";
import { DOOR_A1, DOOR_STRIKE, findCollisions, generateTypical, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { endDevices } from "../src/document/typical-gen/wiring-layout.ts";
import { growPart } from "./typical-gen-grow.ts";

/**
 * Device boxes grow with their terminals and the diagram reflows: add
 * terminals one at a time (up to 10) to each device, shown or wired, and the
 * collision checker stays clean while the box only gets wider.
 */

const width = (spec: TypicalSpec, id: string) => generateTypical(spec).wiring.deviceBoxes.find((d) => d.id === id)!.box.w;

const CASES: [string, TypicalSpec, boolean][] = [
  ["A1 shown", DOOR_A1, false],
  ["A1 wired", DOOR_A1, true],
  ["A5 shown", DOOR_STRIKE, false],
  ["A5 wired", DOOR_STRIKE, true],
];

describe("device boxes grow with their terminals", () => {
  for (const [name, base, wire] of CASES) {
    for (const part of endDevices(base).filter((p) => p.terminals.length < 10)) {
      it(`${name}: ${part.label} up to 10 terminals, no collisions, box only widens`, () => {
        let spec = base;
        let w = width(spec, part.id);
        while (spec.parts.find((p) => p.id === part.id)!.terminals.length < 10) {
          spec = growPart(spec, part.id, wire);
          const hits = findCollisions(generateTypical(spec).drawing);
          const n = spec.parts.find((p) => p.id === part.id)!.terminals.length;
          expect(hits, `${n} terminals`).toEqual([]);
          const w2 = width(spec, part.id);
          expect(w2, `${n} terminals`).toBeGreaterThanOrEqual(w - 1e-9);
          w = w2;
        }
        expect(w).toBeGreaterThan(width(base, part.id));
      });
    }
  }
});
