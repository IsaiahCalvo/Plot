import { describe, expect, it } from "vitest";
import { adaProblem, drawingToSvg, findCollisions, findCrossings, generateTypical, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { AV_TYPICALS, HEAD_END_S10, SPEAKER_S1, STROBE_S5 } from "../src/document/typical-gen/presets/av-index.ts";
import { tapLands } from "../src/document/typical-gen/presets/av-parts.ts";
import { AV_REVIEW } from "../scripts/typical-gen/review-av-regions.mjs";

/** AV / paging typicals (family S): collisions, heights, parallel 70 V lines, vector only, review set. */

const CASES: [string, TypicalSpec][] = AV_TYPICALS.map((t) => [t.code, t]);

describe("AV typicals", () => {
  it.each(CASES)("%s: no collisions and no crossing wires", (_, spec) => {
    const t = generateTypical(spec);
    expect(findCollisions(t.drawing)).toEqual([]);
    expect(findCrossings(t.wiring.segments)).toEqual([]);
  });

  it.each(CASES)("%s: every height is legal (ADA reach and protrusion, NFPA 72 strobe lens) and nothing collides", (_, spec) => {
    const t = generateTypical(spec);
    expect(t.report.conflicts).toEqual([]);
    for (const p of spec.parts) {
      if (p.slot === "ceiling" || p.role === "remote") continue;
      expect(adaProblem(p, t.aff[p.id]!), `${spec.code} ${p.id}`).toBeNull();
      if (p.kind === "strobe") expect(t.aff[p.id]).toBeGreaterThanOrEqual(80), expect(t.aff[p.id]).toBeLessThanOrEqual(96);
      if (p.slot === "wall" && p.size.d > 4 && !p.art) expect(t.aff[p.id]! - p.size.h / 2).toBeGreaterThanOrEqual(80);
      if (p.operable) expect(t.aff[p.id]! + 0).toBeLessThanOrEqual(48);
    }
  });

  it.each(CASES)("%s: vector only, in family S, Arial like SE-011's camera sheet", (_, spec) => {
    const svg = drawingToSvg(generateTypical(spec).drawing);
    expect(svg).not.toMatch(/<image|data:image/);
    expect(spec.code).toMatch(/^S\d+$/);
    expect(spec.font).toBe("arial");
  });

  it("codes are unique and clear of Schneider's door, intercom, misc and camera families", () => {
    const codes = AV_TYPICALS.map((t) => t.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(c[0]).not.toMatch(/[A-GKMN-R]/);
  });
});

describe("70 V speaker line", () => {
  it("S1: every speaker is in parallel, hot on its own tap and common on COM", () => {
    const line = SPEAKER_S1.avLines![0]!;
    const speakers = SPEAKER_S1.parts.filter((p) => p.kind === "speaker");
    expect(line.drops.map((d) => d.part)).toEqual(speakers.map((p) => p.id));
    for (const d of line.drops) expect(d.lands).toEqual(tapLands(speakers.find((p) => p.id === d.part)!));
    const cable = SPEAKER_S1.cables.find((c) => c.id === line.cable)!;
    expect(cable.conductors.map((k) => k.to.length)).toEqual([speakers.length, speakers.length]);
    expect(new Set(speakers.map((p) => p.tapWatts)).size).toBeGreaterThan(1);
  });

  it("S1: the drawing has one drop per speaker off one trunk, and a tap line under each speaker", () => {
    const t = generateTypical(SPEAKER_S1);
    const names = t.drawing.prims.filter((p) => p.t === "text" && p.tag === "deviceName").map((p) => (p.t === "text" ? p.s : ""));
    expect(names.filter((s) => s.startsWith("Tap: "))).toEqual(["Tap: 1 W", "Tap: 2 W", "Tap: 1/2 W"]);
    expect(t.drawing.prims.filter((p) => p.tag === "lineEnd").map((p) => (p.t === "text" ? p.s : ""))).toEqual(["To Next Speaker"]);
  });

  it("S10: the zone and power leave the amplifier; the paging interface feeds its TEL input", () => {
    const p4 = HEAD_END_S10.avLines!.find((l) => l.cable === "P4")!;
    expect(p4.from?.part).toBe("MVP");
    expect(p4.drops[0]!.lands).toEqual(["TEL T", "TEL R"]);
  });
});

describe("NFPA 72 strobe band", () => {
  it("refuses a strobe lens override outside 80–96 in and says why", () => {
    const t = generateTypical({ ...STROBE_S5, overrides: { STB: { heightIn: 100, ref: "floor" } } });
    expect(t.report.conflicts.map((c) => c.part)).toContain("STB");
    expect(t.report.conflicts.find((c) => c.part === "STB")!.reason).toMatch(/NFPA 72/);
  });
});

describe("AV in the built-in Typicals library", () => {
  it("ships S1–S10 as kind av, section S, and each generates clean from the library form", async () => {
    const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
    const { typicalGenInput } = await import("../src/document/typical-gen-input.ts");
    const { TYPICAL_KIND_INFO } = await import("../src/document/typicals.ts");
    const av = builtinTypicalsLibrary().typicals.filter((t) => t.kind === "av");
    expect(av.map((t) => `${t.family}${t.number}`)).toEqual(AV_TYPICALS.map((t) => t.code));
    expect(TYPICAL_KIND_INFO.av.section).toBe("S");
    for (const t of av) {
      const spec = typicalGenInput(t)!;
      expect(spec.title).toMatch(/^Paging Type S\d+ /);
      expect(findCollisions(generateTypical(spec).drawing)).toEqual([]);
    }
  });
});

describe("AV review set", () => {
  it("every region names an AV typical and a reference drawing", () => {
    const codes = AV_TYPICALS.map((t) => t.code);
    for (const r of AV_REVIEW) {
      expect(codes).toContain(r.job);
      expect(["views", "wiring"]).toContain(r.plot);
      expect(["bogen", "rch"]).toContain(r.ref.src);
    }
    expect(new Set(AV_REVIEW.map((r) => r.job))).toEqual(new Set(codes));
  });
});
