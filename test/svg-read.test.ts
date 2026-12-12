import { describe, expect, it } from "vitest";
import { apply, parseTransform, viewBoxMatrix } from "../src/document/svg-matrix.ts";
import { pathRuns } from "../src/document/svg-path-data.ts";
import { readSvg, type SvgItem } from "../src/document/svg-read.ts";
import { parsePaint } from "../src/document/svg-style.ts";
import { parseXml } from "../src/document/svg-xml.ts";

const close = (a: number, b: number, eps = 1e-6): boolean => Math.abs(a - b) <= eps;
const svg = (body: string, attrs = 'width="100" height="100"'): string => `<?xml version="1.0"?><!-- made by hand --><svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`;
const polys = (items: readonly SvgItem[]) => items.filter((i): i is Extract<SvgItem, { kind: "poly" }> => i.kind === "poly");

describe("svg xml", () => {
  it("reads elements, quoted attributes, entities, CDATA and skips comments", () => {
    const root = parseXml(`<!DOCTYPE svg [<!ENTITY a "b">]><svg a='1' b="x &amp; y"><!-- <g/> --><style><![CDATA[.a{fill:red}]]></style><g/></svg>`);
    expect(root.name).toBe("svg");
    expect(root.attrs.b).toBe("x & y");
    expect(root.children.map((c) => c.name)).toEqual(["style", "g"]);
    expect(root.children[0]!.text).toBe(".a{fill:red}");
  });

  it("throws on a file cut off inside a tag", () => {
    expect(() => parseXml("<svg><path d='M0 0")).toThrow();
  });
});

describe("svg path data", () => {
  it("reads absolute and relative lines, H, V and Z", () => {
    const [run] = pathRuns("M10 10 h20 v20 H10 z", 0.1);
    expect(run!.closed).toBe(true);
    expect(run!.points).toEqual([{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 30, y: 30 }, { x: 10, y: 30 }]);
  });

  it("splits subpaths and keeps implicit lineto after M", () => {
    const runs = pathRuns("M0 0 10 0 10 10 M20 20 l5 5", 0.1);
    expect(runs).toHaveLength(2);
    expect(runs[0]!.points).toHaveLength(3);
    expect(runs[1]!.points[1]).toEqual({ x: 25, y: 25 });
  });

  it("flattens an arc onto its circle, with compact flags", () => {
    // Half a circle of radius 50 about (50, 0), written with the flags run together.
    const [run] = pathRuns("M0 0a50 50 0 01100 0", 0.05);
    const last = run!.points[run!.points.length - 1]!;
    expect(close(last.x, 100) && close(last.y, 0)).toBe(true);
    for (const p of run!.points) expect(Math.abs(Math.hypot(p.x - 50, p.y) - 50)).toBeLessThan(0.06);
    // Sweep 1 runs clockwise on screen (y down): from the left end it goes up, through y = -50.
    expect(Math.min(...run!.points.map((p) => p.y))).toBeLessThan(-49.9);
  });

  it("follows S and T reflections and stays within tolerance of a cubic", () => {
    const [run] = pathRuns("M0 0 C 0 50 100 50 100 0 S 200 -50 200 0", 0.1);
    const last = run!.points[run!.points.length - 1]!;
    expect(last).toEqual({ x: 200, y: 0 });
    // The S part mirrors the C: it bulges the other way.
    expect(Math.min(...run!.points.map((p) => p.y))).toBeLessThan(-30);
    const [quad] = pathRuns("M0 0 Q 50 100 100 0 T 200 0", 0.1);
    expect(Math.max(...quad!.points.map((p) => p.y))).toBeGreaterThan(49);
    expect(Math.min(...quad!.points.map((p) => p.y))).toBeLessThan(-49);
  });

  it("stops at a broken part instead of throwing", () => {
    const runs = pathRuns("M0 0 L10 10 X 5 5", 0.1);
    expect(runs[0]!.points).toHaveLength(2);
  });
});

describe("svg transforms and viewBox", () => {
  it("composes a transform list left to right", () => {
    const m = parseTransform("translate(10 20) scale(2) rotate(90)");
    const p = apply(m, { x: 1, y: 0 });
    expect(close(p.x, 10) && close(p.y, 22)).toBe(true);
  });

  it("rotates about a centre", () => {
    const p = apply(parseTransform("rotate(180, 5, 5)"), { x: 0, y: 0 });
    expect(close(p.x, 10) && close(p.y, 10)).toBe(true);
  });

  it("maps a viewBox with meet and centers it", () => {
    const m = viewBoxMatrix([0, 0, 10, 20], 100, 100);
    const p = apply(m, { x: 10, y: 20 });
    expect(close(p.x, 75) && close(p.y, 100)).toBe(true);
  });
});

describe("svg paint", () => {
  it("reads hex, short hex, rgb, names and none", () => {
    const ids = new Map();
    expect(parsePaint("#abc", undefined, ids)).toEqual({ color: "#aabbcc", alpha: 1 });
    expect(parsePaint("rgb(255, 0, 128)", undefined, ids)?.color).toBe("#ff0080");
    expect(parsePaint("rgba(0,0,0,0.5)", undefined, ids)?.alpha).toBe(0.5);
    expect(parsePaint("Navy", undefined, ids)?.color).toBe("#000080");
    expect(parsePaint("none", undefined, ids)).toBeNull();
    expect(parsePaint("currentColor", "red", ids)?.color).toBe("#ff0000");
  });
});

describe("readSvg", () => {
  it("applies nested group transforms and the root viewBox, in drawing pixels", () => {
    const drawing = readSvg(svg(`<g transform="translate(10,0)"><g transform="scale(2)"><line x1="0" y1="0" x2="5" y2="0" stroke="black" stroke-width="1"/></g></g>`, 'width="2in" height="1in" viewBox="0 0 100 50"'));
    expect(drawing.width).toBe(192);
    const line = drawing.items[0] as Extract<SvgItem, { kind: "line" }>;
    // viewBox 100 user units onto 192 px: 1.92 px each.
    expect(close(line.a.x, 19.2) && close(line.b.x, 38.4)).toBe(true);
    expect(close(line.strokeWidth, 3.84)).toBe(true);
  });

  it("inherits paint from groups, reads class rules and inline style", () => {
    const drawing = readSvg(svg(`<style>.w{stroke:#00ff00;stroke-width:4}</style><g fill="red"><rect class="w" x="1" y="1" width="10" height="10" style="fill:blue"/><circle cx="50" cy="50" r="5"/></g>`));
    const [box, circle] = drawing.items as [Extract<SvgItem, { kind: "box" }>, Extract<SvgItem, { kind: "circle" }>];
    expect(box.kind).toBe("box");
    expect(box.stroke?.color).toBe("#00ff00");
    expect(box.fill?.color).toBe("#0000ff");
    expect(circle.kind).toBe("circle");
    expect(circle.fill?.color).toBe("#ff0000");
    expect(circle.stroke).toBeNull();
  });

  it("turns a rotated rect and an ellipse into closed outlines", () => {
    const drawing = readSvg(svg(`<rect x="0" y="0" width="10" height="10" transform="rotate(45)" stroke="#000" fill="none"/><ellipse cx="50" cy="50" rx="20" ry="10" stroke="#000" fill="none"/>`));
    const [rect, ellipse] = polys(drawing.items);
    expect(rect!.closed && rect!.points.length === 4).toBe(true);
    expect(ellipse!.closed).toBe(true);
    expect(Math.max(...ellipse!.points.map((p) => p.x))).toBeCloseTo(70, 3);
  });

  it("keeps a letter's hole as a hole", () => {
    const drawing = readSvg(svg(`<path d="M0 0H40V40H0Z M10 10H30V30H10Z M50 0H60V10H50Z" fill="#111"/>`));
    const shapes = polys(drawing.items);
    expect(shapes).toHaveLength(2);
    expect(shapes[0]!.holes).toHaveLength(1);
    expect(shapes[1]!.holes).toBeUndefined();
  });

  it("follows <use> to a symbol and skips defs, pictures and hidden parts", () => {
    const drawing = readSvg(svg(`<defs><symbol id="s" viewBox="0 0 10 10"><path d="M0 0L10 10" stroke="#000"/></symbol></defs><use href="#s" x="20" y="20" width="20" height="20"/><image href="a.png" width="5" height="5"/><path d="M0 0L5 5" stroke="#000" display="none"/>`));
    expect(drawing.items).toHaveLength(1);
    const run = drawing.items[0] as Extract<SvgItem, { kind: "poly" }>;
    expect(run.points[1]).toEqual({ x: 40, y: 40 });
    expect(drawing.skipped).toBe(1);
  });

  it("reads words with their size and anchor", () => {
    const drawing = readSvg(svg(`<text x="10" y="20" font-size="12pt" font-weight="bold" fill="#333">Hi <tspan>there</tspan></text>`));
    const text = drawing.items[0] as Extract<SvgItem, { kind: "text" }>;
    expect(text.text).toBe("Hi there");
    expect(text.sizePx).toBeCloseTo(16, 6);
    expect(text.bold).toBe(true);
    expect(text.color).toBe("#333333");
  });

  it("refuses a file that is not an SVG", () => {
    expect(() => readSvg("hello")).toThrow(/not an SVG|damaged/);
    expect(() => readSvg("<html><body/></html>")).toThrow(/not an SVG|damaged/);
  });
});
