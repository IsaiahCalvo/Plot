import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/**
 * Safari's getScreenCTM leaves out a CSS scale on the HTML around an SVG, and the desk zooms with one. At 30% zoom a
 * Device dragged 60 px moved 17.5 px (Safari's engine on Linux, Dec 22). The numbers below are what each engine says
 * of a 1000 px wide drawing with a 100-unit-wide view box, on a desk at 30%, 50 px in and 20 px down.
 */
class Matrix {
  a: number; d: number; e: number; f: number;
  constructor(a = 1, d = 1, e = 0, f = 0) { this.a = a; this.d = d; this.e = e; this.f = f; }
  translateSelf(x: number, y: number): this { this.e += this.a * x; this.f += this.d * y; return this; }
  scaleSelf(x: number, y: number): this { this.a *= x; this.d *= y; return this; }
  multiplySelf(m: Matrix): this { this.e += this.a * m.e; this.f += this.d * m.f; this.a *= m.a; this.d *= m.d; return this; }
}

class Svg {
  clientWidth = 1000;
  clientHeight = 500;
  ownerSVGElement = null;
  told: Matrix;
  constructor(told: Matrix) { this.told = told; }
  getScreenCTM(): Matrix { return this.told; }
  getBoundingClientRect() { return { left: 50, top: 20, width: 300, height: 150 }; }
  setAttribute(): void {}
}
const drawing = (told: Matrix): SVGSVGElement => new Svg(told) as unknown as SVGSVGElement;

/** A browser whose half-size box says `probe` for the scale of the SVG in it. */
const left: unknown[] = [];
function browser(probe: number): void {
  const box = { style: {}, append: () => {}, remove: () => { left.splice(left.indexOf(box), 1); } };
  vi.stubGlobal("document", { body: { append: (node: unknown) => left.push(node) }, createElement: () => box, createElementNS: () => new Svg(new Matrix(probe, probe)) });
}

beforeEach(() => { vi.resetModules(); vi.stubGlobal("DOMMatrix", Matrix); vi.stubGlobal("SVGSVGElement", Svg); });
afterEach(() => vi.unstubAllGlobals());

it("puts the desk's zoom back where Safari leaves it out", async () => {
  browser(1);
  const { screenMatrix } = await import("../src/sheet/screen-matrix");
  const at = screenMatrix(drawing(new Matrix(10, 10, 50, 20)))!;
  // 100 units across is the drawing's full 300 px on the screen, from its left edge.
  expect([at.e, at.a * 100 + at.e, at.f, at.d * 50 + at.f]).toEqual([50, 350, 20, 170]);
});

it("passes the answer of a browser that counts the zoom straight through", async () => {
  browser(0.5);
  const { screenMatrix } = await import("../src/sheet/screen-matrix");
  const told = new Matrix(3, 3, 50, 20);
  expect(screenMatrix(drawing(told))).toBe(told);
  expect(left).toEqual([]);
});

it("says nothing for an SVG that is not there", async () => {
  browser(1);
  const { screenMatrix } = await import("../src/sheet/screen-matrix");
  expect(screenMatrix(null)).toBeNull();
});

it("is the one place that asks the browser", () => {
  const src = join(__dirname, "../src");
  const files = (readdirSync(src, { recursive: true }) as string[]).filter((name) => name.endsWith(".ts") && !name.startsWith(".plot-cli"));
  expect(files.filter((name) => /getScreenCTM\s*(\?\.)?\(/.test(readFileSync(join(src, name), "utf8")))).toEqual([join("sheet", "screen-matrix.ts")]);
});
