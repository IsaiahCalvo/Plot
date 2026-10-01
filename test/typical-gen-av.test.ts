import { describe, expect, it } from "vitest";
import { adaProblem, drawingToSvg, findCollisions, findCrossings, generateTypical, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { AV_TYPICALS, V1, V10, V3, V4, V5, V9 } from "../src/document/typical-gen/presets/av-index.ts";
import { T725_TAPS, tapLands } from "../src/document/typical-gen/presets/av-parts.ts";
import { AV_REVIEW } from "../scripts/typical-gen/review-av-regions.mjs";

/** AV / paging typicals (family V): collisions, heights, looped 70 V lines, junction boxes, vector only, review set. */

const CASES: [string, TypicalSpec][] = AV_TYPICALS.map((t) => [t.code, t]);
const texts = (spec: TypicalSpec, tag: string) => generateTypical(spec).drawing.prims.filter((p) => p.t === "text" && p.tag === tag).map((p) => (p.t === "text" ? p.s : ""));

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
      if (p.kind === "strobe") expect(t.aff[p.id]! - 2.4).toBeGreaterThanOrEqual(80), expect(t.aff[p.id]! + 2.4).toBeLessThanOrEqual(96);
      if (p.slot === "wall" && p.size.d > 4 && !p.art) expect(t.aff[p.id]! - p.size.h / 2).toBeGreaterThanOrEqual(80);
      if (p.operable) expect(t.aff[p.id]!).toBeLessThanOrEqual(48);
    }
  });

  it.each(CASES)("%s: vector only, in family V, Arial like SE-011's camera sheet, Schneider's title", (_, spec) => {
    const svg = drawingToSvg(generateTypical(spec).drawing);
    expect(svg).not.toMatch(/<image|data:image/);
    expect(spec.code).toMatch(/^V\d+$/);
    expect(spec.title).toBe(`Paging Type ${spec.code} Detail`);
    expect(spec.font).toBe("arial");
  });

  it.each(CASES)("%s: every device in the wiring sits in a dashed box, and nothing is spliced outside one", (_, spec) => {
    const t = generateTypical(spec);
    const boxes = t.drawing.prims.filter((p) => p.t === "rect" && p.tag === "junctionBox");
    expect(boxes.length).toBeGreaterThan(0);
    for (const d of t.drawing.prims.filter((p) => p.tag === "dot")) {
      if (d.t !== "circle") continue;
      expect(boxes.some((b) => b.t === "rect" && d.cx > b.x && d.cx < b.x + b.w && d.cy > b.y && d.cy < b.y + b.h), `${spec.code} dot at ${d.cx},${d.cy}`).toBe(true);
    }
  });

  it.each(CASES)("%s: dimension words never sit on their line, and notes are numbered", (_, spec) => {
    const t = generateTypical(spec);
    for (const p of t.drawing.prims) if (p.t === "text" && p.tag === "dimension") expect(p.halo).toBeFalsy();
    const notes = spec.notes?.paragraphs ?? [];
    if (notes.length > 1) for (const [i, n] of notes.entries()) expect(n.startsWith(`${i + 1}. `)).toBe(true);
    for (const n of notes) expect(n).not.toMatch(/\((Bogen|ADA|NFPA)[^)]*\)/);
  });

  it("codes are unique and clear of every Schneider and Elyon family letter", () => {
    const codes = AV_TYPICALS.map((t) => t.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(c[0]).not.toMatch(/[A-IKLMN-RS]/);
    for (const spec of AV_TYPICALS) for (const c of spec.cables) expect(c.code).toMatch(/^(U\d|A1|)$/);
  });
});

describe("70 V speaker line", () => {
  it("V1: the line loops in and out of every speaker, hot on its tap and common on COM, ending at the next speaker", () => {
    const line = V1.avLines![0]!;
    const speakers = V1.parts.filter((p) => p.kind === "speaker");
    expect(line.drops.map((d) => d.part)).toEqual(speakers.map((p) => p.id));
    for (const d of line.drops) expect(d.lands).toEqual(tapLands(speakers.find((p) => p.id === d.part)!));
    expect(line.end).toBe("To Next Speaker");
    expect(texts(V1, "deviceName").filter((s) => s.startsWith("Tap: "))).toEqual(["Tap: 1 W @ 70 V", "Tap: 2 W @ 70 V", "Tap: 1/2 W @ 70 V"]);
  });

  it("the T725 strip shows its 25 V and 70 V taps", () => {
    const words = T725_TAPS.map((t) => t.text ?? t.name);
    expect(words).toContain("COM");
    for (const w of ["25V 4W", "25V 2W", "25V 1W", "70V 1/2W", "70V 1/4W", "70V 1/8W"]) expect(words).toContain(w);
    expect(words).toContain("70V 4W, 25V 1/2W");
  });

  it("V3: the SPT15A's screws are 1 and 2, and the tap is a 70 V selector position", () => {
    expect(texts(V3, "terminalName")).toEqual(["1", "2"]);
    expect(texts(V3, "deviceName")).toContain("Tap: Position 4 (7.5 W @ 70 V)");
  });

  it("V9: the AT35A leads print as Bogen prints them and splice in the box", () => {
    expect(texts(V9, "terminalName").slice(0, 3)).toEqual(["70V RED", "COM BLACK", "GREEN"]);
  });
});

describe("head-end", () => {
  it("V10: the MVP130BG's FXS/FXO is a modular cord into the UTI1, whose PAGE ONLY T and R feed the TPU60B's TEL", () => {
    const cord = V10.avLines!.find((l) => l.cable === "CORD")!;
    expect(cord.from).toEqual({ part: "MVP", lands: ["FXS/FXO"] });
    expect(cord.drops[0]!.lands).toEqual(["TRUNK"]);
    const u4 = V10.avLines!.find((l) => l.cable === "U4")!;
    expect(u4.drops[0]!.lands).toEqual(["TEL T", "TEL R"]);
    expect(V10.avLines!.some((l) => l.from?.lands.includes("GND"))).toBe(true);
  });

  it("V4: the siren is switched by the UTI1 AUX contact on its own 24 VDC, drawn in the head-end", () => {
    expect(texts(V4, "terminalName")).toEqual(expect.arrayContaining(["N.C.", "COM", "N.O.", "+", "−"]));
    expect(V4.jumpers).toEqual([{ a: { part: "UTI1", terminal: "PM+" }, b: { part: "UTI1", terminal: "AUXCOM" } }]);
  });
});

describe("NFPA 72 strobe band", () => {
  it("refuses a strobe whose lens leaves 80–96 in and says why", () => {
    const t = generateTypical({ ...V5, overrides: { STB: { heightIn: 94, ref: "floor" } } });
    expect(t.report.conflicts.find((c) => c.part === "STB")?.reason).toMatch(/NFPA 72/);
    const ok = generateTypical({ ...V5, overrides: { STB: { heightIn: 93, ref: "floor" } } });
    expect(ok.report.conflicts).toEqual([]);
  });
});

describe("AV in the built-in Typicals library", () => {
  it("ships V1–V10 as kind av, section V, and each generates clean from the library form", async () => {
    const { builtinTypicalsLibrary } = await import("../src/document/typicals-builtin.ts");
    const { typicalGenInput } = await import("../src/document/typical-gen-input.ts");
    const { TYPICAL_KIND_INFO } = await import("../src/document/typicals.ts");
    const av = builtinTypicalsLibrary().typicals.filter((t) => t.kind === "av");
    expect(av.map((t) => `${t.family}${t.number}`)).toEqual(AV_TYPICALS.map((t) => t.code));
    expect(TYPICAL_KIND_INFO.av.section).toBe("V");
    for (const t of av) {
      const spec = typicalGenInput(t)!;
      expect(spec.title).toMatch(/^Paging Type V\d+ Detail$/);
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
      expect(["bogen", "rch", "se011"]).toContain(r.ref.src);
    }
    expect(new Set(AV_REVIEW.map((r) => r.job))).toEqual(new Set(codes));
  });
});
