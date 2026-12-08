import { describe, expect, it } from "vitest";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { adaProblem, findCollisions, generateTypical, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { AV_TYPICALS, withLandings } from "../src/document/typical-gen/presets/av-index.ts";
import { AXIS_AUDIO_TYPICALS, AXIS_DISPLAY_V42 } from "../src/document/typical-gen/presets/av-axis.ts";
import { PURVIS_TYPICALS } from "../src/document/typical-gen/presets/av-purvis.ts";

// Fix 175 (KAL-612, blind test set 11). These Typicals are built and checked but held out of the library, as fix 143
// held V38 to V40: test/systems-paging.test.ts pins the V roster at V41, and new V Typicals wait on the owner.
const HELD: [string, TypicalSpec][] = [...AXIS_AUDIO_TYPICALS, ...PURVIS_TYPICALS].map((t) => [t.code, t]);

describe("held-out paging Typicals from blind test set 11", () => {
  it.each(HELD)("%s passes the circuit checker", (_, spec) => {
    expect(checkCircuit(withLandings(spec)).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
  });

  it.each(HELD)("%s draws with no collisions, legal heights and no undrawn part", (_, spec) => {
    const t = generateTypical(spec);
    expect(findCollisions(t.drawing)).toEqual([]);
    expect(t.report.conflicts).toEqual([]);
    expect(t.report.undrawn ?? []).toEqual([]);
    for (const p of spec.parts) if (p.slot !== "ceiling") expect(adaProblem(p, t.aff[p.id]!), `${spec.code} ${p.id}`).toBeNull();
  });

  it.each(HELD)("%s stays out of the library until the owner adds it", (_, spec) => {
    expect(AV_TYPICALS.some((t) => t.code === spec.code)).toBe(false);
  });

  it("wires the volume controller from its speaker's I/O block, with no home run (item 2)", () => {
    const vc = AXIS_DISPLAY_V42.avLines!.find((l) => l.drops.some((d) => d.part === "VC"))!;
    expect(vc.from?.part).toBe("SPK");
    expect(AXIS_DISPLAY_V42.cables.find((c) => c.id === vc.cable)?.home).toBeUndefined();
    expect(AXIS_DISPLAY_V42.parts.find((p) => p.id === "SPK")?.poe?.watts).toBe(25.5);
  });
});
