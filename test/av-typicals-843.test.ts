import { describe, expect, it } from "vitest";
import { findCollisions, generateTypical, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { AV_TYPICALS } from "../src/document/typical-gen/presets/av-index.ts";
import { GAP_JOBS, GAP_PLOT_ONLY } from "../scripts/typical-gen/review-gaps.mjs";

/**
 * Issue 843: the AV typicals added by PRs 705, 707 and 711 (V90 to V95) draw with no collisions under
 * the same check the AV suite uses, and V92 has a tracked review entry with its evidence.
 */

const CODES = ["V90", "V91", "V92", "V93", "V94", "V95"];

async function libraryInputs(): Promise<Map<string, TypicalSpec>> {
  const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
  const { typicalGenInput } = await import("../src/document/typical-gen-input.ts");
  const out = new Map<string, TypicalSpec>();
  for (const t of builtinTypicalsLibrary().typicals) {
    const code = `${t.family}${t.number}`;
    if (t.kind === "av" && CODES.includes(code)) out.set(code, typicalGenInput(t)!);
  }
  return out;
}

describe("Issue 843: V90 to V95 draw clean", () => {
  it.each(CODES)("%s: the library form generates with no collisions", async (code) => {
    const spec = (await libraryInputs()).get(code);
    expect(spec, `${code} is in the built-in library`).toBeDefined();
    expect(findCollisions(generateTypical(spec!).drawing)).toEqual([]);
  });

  it("V92: the generator preset generates with no collisions too", () => {
    const v92 = AV_TYPICALS.find((t) => t.code === "V92")!;
    expect(findCollisions(generateTypical(v92).drawing)).toEqual([]);
  });

  it("V90, V93, V95 keep every device and cable they had", async () => {
    const specs = await libraryInputs();
    const parts = (code: string) => specs.get(code)!.parts.map((p) => p.id).sort();
    const order = (code: string) => [...(specs.get(code)!.deviceOrder ?? [])].sort();
    expect(parts("V90")).toEqual(["AMP", "DISPLAY", "DSP", "LAN", "MIC", "RX", "SPK", "SRC", "TX"]);
    expect(parts("V93")).toEqual(["BOND", "HORN", "SP", "SW"]);
    expect(parts("V95")).toEqual(["DISPLAY", "DSP", "RX", "SW", "TX"]);
    for (const code of ["V90", "V93", "V95"]) expect(order(code)).toEqual(parts(code));
    expect(specs.get("V90")!.avLines).toHaveLength(11);
    expect(specs.get("V93")!.avLines).toHaveLength(3);
    expect(specs.get("V95")!.avLines).toHaveLength(6);
  });

  it("V95: the transmitter still prints HDBaseT OUT, on two lines inside its box", async () => {
    const words = generateTypical((await libraryInputs()).get("V95")!).drawing.prims
      .flatMap((p) => (p.t === "text" && p.tag === "jackName" ? [p.s] : []));
    expect(words).toEqual(expect.arrayContaining(["HDBaseT", "OUT", "HDBaseT IN"]));
  });
});

describe("Issue 843: V92 review entry", () => {
  it("V92 is in the tracked AV review set with its review evidence", () => {
    expect(GAP_JOBS["lib-v92"]).toBe("V92");
    const entry = GAP_PLOT_ONLY.find((e) => e.job === "lib-v92");
    expect(entry).toBeDefined();
    expect(entry!.title).toMatch(/^Paging Type V92 /);
    expect(entry!.changed).toMatch(/PR 707/);
    expect(entry!.justified.length).toBeGreaterThan(0);
  });
});
