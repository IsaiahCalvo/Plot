import { describe, expect, it } from "vitest";
import { textBarHtml, textBarSpot, type TextBarFacts } from "../src/sheet/text-edit-bar-html.ts";
import { textBarFacts } from "../src/sheet/text-edit-bar.ts";
import { DEFAULT_TEXT_SIZE_PT } from "../src/document/text-size.ts";
import { defaultStroke, type Shape } from "../src/document/shapes.ts";

const text: TextBarFacts = { kind: "text", shapeId: "s1", sizePt: DEFAULT_TEXT_SIZE_PT, bold: false, color: "#1f3a5f", opacity: 1, background: "border" };

function controls(html: string): string[] {
  return [...html.matchAll(/data-teb="([a-z]+)"/g)].map((m) => m[1]!);
}

describe("the text bar beside a box you type in", () => {
  it("offers the right panel's text controls: Size, Bold, color and Background", () => {
    const html = textBarHtml(text);
    expect(controls(html)).toEqual(["size", "bold", "italic", "underline", "strike", "ink", "color", "background"]);
    expect(html).toContain('aria-label="Text color"');
    expect(html).toContain('aria-label="Outline color"');
    expect(html).toContain('aria-pressed="false"');
    // The Size list reads short, with the box's own size picked.
    expect(html).toMatch(/<option value="[\d.]+" selected>6\.3 pt<\/option>/);
    expect(html).not.toContain("plan note");
    expect(html).toContain('<option value="border" selected>White with border</option>');
  });

  it("gives a Callout its Add arrow, and names the swatch for its outline", () => {
    const html = textBarHtml({ ...text, kind: "callout", bold: true });
    expect(controls(html)).toEqual(["size", "bold", "italic", "underline", "strike", "ink", "color", "background", "arrow"]);
    expect(html).toContain('aria-label="Outline color"');
    expect(html).toContain('aria-pressed="true"');
  });

  it("leaves out Background for one lifted line, and turns every control off on a read-only job", () => {
    const html = textBarHtml({ ...text, background: null, off: true });
    expect(controls(html)).toEqual(["size", "bold", "italic", "underline", "strike", "ink"]);
    expect(html.match(/disabled/g)?.length).toBe(6);
  });

  it("reads its facts off the Shape", () => {
    const shape: Shape = {
      id: "t1",
      layerId: null,
      stroke: { ...defaultStroke(), color: "#cc0000", opacity: 0.5 },
      geom: { kind: "text", origin: { xIn: 1, yIn: 1 }, widthIn: 2, heightIn: 0.3, text: "Hi", sizePt: 12, weight: "regular", background: "white" },
    } as unknown as Shape;
    expect(textBarFacts(shape, false)).toEqual({ kind: "text", shapeId: "t1", sizePt: 12, bold: false, marks: {}, ink: "#cc0000", color: "#cc0000", opacity: 0.5, background: "white", align: { side: "center", row: "middle", room: false } });
  });
});

describe("where the text bar sits", () => {
  const view = { left: 0, top: 50, right: 1000, bottom: 800 };

  it("sits above the box, its left edge on the box's", () => {
    expect(textBarSpot({ left: 300, top: 400, right: 500, bottom: 430 }, view, 360, 38)).toEqual({ left: 300, top: 354, below: false });
  });

  it("flips below the box near the top edge", () => {
    expect(textBarSpot({ left: 300, top: 70, right: 500, bottom: 100 }, view, 360, 38)).toEqual({ left: 300, top: 108, below: true });
  });

  it("flips below rather than sit on the page tabs floating over the canvas", () => {
    const tabs = { left: 50, top: 58, right: 700, bottom: 116 };
    expect(textBarSpot({ left: 300, top: 140, right: 500, bottom: 170 }, view, 360, 38, 8, [tabs])).toEqual({ left: 300, top: 178, below: true });
    // Clear of the tabs sideways, it stays above.
    expect(textBarSpot({ left: 720, top: 140, right: 800, bottom: 170 }, view, 260, 38, 8, [tabs]).below).toBe(false);
  });

  it("stays inside the view at the right and bottom edges", () => {
    const spot = textBarSpot({ left: 900, top: 60, right: 990, bottom: 790 }, view, 360, 38);
    expect(spot.left).toBe(1000 - 360 - 8);
    expect(spot.top).toBe(800 - 38 - 8);
  });
});
