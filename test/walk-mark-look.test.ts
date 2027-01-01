import { describe, expect, it } from "vitest";
import { type FieldPackage, fieldSuggestions } from "../src/document/field-changes.ts";
import { kvjobPackage, withoutSentMarks } from "../src/document/kvjob.ts";
import { createProject } from "../src/document/model.ts";
import { allSheets, drawingNumber, type Sheet } from "../src/document/sheet.ts";
import { boxTurnCorners, type Shape } from "../src/document/shapes.ts";
import { LAYER_SHAPES } from "../src/document/layers.ts";
import { withSheets } from "../src/document/recipes/page-state.ts";
import { drawnDash } from "../src/document/dash-presets.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawShapes } from "../src/document/print-shapes.ts";
import { withTextBackground } from "../src/document/text-background.ts";
import { renderTextLayerHtml } from "../src/sheet/draw-ui.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** KAL-1000: a walk's marks land in Plot with the look they had, and one note says what Plot can't draw. */
const box = [{ x: 0.1, y: 0.1 }, { x: 0.3, y: 0.1 }, { x: 0.3, y: 0.2 }, { x: 0.1, y: 0.2 }];
const words = { x: 0.1, y: 0.5, width: 0.2, height: 0.02 };
const mark = (id: string, shape: string, extra: object = {}) => ({ kind: "markup", id, pageId: "P1", shape, points: box, color: "#e03131", ...extra });

async function land(marks: readonly object[], turn = 0) {
  const { document, plan } = await landed(createProject({ name: "Marks" }), await walkOf({ nodes: [], pages: [{ id: "a", turn }], marks }));
  const sheet = allSheets(document).find((one) => one.suitePage)!;
  return { document, plan, sheet, shape: (id: string) => sheet.shapes.find((one) => one.id === `field-mark-${id}`) as Shape };
}

const sentOn = (document: Parameters<typeof kvjobPackage>[0], sheet: { readonly id: string; readonly name: string }) =>
  kvjobPackage(document, [{ title: `${drawingNumber(sheet.id)} ${sheet.name}`, widthPt: 2592, heightPt: 1728 }], "2026-12-24T12:00:00Z").annotations as unknown as { id?: string }[];

describe("a walk's marks in Plot", () => {
  it("keep their width, dashes, Fill, Hatch and arrowheads", async () => {
    const { shape, sheet } = await land([
      mark("thin", "rectangle", { style: { width: 1, opacity: 1, dash: "dashed" } }),
      mark("wide", "rectangle", { style: { width: 4, opacity: 0.5, fill: "#ffd43b", fillOpacity: 0.4 } }),
      mark("hatched", "rectangle", { style: { width: 1, hatch: "crosshatch" } }),
      mark("arrow", "line", { points: box.slice(0, 2), style: { width: 1, startHead: "openCircle", endHead: "vShape" } }),
      mark("old", "rectangle"),
    ]);
    const inPerPt = sheet.viewport.underlay!.placement.widthIn / 1224;
    expect(shape("wide").stroke.weightIn).toBeCloseTo(4 * inPerPt, 5);
    expect(shape("wide").stroke.opacity).toBe(0.5);
    expect(shape("wide").fill).toEqual({ kind: "solid", color: "#ffd43b", opacity: 0.4 });
    expect(shape("thin").stroke.dash).toEqual([expect.closeTo(6 * inPerPt, 5), expect.closeTo(4 * inPerPt, 5)]);
    expect(shape("hatched").fill).toMatchObject({ kind: "hatch", pattern: "ANSI37", color: "#e03131" });
    expect(shape("arrow").geom).toMatchObject({ kind: "arrow", heads: { start: true, end: true, startStyle: "circle", endStyle: "vShape" } });
    // A file from before marks carried a look keeps the plain red line.
    expect(shape("old").stroke).toEqual({ weightIn: 0.02, dash: [], color: "#e03131" });
  });

  it("draws a thick line's dashes at the walk's size, not grown twice (#1049)", async () => {
    const { shape, sheet } = await land([mark("thick", "line", { points: box.slice(0, 2), style: { width: 8, dash: "dashed" } }), mark("hair", "line", { points: box.slice(0, 2), style: { width: 1, dash: "dashDot" } })]);
    const inPerPt = sheet.viewport.underlay!.placement.widthIn / 1224;
    // Survey's 6 on, 4 off are for a 2 pt line: four times that on one of 8.
    expect(drawnDash(shape("thick").stroke)).toEqual([expect.closeTo(24 * inPerPt, 5), expect.closeTo(16 * inPerPt, 5)]);
    expect(drawnDash(shape("hair").stroke)).toEqual([11, 4, 2, 4].map((run) => expect.closeTo(run * inPerPt, 5)));
  });

  it("draws the same width on a sheet saved sideways", async () => {
    const { shape, sheet } = await land([mark("one", "rectangle", { style: { width: 4 } })], 90);
    // Shown on its side, the page's 1224 points run down the plan.
    expect(shape("one").stroke.weightIn).toBeCloseTo((4 * sheet.viewport.underlay!.placement.heightIn) / 1224, 5);
  });

  it("keeps words at the top, middle or bottom of their box, there and back (KAL-1024)", async () => {
    const { shape, document, sheet } = await land([
      mark("low", "text", { points: [box[0]], box, text: "Low", style: { fontSize: 12, align: "right", valign: "bottom" } }),
      mark("plain", "text", { points: [box[0]], box, text: "Plain", style: { fontSize: 12, align: "center" } }),
    ]);
    expect(shape("low").geom).toMatchObject({ align: "right", valign: "bottom" });
    // Walkthru draws words with no row of their own at the top, centered or not.
    expect(shape("plain").geom).toMatchObject({ align: "center", valign: "top" });
    const sent = sentOn(document, sheet) as { id?: string; style?: { valign?: string } }[];
    expect(sent.find((one) => one.id === "field-mark-low")?.style?.valign).toBe("bottom");
  });

  it("lays a highlight over its words, never as a pen line", async () => {
    const { shape, document, sheet } = await land([
      mark("hi", "highlight", { boxes: [words, { ...words, y: 0.54 }], color: "#ffd43b", style: { opacity: 1 } }),
      mark("strike", "strikeout", { boxes: [words], style: { opacity: 1 } }),
      mark("ink", "pen", { style: { width: 18, opacity: 0.4, highlighter: true } }),
    ]);
    for (const id of ["hi", "hi:line:1"]) {
      expect(shape(id).geom).toMatchObject({ kind: "polyline", closed: true });
      expect(shape(id).fill).toEqual({ kind: "solid", color: "#ffd43b", opacity: 0.5 });
      expect(shape(id).stroke.opacity).toBe(0);
    }
    expect(shape("strike").geom.kind).toBe("line");
    expect(shape("ink").stroke).toMatchObject({ opacity: 0.4, blend: "multiply" });

    const sent = sentOn(document, sheet);
    const byId = (id: string) => sent.find((one) => one.id === `field-mark-${id}`)!;
    expect(byId("hi")).toMatchObject({ shape: "polygon", style: { opacity: 0, fill: "#ffd43b", fillOpacity: 0.5 } });
    expect(byId("ink")).toMatchObject({ shape: "pen", style: { opacity: 0.4, highlighter: true } });
  });

  it("puts an underline under its words on a page saved sideways", async () => {
    // The same words, read from left to right on the page as it shows, on a page with each turn.
    const box = { x: 0.4, y: 0.4, width: 0.1, height: 0.2 };
    const [tl, tr, br, bl] = [{ x: 0.4, y: 0.4 }, { x: 0.5, y: 0.4 }, { x: 0.5, y: 0.6 }, { x: 0.4, y: 0.6 }];
    for (const [turn, points] of [[0, [tl, tr, br, bl]], [90, [bl, tl, tr, br]], [180, [br, bl, tl, tr]], [270, [tr, br, bl, tl]]] as const) {
      const { shape } = await land([mark("u", "underline", { points, boxes: [box] }), mark("frame", "rectangle", { points })], turn);
      const [line, frame] = [shape("u").geom, shape("frame").geom];
      if (line.kind !== "line" || frame.kind !== "rectangle") throw new Error("wrong kinds");
      const [width, height] = [frame.b.xIn - frame.a.xIn, frame.b.yIn - frame.a.yIn];
      expect(line.a.yIn, `turn ${turn}`).toBeCloseTo(frame.a.yIn + height * 0.95, 4);
      expect(line.b.yIn).toBeCloseTo(line.a.yIn, 4);
      expect(line.a.xIn).toBeCloseTo(frame.a.xIn, 4);
      expect(line.b.xIn).toBeCloseTo(frame.a.xIn + width, 4);
    }
  });

  it("puts an underline under words that run sideways on their page (#1053)", async () => {
    const [tl, tr, br, bl] = [{ x: 0.4, y: 0.4 }, { x: 0.45, y: 0.4 }, { x: 0.45, y: 0.7 }, { x: 0.4, y: 0.7 }];
    const boxes = [{ x: 0.4, y: 0.4, width: 0.05, height: 0.3 }];
    const { shape } = await land([
      // Read from the bottom up, their own top left is the box's bottom left, and under them is its right side.
      mark("up", "underline", { points: [bl, tl, tr, br], boxes }),
      // Survey keeps `points` upright and says the way the words run in `quads`.
      mark("survey", "underline", { points: [tl, tr, br, bl], boxes, quads: [[bl, tl, tr, br]] }),
      mark("frame", "rectangle", { points: [tl, tr, br, bl] }),
    ]);
    const frame = shape("frame").geom;
    if (frame.kind !== "rectangle") throw new Error("wrong kind");
    for (const id of ["up", "survey"]) {
      const line = shape(id).geom;
      if (line.kind !== "line") throw new Error("wrong kind");
      expect(line.a.xIn).toBeCloseTo(frame.a.xIn + (frame.b.xIn - frame.a.xIn) * 0.95, 4);
      expect(line.b.xIn).toBeCloseTo(line.a.xIn, 4);
      expect([line.a.yIn, line.b.yIn]).toEqual([expect.closeTo(frame.b.yIn, 4), expect.closeTo(frame.a.yIn, 4)]);
    }
  });

  it("shows what a measurement reads", async () => {
    const { shape, document, sheet } = await land([
      mark("len", "line", { points: box.slice(0, 2), measure: { kind: "length", dim: { leader: 20 } }, reading: "12'-6\"", style: { width: 2 } }),
      mark("area", "polygon", { measure: { kind: "area" }, reading: "128 sq ft", style: { width: 1, fill: "#ffd43b", fillOpacity: 0.2 } }),
      mark("old", "line", { points: box.slice(0, 2), measure: { kind: "length" }, style: { width: 2 } }),
    ]);
    const inPerPt = sheet.viewport.underlay!.placement.widthIn / 1224;
    expect(shape("len").geom).toMatchObject({ kind: "dimension", ends: "arrow", words: "12'-6\"", offsetIn: expect.closeTo(20 * inPerPt, 5) });
    expect(shape("area").geom.kind).toBe("polyline");
    expect(shape("area:reading").geom).toMatchObject({ kind: "text", text: "128 sq ft", background: "white" });
    // A file from before readings were sent keeps the line.
    expect(shape("old").geom.kind).toBe("line");
    // Survey draws a bare line for a Dimension, so it goes on the page's picture with its number, and not as a mark (#1048).
    expect(sentOn(document, sheet).find((one) => one.id === "field-mark-len")).toBeUndefined();
    expect(allSheets(withoutSentMarks(document)).flatMap((one) => one.shapes).map((one) => one.id)).toEqual(["field-mark-len"]);
  });

  it("keeps words at their size, with a border only where they had one", async () => {
    const { shape, sheet } = await land([
      mark("note", "text", { points: [box[0]], box, text: "Pull box here", style: { fontSize: 14, bold: true } }),
      mark("stamp", "text", { points: [box[0]], box, text: "REVISE", style: { fontSize: 14, align: "center", border: "#ff4f68", borderWidth: 2, dash: "dashed" } }),
      mark("call", "callout", { points: [{ x: 0.5, y: 0.5 }, { x: 0.4, y: 0.3 }, { x: 0.3, y: 0.15 }], box, text: "Door 12", style: { fontSize: 14, border: "#e03131", borderWidth: 1, fill: "#ffffff" } }),
    ]);
    const plan = sheet.viewport.underlay!.placement;
    const size = { sizePt: expect.closeTo((14 * plan.widthIn * 72) / 1224, 1), widthIn: expect.closeTo(0.2 * plan.widthIn, 3) };
    expect(shape("note").geom).toMatchObject({ ...size, background: "none", align: "left" });
    expect(shape("stamp").geom).toMatchObject({ ...size, background: "outline", align: "center", weight: "regular" });
    expect(shape("call").geom).toMatchObject({ ...size, kind: "callout", background: "border" });
  });

  it("keeps a box's color and its cloud, there and on to Survey (#1047, #1054)", async () => {
    const leader = [{ x: 0.5, y: 0.5 }, { x: 0.4, y: 0.3 }, { x: 0.3, y: 0.15 }];
    const { shape, document, sheet } = await land([
      mark("call", "callout", { points: leader, box, text: "Door 12", color: "#1971c2", style: { fontSize: 14, border: "#f08c00", borderWidth: 2, fill: "#ffd43b", fillOpacity: 0.4 } }),
      mark("cloud", "text", { points: [box[0]], box, text: "Verify", style: { fontSize: 14, border: "#e03131", borderWidth: 1, fill: "#d3f9d8", fillOpacity: 1, cloud: 2 } }),
      mark("open", "callout", { points: leader, box, text: "Door 13", style: { fontSize: 14, border: "#e03131", cloud: 1 } }),
      mark("plain", "text", { points: [box[0]], box, text: "White", style: { fontSize: 14, border: "#e03131", fill: "#ffffff" } }),
    ]);
    const inPerPt = sheet.viewport.underlay!.placement.widthIn / 1224;
    expect(shape("call")).toMatchObject({ stroke: { color: "#f08c00" }, geom: { background: "border", ink: "#1971c2" }, fill: { kind: "solid", color: "#ffd43b", opacity: 0.4 } });
    expect(shape("call")).not.toHaveProperty("border");
    expect(shape("cloud")).toMatchObject({ border: "cloud", stroke: { bumpIn: expect.closeTo(28 * inPerPt, 5) }, fill: { kind: "solid", color: "#d3f9d8" } });
    expect(shape("open")).toMatchObject({ border: "cloud", geom: { background: "outline" } });
    expect(shape("plain")).not.toHaveProperty("fill");

    const html = renderTextLayerHtml({ sheet, selection: { kind: "none" }, pxPerIn: 96 });
    // Inside the border, which would look half as wide under it.
    expect(html).toMatch(/background:linear-gradient\(color-mix\(in srgb, #ffd43b 40%, transparent\),.*?\) center\/calc\(100% - [\d.]+px\) calc\(100% - [\d.]+px\) no-repeat/);
    expect(html).toContain(`class="words-cloud-fill" style="fill:#d3f9d8"`);
    const page = new PdfPageBuilder();
    drawShapes(page, sheet);
    expect(page.build().operators).toMatch(/\/GA400 gs\s+1 0\.83\d* 0\.23\d* rg/);

    const style = (id: string) => (sentOn(document, sheet).find((one) => one.id === `field-mark-${id}`) as unknown as { style: object }).style;
    expect(style("call")).toMatchObject({ border: "#f08c00", fill: "#ffd43b", fillOpacity: 0.4 });
    expect(style("call")).not.toHaveProperty("cloud");
    expect(style("cloud")).toMatchObject({ cloud: 4, fill: "#d3f9d8", fillOpacity: 1 });
    expect(style("open")).toMatchObject({ cloud: 2 });
    expect(style("plain")).toMatchObject({ fill: "#ffffff", fillOpacity: 1 });

    // A Background picked in Plot is what sits behind the words from then on.
    const picked = withTextBackground(sheet, [shape("call").id], "white").shapes.find((one) => one.id === shape("call").id)!;
    expect(picked).not.toHaveProperty("fill");
  });

  it("keeps the marks it sends off the page's picture, so Survey shows each once (#1048)", async () => {
    const { document, sheet } = await land([
      mark("box", "rectangle", { style: { width: 2 } }), mark("old", "line", { points: box.slice(0, 2) }), mark("hi", "highlight", { boxes: [words] }),
      mark("len", "line", { points: box.slice(0, 2), measure: { kind: "length" }, reading: "10'", style: { width: 1 } }),
    ]);
    const own = { ...sheet.shapes[0]!, id: "own-line", layerId: LAYER_SHAPES } as Shape;
    const withOwn = withSheets(document, (one) => (one.id === sheet.id ? { ...one, shapes: [...one.shapes, own] } : one));
    const printed = allSheets(withoutSentMarks(withOwn)).find((one) => one.id === sheet.id)!.shapes.map((one) => one.id);
    const sent = sentOn(withOwn, sheet).map((one) => one.id);
    // Every mark is in one place and no mark is in both.
    expect(printed).toEqual(["field-mark-len", "own-line"]);
    expect(sent).toEqual(["field-mark-box", "field-mark-old", "field-mark-hi"]);
    // The job itself is left as it was.
    expect(allSheets(withOwn).find((one) => one.id === sheet.id)!.shapes).toHaveLength(5);
  });

  it("keeps how words are marked, their own color and a Callout's arrowhead, there and on to Survey", async () => {
    const leader = [{ x: 0.5, y: 0.5 }, { x: 0.4, y: 0.3 }, { x: 0.3, y: 0.15 }];
    const { shape, document, sheet } = await land([
      mark("note", "text", { points: [box[0]], box, text: "Pull box", style: { fontSize: 14, italic: true, underline: true, strike: true, align: "right" } }),
      mark("framed", "text", { points: [box[0]], box, text: "Pull box", color: "#1971c2", style: { fontSize: 14, border: "#e03131", borderWidth: 1 } }),
      mark("call", "callout", { points: leader, box, text: "Door 12", color: "#1971c2", style: { fontSize: 14, italic: true, align: "center", border: "#e03131", borderWidth: 1, fill: "#ffffff", endHead: "openCircle" } }),
      mark("filled", "callout", { points: leader, box, text: "Door 13", style: { fontSize: 14, border: "#e03131", endHead: "solidTriangle" } }),
    ]);
    expect(shape("note").geom).toMatchObject({ italic: true, underline: true, strike: true, align: "right" });
    expect(shape("note").geom).not.toHaveProperty("ink");
    expect(shape("framed")).toMatchObject({ stroke: { color: "#e03131" }, geom: { ink: "#1971c2" } });
    expect(shape("call")).toMatchObject({ stroke: { color: "#e03131" }, geom: { ink: "#1971c2", italic: true, align: "center", head: "circle" } });
    // Filled is the head a Callout has with none named; its words are the mark's red, not the Sheet's navy.
    expect(shape("filled").geom).toMatchObject({ ink: "#e03131" });
    expect(shape("filled").geom).not.toHaveProperty("head");

    const sent = sentOn(document, sheet);
    const byId = (id: string) => sent.find((one) => one.id === `field-mark-${id}`)!;
    expect(byId("note")).toMatchObject({ color: "#e03131", style: { italic: true, underline: true, strike: true, align: "right" } });
    expect(byId("framed")).toMatchObject({ color: "#1971c2", style: { border: "#e03131" } });
    expect(byId("call")).toMatchObject({ color: "#1971c2", style: { border: "#e03131", italic: true, align: "center", endHead: "openCircle" } });
  });

  it("reads a color changed in Survey as the words' in a Text box and the line's in a Callout", async () => {
    const leader = [{ x: 0.5, y: 0.5 }, { x: 0.4, y: 0.3 }, { x: 0.3, y: 0.15 }];
    const look = { fontSize: 14, border: "#e03131", borderWidth: 1 };
    const { document, sheet } = await land([
      mark("note", "text", { points: [box[0]], box, text: "Pull box", color: "#1971c2", style: look }),
      mark("call", "callout", { points: leader, box, text: "Door 12", color: "#1971c2", style: look }),
    ]);
    const page = { title: `${drawingNumber(sheet.id)} ${sheet.name}`, widthPt: 2592, heightPt: 1728 };
    const pkg = kvjobPackage(document, [page], "2026-12-24T12:00:00Z") as unknown as FieldPackage;
    // Survey sends a Text box's words' color and a Callout's line color, with no style.
    const back = (note: string, call: string) => {
      const annotations = (pkg.annotations as unknown as { id: string }[]).filter((one) => /-(note|call)$/.test(one.id))
        .map((one) => ({ ...one, style: undefined, color: one.id.endsWith("note") ? note : call }));
      return fieldSuggestions(document, { ...pkg, sourceApp: "survey", annotations } as unknown as FieldPackage).suggestions;
    };
    expect(back("#1971c2", "#e03131")).toEqual([]);
    expect(back("#2f9e44", "#2f9e44")).toMatchObject([
      { kind: "redline-update", shape: { stroke: { color: "#e03131" }, geom: { ink: "#2f9e44" } } },
      { kind: "redline-update", shape: { stroke: { color: "#2f9e44" }, geom: { ink: "#1971c2" } } },
    ]);
  });

  it("keeps the pen type, every line ending and a smooth bend, there and on to Survey", async () => {
    const line = { points: box.slice(0, 2) };
    const ends = ["solidTriangle", "openTriangle", "openCircle", "vShape", "rOpenArrow", "rClosedArrow", "horizontalLine", "diamond", "square", "slash"];
    const { shape, document, sheet } = await land([
      mark("pro", "pen", { style: { width: 3, penType: "pro", penWidths: [0.5, 0.8, 1, 1] } }),
      mark("nib", "pen", { style: { width: 3, penType: "calligraphy", penWidths: [0.5, 1.75, 4.6, 1] } }),
      mark("odd", "pen", { style: { width: 3, penType: "pro", penWidths: [1] } }),
      ...ends.map((endHead) => mark(endHead, "line", { ...line, style: { width: 1, endHead } })),
      mark("bare", "arrow", { ...line, style: { width: 1, endHead: "none" } }),
      mark("bent", "arrow", { ...line, style: { width: 1, endHead: "vShape", midpoint: { x: 0.2, y: 0.2 } } }),
    ]);
    expect(shape("pro").geom).toMatchObject({ kind: "pen", pen: "pro", widths: [0.5, 0.8, 1, 1] });
    expect(shape("nib").geom).toMatchObject({ pen: "calligraphy", widths: [0.5, 1.75, 4, 1] });
    expect(shape("odd").geom).not.toHaveProperty("pen");
    expect(ends.map((name) => (shape(name).geom as unknown as { heads: { endStyle: string } }).heads.endStyle)).toEqual(["closedArrow", "openTriangle", "circle", "vShape", "rOpenArrow", "rClosedArrow", "butt", "diamond", "square", "slash"]);
    expect(shape("bare").geom.kind).toBe("line");
    expect(shape("bent").geom).toMatchObject({ kind: "arrow", curved: true });

    const sent = sentOn(document, sheet);
    const style = (id: string) => (sent.find((one) => one.id === `field-mark-${id}`) as unknown as { style: object }).style;
    expect(style("pro")).toMatchObject({ penType: "pro", penWidths: [0.5, 0.8, 1, 1] });
    for (const name of ends) expect(style(name)).toMatchObject({ endHead: name });
  });

  it("keeps a turned box, a turned round and a cloud drawn corner by corner", async () => {
    const slant = [{ x: 0.2, y: 0.1 }, { x: 0.3, y: 0.2 }, { x: 0.2, y: 0.3 }, { x: 0.1, y: 0.2 }];
    const round = Array.from({ length: 33 }, (_, i) => ({ x: 0.5 + 0.1 * Math.cos(i / 5), y: 0.5 + 0.05 * Math.sin(i / 5 + 0.5) }));
    const { shape, document, sheet } = await land([
      mark("box", "rectangle", { points: slant, rotationDeg: 45, style: { width: 1 } }),
      mark("round", "ellipse", { points: round, style: { width: 1 } }),
      mark("cloud", "cloud", { points: slant, outline: "polygon", style: { width: 1, cloud: 2 } }),
      mark("round-cloud", "cloud", { points: round, outline: "ellipse", style: { width: 1, cloud: 2 } }),
      mark("open-cloud", "cloud", { points: slant, outline: "polyline", style: { width: 1, cloud: 2 } }),
    ]);
    expect(shape("box").geom).toMatchObject({ kind: "polyline", closed: true });
    expect((shape("round").geom as unknown as { points: unknown[] }).points).toHaveLength(33);
    expect(shape("cloud")).toMatchObject({ border: "cloud", geom: { kind: "polyline", closed: true } });
    expect(sentOn(document, sheet).find((one) => one.id === "field-mark-cloud")).toMatchObject({ shape: "cloud", outline: "polygon", style: { cloud: 4 } });
    // Survey draws bumps round an ellipse and along an open line. Plot has no bumps for a line that stays open, so that one is a plain line.
    expect(shape("round-cloud")).toMatchObject({ border: "cloud", geom: { kind: "polyline", closed: true } });
    expect((shape("round-cloud").geom as unknown as { points: unknown[] }).points).toHaveLength(33);
    expect(shape("open-cloud").geom).toMatchObject({ kind: "polyline", closed: false });
    expect(shape("open-cloud").border).toBeUndefined();
    // Two steps of 14 pt on the walk's page, and the page Survey gets is nearly twice as wide.
    const inPerPt = sheet.viewport.underlay!.placement.widthIn / 1224;
    expect(shape("cloud").stroke.bumpIn).toBeCloseTo(28 * inPerPt, 5);
  });

  it("brings a link in as a Hyperlink, and sends it on as one", async () => {
    const pages = [{ id: "a", turn: 0 }, { id: "b", turn: 90 }];
    const rect = { x: 0.2, y: 0.3, width: 0.1, height: 0.2 };
    const marks = [
      mark("web", "link", { link: { kind: "url", href: "https://example.com/spec" }, style: { width: 3, opacity: 0.5, link: "underline" }, note: "Door schedule", subject: "Spec" }),
      mark("dash", "link", { link: { kind: "page", pageId: "P2" }, style: { width: 2, link: "dashed", dash: "dashed" } }),
      mark("spot", "link", { link: { kind: "area", pageId: "P2", rect }, style: { width: 2, link: "none" } }),
      mark("turned", "link", { points: [{ x: 0.2, y: 0.1 }, { x: 0.3, y: 0.2 }, { x: 0.2, y: 0.35 }, { x: 0.1, y: 0.25 }], link: { kind: "url", href: "https://example.com" }, style: { width: 2, link: "box" } }),
      mark("lost", "link", { link: { kind: "page", pageId: "P9" }, style: { width: 2, link: "box" } }),
    ];
    const { document, plan } = await landed(createProject({ name: "Marks" }), await walkOf({ nodes: [], pages, marks }));
    const [first, second] = allSheets(document).filter((one) => one.suitePage) as [Sheet, Sheet];
    const shape = (id: string) => first.shapes.find((one) => one.id === `field-mark-${id}`)!;
    expect(shape("web")).toMatchObject({ link: { kind: "url", href: "https://example.com/spec" }, linkStyle: "underline", geom: { kind: "rectangle" }, stroke: { color: "#e03131", opacity: 0.5, dash: [] }, note: "Door schedule", subject: "Spec" });
    expect(shape("dash").link).toEqual({ kind: "page", sheetId: second.id });
    expect(shape("dash").stroke.dash).toEqual([expect.closeTo(shape("dash").stroke.weightIn * 4, 5), expect.closeTo(shape("dash").stroke.weightIn * 2, 5)]);
    // The area is on the page as it shows: a quarter turn takes x, y to 1 - y, x.
    const at = second.viewport.underlay!.placement;
    expect(shape("spot").linkStyle).toBe("none");
    expect(shape("spot").link).toEqual({ kind: "area", sheetId: second.id, rect: {
      xIn: expect.closeTo(at.xIn + at.widthIn * 0.5, 4), yIn: expect.closeTo(at.yIn + at.heightIn * 0.2, 4),
      widthIn: expect.closeTo(at.widthIn * 0.2, 4), heightIn: expect.closeTo(at.heightIn * 0.1, 4),
    } });
    expect(shape("turned").geom).toMatchObject({ kind: "polyline", closed: true });
    expect(shape("turned").turnDeg).toBeGreaterThan(0);
    expect(shape("lost").link).toEqual({ kind: "page", sheetId: "" });
    expect(plan.notes.filter((note) => /link|draw/.test(note))).toEqual([`1 link on ${drawingNumber(first.id)} goes to a page that isn't in this job. Pick the Page it opens.`]);

    const printed = [first, second].map((one) => ({ title: `${drawingNumber(one.id)} ${one.name}`, widthPt: 2592, heightPt: 1728 }));
    const pkg = kvjobPackage(document, printed, "2026-12-24T12:00:00Z");
    const sent = (id: string) => (pkg.annotations as unknown as { id?: string; points: { x: number }[] }[]).find((one) => one.id === `field-mark-${id}`)!;
    expect(sent("web")).toMatchObject({ shape: "link", link: { kind: "url", href: "https://example.com/spec" }, style: { link: "underline", opacity: 0.5 }, note: "Door schedule", subject: "Spec" });
    expect(sent("web").points).toHaveLength(4);
    expect(sent("dash")).toMatchObject({ shape: "link", link: { kind: "page", pageId: drawingNumber(second.id) }, style: { link: "dashed" } });
    expect(sent("spot")).toMatchObject({ shape: "link", link: { kind: "area", pageId: drawingNumber(second.id) } });
    expect(sent("turned").points).toHaveLength(4);
    // With nowhere to go it is a plain box, which every reader can draw.
    expect(sent("lost")).toMatchObject({ shape: "rectangle" });

    // Survey keeps a link to itself, so one missing from its file was not deleted there.
    const back = { ...pkg, sourceApp: "survey", annotations: [], inspectedMarkups: ["web", "lost"].map((id) => ({ pageId: drawingNumber(first.id), id: `field-mark-${id}` })) };
    expect(fieldSuggestions(document, back as unknown as FieldPackage).suggestions).toEqual([]);
    expect(fieldSuggestions(document, { ...back, annotations: [sent("web")] } as unknown as FieldPackage)).toMatchObject({ suggestions: [], notes: [] });
  });

  it("brings a picture in as a picture, upright on a page saved sideways", async () => {
    const image = { src: "data:image/png;base64,iVBORw0KGgo=", width: 400, height: 200 };
    const { shape, sheet, plan } = await land([mark("photo", "image", { image, style: { opacity: 0.6 } }), mark("full", "image", { image, audio: { src: "data:audio/webm;base64,AAAA" }, style: { opacity: 1 } })]);
    expect(plan.notes.filter((note) => /audio|draw/.test(note))).toEqual(["1 audio note on B01 comes in as a picture. Its recording stays in Walkthru."]);
    const at = sheet.viewport.underlay!.placement;
    expect(shape("photo")).toMatchObject({ layerId: "layer-pictures", stroke: { opacity: 0.6 }, geom: { kind: "image", mimeType: "image/png", bytesBase64: "iVBORw0KGgo=", widthPx: 400, heightPx: 200 } });
    expect(shape("photo").geom).toMatchObject({ a: { xIn: expect.closeTo(at.xIn + at.widthIn * 0.1, 4) }, b: { yIn: expect.closeTo(at.yIn + at.heightIn * 0.2, 4) } });
    expect(shape("photo").turnDeg).toBeUndefined();
    expect(shape("full").stroke.opacity).toBeUndefined();

    // As it shows, the picture's top left is at 0.1, 0.1: the page before its turn keeps x, y at y, 1 - x.
    const unturned = box.map(({ x, y }) => ({ x: y, y: 1 - x }));
    const side = await land([mark("photo", "image", { points: unturned, image, style: { opacity: 1 } })], 90);
    const where = side.sheet.viewport.underlay!.placement;
    expect(side.shape("photo").turnDeg).toBeUndefined();
    expect(side.shape("photo").geom).toMatchObject({
      a: { xIn: expect.closeTo(where.xIn + where.widthIn * 0.1, 4), yIn: expect.closeTo(where.yIn + where.heightIn * 0.1, 4) },
      b: { xIn: expect.closeTo(where.xIn + where.widthIn * 0.3, 4), yIn: expect.closeTo(where.yIn + where.heightIn * 0.2, 4) },
    });
  });

  it("keeps words turned on site turned, at their own size", async () => {
    // A box 200 pt by 60 on the 1224 by 792 page, turned 30 degrees about its middle.
    const [page, rad] = [{ w: 1224, h: 792 }, Math.PI / 6];
    const turned = [[-100, -30], [100, -30], [100, 30], [-100, 30]].map(([x, y]) => ({
      x: (400 + x! * Math.cos(rad) - y! * Math.sin(rad)) / page.w, y: (300 + x! * Math.sin(rad) + y! * Math.cos(rad)) / page.h,
    }));
    const { shape, sheet } = await land([
      mark("tilted", "text", { points: [turned[0]], box: turned, text: "Pull box", style: { fontSize: 14, border: "#aa0000", borderWidth: 2 } }),
      mark("level", "text", { points: [box[0]], box, text: "Level", style: { fontSize: 14 } }),
    ]);
    const inPerPt = sheet.viewport.underlay!.placement.widthIn / page.w;
    const { geom, turnDeg } = shape("tilted");
    if (geom.kind !== "text") throw new Error("not words");
    expect(turnDeg).toBeCloseTo(30, 1);
    expect(geom.widthIn).toBeCloseTo(200 * inPerPt, 3);
    expect(geom.heightIn).toBeCloseTo(60 * inPerPt, 3);
    const landedAt = boxTurnCorners(shape("tilted"))[0];
    const { xIn, yIn } = sheet.viewport.underlay!.placement;
    expect(landedAt.xIn - xIn).toBeCloseTo(turned[0]!.x * page.w * inPerPt, 3);
    expect(landedAt.yIn - yIn).toBeCloseTo(turned[0]!.y * page.h * inPerPt, 3);
    expect(shape("level").turnDeg).toBeUndefined();
  });

  it("keeps marks that move together in one group, and a locked one locked, there and on to Survey", async () => {
    const { document, sheet, shape } = await land([
      mark("one", "rectangle", { groupId: "g1", locked: true, style: { width: 1 } }),
      mark("two", "line", { points: box.slice(0, 2), groupId: "g1", style: { width: 1 } }),
      mark("alone", "rectangle", { groupId: "g2", style: { width: 1 } }),
      mark("free", "rectangle", { style: { width: 1 } }),
    ]);
    expect(document.groups).toEqual([{ id: "g1", sheetId: sheet.id, members: ["one", "two"].map((id) => ({ kind: "shape", id: `field-mark-${id}` })) }]);
    expect(["one", "two", "free"].map((id) => shape(id).locked)).toEqual([true, undefined, undefined]);
    const sent = sentOn(document, sheet) as { id?: string; groupId?: string; locked?: boolean }[];
    expect(sent.map(({ id, groupId, locked }) => [id, groupId, locked])).toEqual([
      ["field-mark-one", "g1", true], ["field-mark-two", "g1", undefined], ["field-mark-alone", undefined, undefined], ["field-mark-free", undefined, undefined],
    ]);
  });

  it("draws a mark that runs off its page at its own slant, not bent to the page's edge", async () => {
    const { shape, sheet } = await land([mark("off", "line", { points: [{ x: 0, y: 0.9 }, { x: 1, y: 1 }], bleed: [{ x: 0, y: 0.9 }, { x: 1.2, y: 1.2 }], style: { width: 1 } })]);
    const { xIn, yIn, widthIn, heightIn } = sheet.viewport.underlay!.placement;
    const { geom } = shape("off");
    if (geom.kind !== "line") throw new Error("not a line");
    expect([geom.b.xIn, geom.b.yIn]).toEqual([expect.closeTo(xIn + 1.2 * widthIn, 5), expect.closeTo(yIn + 1.2 * heightIn, 5)]);
  });

  it("brings Survey's sticky note in as a Note, with or without words", async () => {
    const { shape, plan } = await land([
      mark("sticky", "text", { points: [box[0]], box, color: "#000000", text: "Ask the owner", style: { fontSize: 12, opacity: 1, sticky: "#FFD43B" } }),
      mark("blank", "text", { points: [box[0]], box, color: "#000000", style: { fontSize: 12, sticky: "#74c0fc" } }),
    ]);
    expect(shape("sticky")).toMatchObject({ sticky: true, note: "Ask the owner", geom: { kind: "rectangle" }, fill: { kind: "solid", color: "#ffd43b" } });
    expect(shape("blank")).toMatchObject({ sticky: true, fill: { kind: "solid", color: "#74c0fc" } });
    expect(shape("blank").note).toBeUndefined();
    expect(plan.notes.join(" ")).not.toContain("left it out");
  });

  it("says in one note a page what it can't draw", async () => {
    const { plan, shape } = await land([mark("a", "counter"), mark("b", "counter"), mark("c", "image"), mark("d", "rectangle")]);
    expect(plan.notes.filter((note) => /mark|draw/.test(note))).toEqual(["Plot can't draw 2 counter pins and 1 picture on B01, so they stay in Walkthru."]);
    expect(shape("d")).toBeDefined();
  });
});
