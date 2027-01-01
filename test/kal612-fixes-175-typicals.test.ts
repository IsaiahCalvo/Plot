import { describe, expect, it } from "vitest";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { adaProblem, findCollisions, generateTypical, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { AV_TYPICALS, withLandings } from "../src/document/typical-gen/presets/av-index.ts";
import { AXIS_AUDIO_TYPICALS, AXIS_DISPLAY_V42 } from "../src/document/typical-gen/presets/av-axis.ts";
import { PURVIS_TYPICALS } from "../src/document/typical-gen/presets/av-purvis.ts";
import { rowWords } from "../src/document/typical-actions.ts";

// Fix 175 (KAL-612, blind test set 11): Axis network audio (job 02) and Purvis station alerting (job 03), in the library
// with the owner's OK of 2026-12-02 (test/systems-paging.test.ts pins the roster).
const HELD: [string, TypicalSpec][] = [...AXIS_AUDIO_TYPICALS, ...PURVIS_TYPICALS].map((t) => [t.code, t]);

describe("paging Typicals from blind test set 11", () => {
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

  it.each(HELD)("%s is in the library", (_, spec) => {
    expect(AV_TYPICALS.some((t) => t.code === spec.code)).toBe(true);
  });

  it("prints TBD where Purvis gives no number or voltage, and guesses none", () => {
    const sensor = PURVIS_TYPICALS.find((t) => t.code === "V47")!.parts.find((p) => p.id === "NS")!;
    expect(sensor.productId).toBe("Purvis TBD");
    expect(rowWords(sensor)).toMatchObject({ maker: "Purvis", partNumber: "TBD" });
    expect(PURVIS_TYPICALS.find((t) => t.code === "V45")!.notes!.paragraphs.join(" ")).toMatch(/LED ring voltage: TBD/);
  });

  it("wires the volume controller from its speaker's I/O block, with no home run (item 2)", () => {
    const vc = AXIS_DISPLAY_V42.avLines!.find((l) => l.drops.some((d) => d.part === "VC"))!;
    expect(vc.from?.part).toBe("SPK");
    expect(AXIS_DISPLAY_V42.cables.find((c) => c.id === vc.cable)?.home).toBeUndefined();
    expect(AXIS_DISPLAY_V42.parts.find((p) => p.id === "SPK")?.poe?.watts).toBe(25.5);
  });
});
