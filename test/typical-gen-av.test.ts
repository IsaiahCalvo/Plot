import { describe, expect, it } from "vitest";
import { adaProblem, drawingToSvg, findCollisions, findCrossings, generateTypical, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { AV_TYPICALS, V1, V10, V3, V4, V5, V9 } from "../src/document/typical-gen/presets/av-index.ts";
import { BR_TAPS, tapLands } from "../src/document/typical-gen/presets/av-parts.ts";
import { AV_REVIEW } from "../scripts/typical-gen/review-av-regions.mjs";
import { SYS_JOBS } from "../scripts/typical-gen/review-systems.mjs";
import { GAP_JOBS } from "../scripts/typical-gen/review-gaps.mjs";

/** AV / paging typicals (family V): collisions, heights, looped 70 V lines, junction boxes, vector only, review set. */

const CASES: [string, TypicalSpec][] = AV_TYPICALS.map((t) => [t.code, t]);
const texts = (spec: TypicalSpec, tag: string) => generateTypical(spec).drawing.prims.filter((p) => p.t === "text" && p.tag === tag).map((p) => (p.t === "text" ? p.s : ""));

describe("AV typicals", () => {
  it.each(CASES)("%s: no collisions, no hops, and wires cross only plainly on straight runs inside a dashed box", (_, spec) => {
    const t = generateTypical(spec);
    expect(findCollisions(t.drawing)).toEqual([]);
    expect(t.drawing.prims.some((p) => p.tag === "hop")).toBe(false);
    // SE-011 M3: plain crossings on straight runs inside the Junction Box (or the rack), fans onto screws clean.
    // The one exception is V4's N–GND jumper over the +VS wire on the siren's own board (open question for Isaiah).
    const boxes = t.wiring.prims.filter((p) => p.t === "rect" && p.tag === "junctionBox");
    const inBox = (x: number, y: number) => boxes.some((b) => b.t === "rect" && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h);
    const at = (a: { x1: number; y1: number; x2: number }, b: { x1: number; y1: number; x2: number; y2: number }): [number, number] => (a.x1 === a.x2 ? [a.x1, b.y1] : [b.x1, a.y1]);
    const bad = findCrossings(t.wiring.segments).filter(([a, b]) => !/^J\d/.test(a.net) && !/^J\d/.test(b.net) && !inBox(...at(a, b)));
    expect(bad).toEqual([]);
  });

  it.each(CASES)("%s: every height is legal (ADA reach and protrusion, NFPA 72 strobe lens) and nothing collides", (_, spec) => {
    const t = generateTypical(spec);
    expect(t.report.conflicts).toEqual([]);
    for (const p of spec.parts) {
      if (p.slot === "ceiling" || p.role === "remote") continue;
      expect(adaProblem(p, t.aff[p.id]!), `${spec.code} ${p.id}`).toBeNull();
      const lens = (p.codeBand?.spanIn ?? 0) / 2;
      if (p.kind === "strobe") expect(lens).toBeGreaterThan(0), expect(t.aff[p.id]! - lens).toBeGreaterThanOrEqual(80), expect(t.aff[p.id]! + lens).toBeLessThanOrEqual(96);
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

  it.each(CASES)("%s: every field device hangs below its Junction Box (head-end in its rack), and nothing is spliced outside a box", (_, spec) => {
    const t = generateTypical(spec);
    const boxes = t.drawing.prims.filter((p) => p.t === "rect" && p.tag === "junctionBox");
    expect(boxes.length).toBeGreaterThan(0);
    // The dashed box is what the sections show the cable ending in: a wall box, a ceiling speaker's back can, the siren's signal box, a rack.
    const want: Record<string, string[]> = {
      V1: ["Back Can"], V4: ["Equipment Rack", "Signal Box"], V7: ["Junction Box"], V9: ["Junction Box", "Back Can"], V10: ["Equipment Rack"],
      // School paging (2026-10-02): the Nyquist wall cabinet, the existing head end's backboard, LENS cabinets.
      V11: ["Wall Cabinet", "Back Can"], V12: ["Paging Head End"], V13: ["Paging Head End"],
      // V35: the telephone head end on a backboard, like V12 and V13 (job 09; Isaiah OK'd this label 2026-11-16).
      V35: ["Paging Head End"], V14: ["Wall Cabinet", "Back Can", "Junction Box"],
      V15: ["LENS IP Head End Cabinet", "Wall Cabinet"], V16: ["LENS-2 Controller Cabinet", "Paging Head End"], V17: ["Wall Cabinet"], V18: ["Wall Cabinet"],
      // The BDT30A's line ends under its own TCSPT1 terminal cover (Bogen's sheet), no box behind it.
      V19: ["Bogen TCSPT1 Terminal Cover"],
      // The CSD2X2's leads splice in its own back can's electrical box.
      V20: ["Speaker Back Can"],
      // V37 is V20 with the plain CSD2X2 (blind test set 9 job 01; in the library since the owner's OK 2026-12-02).
      V37: ["Speaker Back Can"],
      // V38's module sits on the kept speaker back box; its call switch in a wall box.
      V38: ["Existing Back Box", "Junction Box"],
      // The outdoor A6T/A2T cabinets land in a weatherproof box on the wall.
      V25: ["Weatherproof Box"], V26: ["Weatherproof Box"],
      // Gym sound (2026-11-13): the AC599's line lands under its own covered barrier strip; the sound rack.
      V28: ["AC599 Input Cover"], V30: ["Wall Rack"],
      // The BZ11's conduit ends in a weatherproof box under the horn.
      V31: ["Weatherproof Box"],
      // Field sound rack (hub job 104 gap 4).
      V32: ["Enclosed Rack"],
      // Fix 175 (blind test set 11, owner OK 2026-12-02): the D4200-VE's 4 in square box, the Purvis speaker's own
      // mount, the noise sensor's box above the ceiling (job 03 T-504 note 9), the station alerting rack (T-400).
      V44: ["4\" Square Box"], V45: ["Recessed Speaker Mount"], V47: ["Junction Box Above Ceiling"], V48: ["Station Alerting Rack"],
    };
    expect(new Set(texts(spec, "jbLabel"))).toEqual(new Set(want[spec.code] ?? ["Junction Box"]));
    for (const d of t.drawing.prims.filter((p) => p.t === "rect" && p.tag?.startsWith("device:"))) {
      if (d.t !== "rect") continue;
      const part = spec.parts.find((q) => `device:${q.id}` === d.tag);
      if (!part) continue; // the telecom outlet or patch panel drawn in a box
      const rack = part.within && spec.parts.find((q) => q.id === part.within)?.role === "enclosure";
      const over = boxes.some((b) => b.t === "rect" && b.x < d.x + d.w && d.x < b.x + b.w && (rack ? b.y < d.y && b.y + b.h > d.y + d.h : b.y + b.h < d.y));
      expect(over, `${spec.code} ${part.id}`).toBe(true);
    }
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
    for (const spec of AV_TYPICALS) for (const c of spec.cables) expect(c.code).toMatch(/^(U\d+H?|A1|)$/);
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

  it("the BR strip is labeled as Bogen specifies (4, 2, 1, 1/2, 1/4, 1/8 W and COM), and a speaker shows only the tap and COM it uses", () => {
    expect(BR_TAPS.map((t) => t.name)).toEqual(["4W", "2W", "1W", "1/2W", "1/4W", "1/8W", "COM"]);
    expect(texts(V1, "terminalName")).toEqual(["1W", "COM", "2W", "COM", "1/2W", "COM"]);
    // Loop on the screws: no splice dot anywhere in V1.
    expect(generateTypical(V1).drawing.prims.some((p) => p.tag === "dot")).toBe(false);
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
  it("V10: one rack, the UTI1's PAGE ONLY straight onto the TPU60B's TEL (no MVP130BG); the clip shown and decided", () => {
    const po = V10.avLines!.find((l) => l.cable === "PO")!;
    expect(po.from).toEqual({ part: "UTI1", lands: ["PO T", "PO R"] });
    expect(po.drops[0]).toEqual({ part: "AMP", lands: ["TEL T", "TEL R"] });
    expect(V10.cables.find((c) => c.id === "PO")!.conductors.map((c) => c.color)).toEqual(["Blue", "Black"]);
    expect(V10.parts.some((p) => p.productId === "Bogen MVP130BG")).toBe(false);
    expect(V10.context.kind === "av" && V10.context.views).toHaveLength(1);
    expect(V10.parts.filter((p) => p.role === "enclosure").map((p) => p.id)).toEqual(["RACK"]);
    // No undefined SIP phone system: the UTI1 takes the telephone system's trunk or page port.
    expect(V10.cables.map((c) => c.home ?? "").join(" ")).not.toMatch(/SIP/);
    expect(V10.avLines!.find((l) => l.cable === "TEL")!.drops[0]).toEqual({ part: "UTI1", lands: ["TP"] });
    // Tone trigger: Red on TN, Black on C.
    expect(V10.avLines!.find((l) => l.cable === "U3A")!.drops[0]!.lands).toEqual(["TN", "C"]);
    expect(generateTypical(V10).drawing.prims.some((p) => p.tag === "shortingClip")).toBe(true);
    expect(texts(V10, "clipName")).toEqual(["Shorting Clip"]);
    expect(V10.notes!.paragraphs.join(" ")).toMatch(/shorting clip between COM and GND in place/);
    expect(texts(V10, "jackName")).not.toContain("COMMAND");
    expect(texts(V10, "stripName")).toEqual(expect.arrayContaining(["AUX CONTACT", "TONES", "TEL BAL"]));
    expect(V10.avLines!.some((l) => l.from?.part === "UTI1" && l.from.lands.includes("AC"))).toBe(true);
  });

  it("V4: a named siren on its own power, started by the UTI1 AUX dry contact on the tone trigger only, never on a voice page", () => {
    const siren = V4.parts.find((p) => p.kind === "siren")!;
    expect(siren.productId).toBe("Edwards 5530M-24N5");
    expect(V4.avLines![0]!.from).toEqual({ part: "UTI1", lands: ["AUXCOM", "NO"] });
    expect(V4.avLines![0]!.drops[0]!.lands).toEqual(["IN4", "+VS"]);
    expect(V4.jumpers).toEqual([{ a: { part: "SIR", terminal: "N" }, b: { part: "SIR", terminal: "GND" } }]);
    expect(V4.notes!.paragraphs.join(" ")).toMatch(/tone trigger event only/);
    expect(V4.notes!.paragraphs.join(" ")).toMatch(/Tone Follow Contact/);
    // Edwards Figure 4: 120 VAC spliced to the two black leads and earth ground to green/yellow, in the signal box.
    expect(V4.avLines!.find((l) => l.cable === "PWR")!.drops[0]!.lands).toEqual(["L1", "L2", "EG"]);
    expect(V4.operation!.paragraphs.join(" ")).toMatch(/Voice pages do not sound the siren/);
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
    // #843: the library also ships V90, V91, V93, V94 and V95. V90 and V95 are "AV Type"; V91, V93 and V94 are "Paging Type".
    expect(av.map((t) => `${t.family}${t.number}`)).toEqual([...AV_TYPICALS.map((t) => t.code), "V90", "V91", "V93", "V94", "V95"]);
    expect(TYPICAL_KIND_INFO.av.section).toBe("V");
    for (const t of av) {
      const spec = typicalGenInput(t)!;
      // The render's title is the Typical's heading, subtitle and all ("Paging Type V1 Detail: Ceiling Speaker").
      const code = `${t.family}${t.number}`;
      const prefix = code === "V90" || code === "V95" ? "AV" : "Paging";
      expect(spec.title).toMatch(new RegExp(`^${prefix} Type ${code} Detail: \\S`));
      expect(findCollisions(generateTypical(spec).drawing)).toEqual([]);
    }
  }, 20_000);
});

describe("AV re-audit 3 fixes", () => {
  it("V1, V2, V3, V9: every conductor fanned onto a looped device is named (four words per device)", () => {
    for (const spec of [V1, V3, V9, AV_TYPICALS.find((t) => t.code === "V2")!]) {
      const t = generateTypical(spec);
      const words = t.wiring.prims.filter((p) => p.t === "text" && p.tag === "color").map((p) => (p.t === "text" ? p.s : ""));
      expect(words.filter((w) => w === "Red").length).toBeGreaterThanOrEqual(2);
      expect(words.filter((w) => w === "Black").length).toBeGreaterThanOrEqual(2);
    }
  });
  it("V3: the horn's screws reach its transformer through the tap selector, and the secondary its driver", () => {
    const prims = generateTypical(V3).wiring.prims;
    expect(prims.filter((p) => p.tag === "art:lead").length).toBe(4);
    expect(prims.some((p) => p.tag === "art:transformer")).toBe(true);
    expect(prims.filter((p) => p.tag === "art:selector").length).toBeGreaterThanOrEqual(2);
  });
  it("V10: the UTI1 interface, its switches and GND STRT are stated", () => {
    const n = V10.notes!.paragraphs.join(" ");
    expect(n).toMatch(/loop start trunk port/);
    expect(n).toMatch(/GS\/LS to LS, TRUNK\/STATION to TRUNK/);
    expect(n).toMatch(/GND STRT .* leave it unconnected/);
  });
  it("V10 rack: the TPU60B at the top with 2 in open below it, the UTI1 at Bogen's size under it; note 7 gives the Tip and Ring polarity", () => {
    const rects = generateTypical(V10).drawing.prims.flatMap((p) => (p.t === "rect" ? [p] : []));
    const near = (a: number, b: number) => Math.abs(a - b) < 0.01 / 24;
    const rack = rects.find((r) => r.tag === "rack")!;
    const amp = rects.find((r) => r.tag === "part:AMP" && near(r.w, 14.19 / 24))!;
    const uti = rects.find((r) => r.tag === "part:UTI1" && near(r.w, 12.19 / 24))!;
    expect(uti && near(uti.h, 5.25 / 24)).toBe(true);
    // TPU manual p. 5: nothing above the amplifier, at least 2 in below it.
    expect(amp.y - rack.y).toBeLessThan(1 / 24);
    expect(rects.filter((r) => r.tag?.startsWith("part:") && r.x >= rack.x && r.x < rack.x + rack.w && r.y + r.h <= amp.y)).toEqual([]);
    expect(uti.y - (amp.y + amp.h)).toBeGreaterThanOrEqual(2 / 24);
    expect(uti.y + uti.h).toBeLessThanOrEqual(rack.y + rack.h);
    expect(V10.notes!.paragraphs[6]).toMatch(/Tip and Ring \(24 VDC\) and have a specific polarity/);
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
    // V11–V17 (school paging, 2026-10-02) have no maker drawing to crop: each is reviewed whole (review-systems.mjs).
    const whole = Object.values(SYS_JOBS).filter(([list]) => list === "AV_TYPICALS").map(([, code]) => code);
    // V18 (the amplifier on its own, 2026-10-03) is reviewed whole too (review-gaps.mjs).
    whole.push(...Object.values(GAP_JOBS).filter((code) => /^V\d+$/.test(code)));
    expect(new Set([...AV_REVIEW.map((r) => r.job), ...whole])).toEqual(new Set(codes));
  });
});
