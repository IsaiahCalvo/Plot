import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";
import { n, pdfEscape, PdfPageBuilder, PT_PER_IN, ARCH_D_HEIGHT_IN } from "../src/document/pdf-write.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { figureElements } from "../src/document/print-figures.ts";
import { tagSizePt } from "../src/document/print-devices.ts";
import { headPath } from "../src/document/print-shape-geometry.ts";
import { figureSvg } from "../src/sheet/figures.ts";
import { PLAN_SYMBOL_IDS, type SymbolKey } from "../src/document/plan-symbols.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

type Doc = ReturnType<typeof createProject>;

function sheetDoc(): Doc {
  return applyAction({
    // EDC's colored set: a new job starts in the Line set (2026-11-09).
    document: noAutoSchedules(applyAction({ document: createProject({ name: "Device Print" }), action: { type: "setSymbolStyle", lineSymbols: false } })),
    action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
  });
}

async function content(document: Doc): Promise<string> {
  const text = Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
  return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

const FIGURES: SymbolKey[] = [...PLAN_SYMBOL_IDS, "camera-ext@CD43-E", "camera@CD53", "camera@CM42", "cardReader@AD34", "airSensor@SV23"];

describe("a Device prints its Block figure", () => {
  it("prints a camera as the Stencil's camera, not a plain circle", async () => {
    const doc = applyAction({ document: sheetDoc(), action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 4 } });
    const device = doc.devices[0]!;
    const p = device.placement as { xIn: number; yIn: number; widthIn: number; heightIn: number };
    const view = viewportBoxInches(doc.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!);
    const scale = Math.min(p.widthIn, p.heightIn) / 24;
    const left = (view.x + p.xIn - 12 * scale) * PT_PER_IN;
    const top = (ARCH_D_HEIGHT_IN - (view.y + p.yIn - 12 * scale)) * PT_PER_IN;
    // The figure's 24-unit box is mapped onto the Device box, y flipped.
    const cm = `${n(scale * PT_PER_IN)} 0 0 ${n(-scale * PT_PER_IN)} ${n(left)} ${n(top)} cm`;
    const figureOf = (text: string) => text.slice(text.indexOf(cm), text.indexOf("Q", text.indexOf(cm)));
    // By default the symbol keeps its color: EDC draws on colored aerials (Isaiah, 2026-10-02).
    const colored = await content(doc);
    expect(colored).toContain(cm);
    // EDC's set: an interior camera with no model is a teal cone flaring up from its lens circle.
    expect(figureOf(colored)).toMatch(/0\.18 0\.545 0\.604 rg\n0 0 0 RG\n1 w\n0 J\n1 j\n12 17\.5 m 5\.5 4\.5 l 18\.5 4\.5 l h B/);
    // The black option, for a black-and-white plan: the cone prints grey under a black outline.
    const pdf = await content(applyAction({ document: doc, action: { type: "setSymbolStyle", blackSymbols: true } }));
    expect(pdf).toContain(cm);
    const figure = figureOf(pdf);
    expect(figure).toMatch(/0\.702 0\.702 0\.702 rg\n0 0 0 RG\n1 w\n0 J\n1 j\n12 17\.5 m 5\.5 4\.5 l 18\.5 4\.5 l h B/);
    // The Line set: Bluebeam's body and flared lens, filled grey inside.
    const line = figureOf(await content(applyAction({ document: doc, action: { type: "setSymbolStyle", lineSymbols: true } })));
    expect(line).toMatch(/0\.749 0\.749 0\.749 rg\n0\.078 0\.078 0\.078 RG\n1\.4 w\n0 J\n0 j\n9 10 m 15 10 l 15 20 l 9 20 l h B/);
    expect(line).toMatch(/12 10 m 8\.6 5\.6 l 15\.4 5\.6 l h B/);
    // The old placeholder's figure-name caption is gone; the tag prints once
    // as a white halo and once in ink.
    expect(pdf).not.toContain("(camera) Tj");
    expect(pdf.match(new RegExp(`\\(${device.name}\\) Tj`, "g"))).toHaveLength(2);
    expect(pdf).toMatch(/1 1 1 RG\n[\d.]+ w\n1 j\nBT\n1 Tr/);
  });

  it.each(FIGURES.flatMap((figure) => [[figure, "edc"], [figure, "line"]] as const))("reads every element of the %s figure (%s set)", (figure, style) => {
    const elements = figureElements(figure, style);
    const count = figureSvg(figure, "", style).match(/<(circle|rect|path)\b/g)?.length ?? 0;
    expect(elements).toHaveLength(count);
    for (const element of elements) {
      expect(element.segments[0]?.kind).toBe("M");
      for (const seg of element.segments) {
        if (seg.kind !== "Z") {
          expect(seg.to.x).toBeGreaterThanOrEqual(0);
          expect(seg.to.x).toBeLessThanOrEqual(24);
          expect(seg.to.y).toBeGreaterThanOrEqual(0);
          expect(seg.to.y).toBeLessThanOrEqual(24);
        }
      }
    }
  });

  it("turns the WAP's arcs into curves that land where the SVG says", () => {
    const svg = figureSvg("wap", "", "line");
    const waves = figureElements("wap", "line").find((element) => element.segments.some((seg) => seg.kind === "C") && !element.paint.fill)!.segments;
    const d = /<path d="([^"]*A[^"]*)" fill="none"/.exec(svg)![1]!;
    // Each arc's own end point, "A rx ry rot large sweep x y", is where its last curve lands.
    const arcEnds = [...d.matchAll(/A[\d.]+ [\d.]+ 0 [01] [01] ([\d.]+) ([\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
    const landings = waves.flatMap((seg, i) => (seg.kind === "C" && waves[i + 1]?.kind !== "C" ? [seg.to] : []));
    expect(arcEnds).toHaveLength(3);
    expect(landings).toHaveLength(3);
    landings.forEach((to, i) => {
      expect(to.x).toBeCloseTo(arcEnds[i]!.x, 6);
      expect(to.y).toBeCloseTo(arcEnds[i]!.y, 6);
    });
  });
});

describe("paper-defined print sizes", () => {
  it("prints tags at the Project tag size, never under 4.5 pt on 11x17, whatever the glyph", async () => {
    expect(tagSizePt()).toBe(13.5); // a new job's Tags size on the 11x17 layout (2026-10-04)
    expect(tagSizePt(6)).toBe(9.82);
    expect(tagSizePt(12)).toBe(12);
    const doc = applyAction({ document: sheetDoc(), action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 4 } });
    expect(doc.devices[0]!.placement).toMatchObject({ widthIn: 0.375, heightIn: 0.375 });
    expect(await content(doc)).toContain(`/F2 ${n(13.5)} Tf`);
    const big = applyAction({ document: doc, action: { type: "setSymbolStyle", tagSizePt: 12 } });
    expect(await content(big)).toContain(`/F2 ${n(12)} Tf`);
  });

  it("floors an arrowhead on a hairline at 0.18 in, AutoCAD's arrow size, read at 100%", () => {
    const head = headPath({ xIn: 0, yIn: 0 }, { xIn: 4, yIn: 0 }, 0.001);
    const pts = [head.start, ...head.segments.map((seg) => seg.to)];
    const base = Math.hypot(pts[0]!.xIn - pts[2]!.xIn, pts[0]!.yIn - pts[2]!.yIn);
    expect(base).toBeCloseTo(0.18, 9);
  });
});

describe("the title block reads as the screen stands it up", () => {
  it("turns strip text by the CSS rotation, a turn and never a mirror", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/styles/title-block.css"), "utf8");
    const inner = /\.tb-inner\s*\{[^}]*rotate\((-?\d+)deg\)/.exec(css);
    const deg = Number(inner?.[1]);
    expect(deg).toBe(-90);
    // CSS rotates in y-down screen space; the PDF is y-up, so flip y.
    const t = (deg * Math.PI) / 180;
    const glyphX = { x: Math.round(Math.cos(t)), y: -Math.round(Math.sin(t)) };
    const glyphUp = { x: Math.round(Math.sin(t)), y: Math.round(Math.cos(t)) };
    const ops = new PdfPageBuilder().stripText({ sxIn: 1, syIn: 1, text: "Systems Description", sizePt: 13 }).build().operators;
    const m = /(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) [\d.]+ [\d.]+ cm\nBT/.exec(ops)!;
    const [a, b, c, d] = m.slice(1, 5).map(Number) as [number, number, number, number];
    expect({ x: a, y: b }).toEqual(glyphX);
    expect({ x: c, y: d }).toEqual(glyphUp);
    expect(a * d - b * c).toBe(1);
  });

  it("prints the issued title block with the turned matrix", async () => {
    const pdf = await content(sheetDoc());
    const at = pdf.indexOf("(Systems Description) Tj");
    const before = pdf.slice(0, at);
    expect(before.slice(before.lastIndexOf("cm") - 40)).toMatch(/0 1 -1 0 [\d.]+ [\d.]+ cm/);
    expect(pdf).not.toMatch(/0 1 1 0 [\d.]+ [\d.]+ cm\nBT/);
  });

  it("prints the middle dot between phone and site as itself", () => {
    expect(pdfEscape("888-902-4091 · edc.com")).toBe("888-902-4091 \\267 edc.com");
  });
});
