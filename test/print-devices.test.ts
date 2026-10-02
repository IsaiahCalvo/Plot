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
import type { FigureId } from "../src/document/device.ts";

type Doc = ReturnType<typeof createProject>;

function sheetDoc(): Doc {
  return applyAction({
    document: createProject({ name: "Device Print" }),
    action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
  });
}

async function content(document: Doc): Promise<string> {
  const text = Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
  return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

const FIGURES: FigureId[] = ["camera", "cardReader", "door", "contact", "motion", "button", "acp", "intercom", "switch", "chair", "table", "sofa", "wap"];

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
    expect(figureOf(colored)).not.toMatch(/^0 0 0 RG$/m);
    // The black option, for a black-and-white plan.
    const pdf = await content(applyAction({ document: doc, action: { type: "setSymbolStyle", blackSymbols: true } }));
    expect(pdf).toContain(cm);
    const figure = figureOf(pdf);
    // Ring: white fill, black 1.6 stroke, filled and stroked.
    expect(figure).toMatch(/1 1 1 rg\n0 0 0 RG\n1\.6 w\n0 J\n0 j\n20\.2 12 m [\d. c]+ h B/);
    // Lens: solid black dot, radius 3.4.
    expect(figure).toMatch(/0 0 0 rg\n15\.4 12 m [\d. c]+ h f/);
    // Lens hood: a round-capped stroke from (4.2, 8.2) to (7, 10.1).
    expect(figure).toMatch(/1\.4 w\n1 J\n0 j\n4\.2 8\.2 m 7 10\.1 l S/);
    // The old placeholder's figure-name caption is gone; the tag prints once
    // as a white halo and once in ink.
    expect(pdf).not.toContain("(camera) Tj");
    expect(pdf.match(new RegExp(`\\(${device.name}\\) Tj`, "g"))).toHaveLength(2);
    expect(pdf).toMatch(/1 1 1 RG\n[\d.]+ w\n1 j\nBT\n1 Tr/);
  });

  it.each(FIGURES)("reads every element of the %s figure", (figure) => {
    const elements = figureElements(figure);
    const count = figureSvg(figure).match(/<(circle|rect|path)\b/g)?.length ?? 0;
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

  it("turns the WAP's relative arcs into curves that land where the SVG says", () => {
    const wave = figureElements("wap")[1]!.segments;
    const ends = wave.filter((seg) => seg.kind !== "Z").map((seg) => ("to" in seg ? seg.to : null));
    const close = (a: { x: number; y: number } | null, x: number, y: number) => {
      expect(a!.x).toBeCloseTo(x, 6);
      expect(a!.y).toBeCloseTo(y, 6);
    };
    expect(wave.filter((seg) => seg.kind === "C").length).toBeGreaterThanOrEqual(3);
    // "M8.2 13.4 a5.2 5.2 0 0 1 7.6 0" ends at (15.8, 13.4), just before the next move.
    const secondMove = wave.findIndex((seg, i) => i > 0 && seg.kind === "M");
    close(ends[secondMove - 1] ?? null, 15.8, 13.4);
    close(ends[ends.length - 1] ?? null, 19.6, 7.8);
  });
});

describe("paper-defined print sizes", () => {
  it("prints tags at the Project tag size, never under 3/32 in, whatever the glyph", async () => {
    expect(tagSizePt()).toBe(9);
    expect(tagSizePt(6)).toBe(6.75);
    expect(tagSizePt(12)).toBe(12);
    const doc = applyAction({ document: sheetDoc(), action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 4 } });
    expect(doc.devices[0]!.placement).toMatchObject({ widthIn: 0.25, heightIn: 0.25 });
    expect(await content(doc)).toContain(`/F2 ${n(9)} Tf`);
    const big = applyAction({ document: doc, action: { type: "setSymbolStyle", tagSizePt: 12 } });
    expect(await content(big)).toContain(`/F2 ${n(12)} Tf`);
  });

  it("floors an arrowhead on a hairline at 1/12 in, the 8 px floor read at 100%", () => {
    const head = headPath({ xIn: 0, yIn: 0 }, { xIn: 4, yIn: 0 }, 0.001);
    const pts = [head.start, ...head.segments.map((seg) => seg.to)];
    const base = Math.hypot(pts[0]!.xIn - pts[2]!.xIn, pts[0]!.yIn - pts[2]!.yIn);
    expect(base).toBeCloseTo(8 / 96, 9);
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
    expect(pdfEscape("201-457-3311 · edc.com")).toBe("201-457-3311 \\267 edc.com");
  });
});
