import { describe, expect, it } from "vitest";
import { acceptActions, fieldSuggestions, type FieldPackage } from "../src/document/field-changes.ts";
import { markChangedHere } from "../src/document/field-mark-memory.ts";
import { applyActionsInOneSync, applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { kvjobPackage, withoutSentMarks } from "../src/document/kvjob.ts";
import { LAYER_PICTURES } from "../src/document/layers.ts";
import type { Shape } from "../src/document/shapes.ts";
import { landed, walkOf } from "./walk-kit.ts";

const page = (document: PlotDocument) => allSheets(document).find((sheet) => drawingNumber(sheet.id) === "B01")!;
const line = { kind: "markup", id: "m1", shape: "line", pageId: "B01", points: [{ x: 0.3, y: 0.3 }, { x: 0.35, y: 0.4 }], color: "#ff0000" };
const from = (document: PlotDocument, annotations: unknown[], more: object = {}): FieldPackage => ({
  sourceApp: "survey", job: { suiteJobId: document.project.id }, items: [], annotations,
  pages: [{ pageId: "B01", widthPt: 1224, heightPt: 792, source: { app: "plot", nativeId: page(document).id } }], ...more,
}) as unknown as FieldPackage;
const kinds = (document: PlotDocument, pkg: FieldPackage) => fieldSuggestions(document, pkg).suggestions.map((one) => one.kind);
const take = (document: PlotDocument, pkg: FieldPackage): PlotDocument => parsePlot(serializePlot(applyActionsInOneSync(document, acceptActions(document, fieldSuggestions(document, pkg).suggestions))));

describe("a red line the designer took and then deleted (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Red" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const taken = take(start, from(start, [line]));
  const deleted = parsePlot(serializePlot(applyAction({ document: taken, action: { type: "deleteShapes", sheetId: page(taken).id, shapeIds: [page(taken).shapes[0]!.id] } })));

  it("is not offered again when the field sends the same one", () => {
    expect(page(taken).shapes).toHaveLength(1);
    expect(kinds(deleted, from(deleted, [line]))).toEqual([]);
  });

  it("is offered when the field drew it anew since", () => {
    expect(kinds(deleted, from(deleted, [{ ...line, points: [{ x: 0.3, y: 0.3 }, { x: 0.5, y: 0.4 }] }]))).toEqual(["redline"]);
  });

  it("is offered when the field deleted it and put it back", () => {
    const gone = take(taken, from(taken, [], { inspectedMarkups: [{ pageId: "B01", id: "m1" }, { pageId: "B01", id: page(taken).shapes[0]!.id }] }));
    expect(page(gone).shapes).toHaveLength(0);
    expect(kinds(gone, from(gone, [line]))).toEqual(["redline"]);
  });

  it("is not offered when the field still has it as Plot sent it, with a box of its own size", () => {
    const resized = { ...line, points: [{ x: 0.3, y: 0.3 }, { x: 0.36, y: 0.42 }] };
    expect(kinds(deleted, from(deleted, [{ ...resized, untouched: true }]))).toEqual([]);
    // Survey's own id for a mark of the walk, and the walk's.
    expect(kinds(deleted, from(deleted, [{ ...resized, id: "s9", walkMarkId: "m1", untouched: true }]))).toEqual([]);
    expect(kinds(deleted, from(deleted, [{ ...resized, id: "s9", walkMarkId: "m1" }]))).toEqual(["redline"]);
    // One the designer never had here is still news.
    expect(kinds(deleted, from(deleted, [{ ...resized, id: "s9", walkMarkId: "m2", untouched: true }]))).toEqual(["redline"]);
  });
});

describe("words the field wrote with nothing drawn round them (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Words" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const box = (left: number, top: number) => [{ x: left, y: top }, { x: left + 0.14, y: top }, { x: left + 0.14, y: top + 0.04 }, { x: left, y: top + 0.04 }];
  const words = (padding: number, more: object = {}) => ({ kind: "markup", id: "t1", shape: "text", pageId: "B01", text: "Look here", color: "#ff0000", points: [{ x: 0.3, y: 0.3 }], box: box(0.3, 0.3), style: { opacity: 1, fontSize: 16, padding, ...more } });
  const spot = (document: PlotDocument) => { const { geom } = page(document).shapes[0]!; return geom.kind === "text" ? geom : null!; };
  const tight = spot(take(start, from(start, [words(0)])));

  it("sit where they sat, though Plot keeps words closer to the edge of their box", () => {
    const roomy = spot(take(start, from(start, [words(6)])));
    const [right, down] = [roomy.origin.xIn - tight.origin.xIn, roomy.origin.yIn - tight.origin.yIn];
    expect(right).toBeGreaterThan(0);
    expect(down).toBeCloseTo(right, 6);
    expect(tight.widthIn - roomy.widthIn).toBeCloseTo(right * 2, 6);
  });

  it("keep the box they have when it shows", () => {
    for (const drawn of [{ border: "#ff0000", borderWidth: 1 }, { fill: "#ffffcc" }]) expect(spot(take(start, from(start, [words(6, drawn)]))).origin).toEqual(tight.origin);
  });

  it("are not offered again as they were, and are when they move", () => {
    const taken = take(start, from(start, [words(6)]));
    expect(kinds(taken, from(taken, [words(6)]))).toEqual([]);
    expect(kinds(taken, from(taken, [{ ...words(6), points: [{ x: 0.4, y: 0.3 }], box: box(0.4, 0.3) }]))).toEqual(["redline-update"]);
    // Taken before Plot kept words where they sat: nothing to ask either.
    const older = take(start, from(start, [words(0)]));
    expect(kinds(older, from(older, [words(6)]))).toEqual([]);
  });
});

describe("words the field gave another look (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Look" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const box = (width: number) => [{ x: 0.3, y: 0.3 }, { x: 0.3 + width, y: 0.3 }, { x: 0.3 + width, y: 0.34 }, { x: 0.3, y: 0.34 }];
  const words = (style: object = {}, width = 0.14) => ({ kind: "markup", id: "t1", shape: "text", pageId: "B01", text: "Look here", color: "#ff0000", points: [{ x: 0.3, y: 0.3 }], box: box(width), style: { opacity: 1, fontSize: 16, padding: 6, ...style } });
  const taken = take(start, from(start, [words()]));
  const shape = (document: PlotDocument) => page(document).shapes[0]!;
  const after = (mark: object) => { const next = take(taken, from(taken, [mark])); expect(kinds(next, from(next, [mark]))).toEqual([]); return shape(next); };

  it("takes the new size, weight, side, border, Fill and width, once", () => {
    const usual = shape(taken).geom as { sizePt: number; widthIn: number };
    expect(after(words({ fontSize: 24 })).geom).toMatchObject({ sizePt: usual.sizePt * 1.5 });
    expect(after(words({ bold: true })).geom).not.toMatchObject({ weight: "regular" });
    expect(after(words({ align: "right" })).geom).toMatchObject({ align: "right" });
    expect(after(words({ border: "#ff0000", borderWidth: 1 })).geom).toMatchObject({ background: "outline" });
    expect(after(words({ fill: "#ffcc00" })).fill).toMatchObject({ kind: "solid", color: "#ffcc00" });
    expect((after(words({}, 0.2)).geom as typeof usual).widthIn).toBeGreaterThan(usual.widthIn);
  });

  it("says nothing about a mark that looks the same, and names one that doesn't", () => {
    expect(kinds(taken, from(taken, [words()]))).toEqual([]);
    const [offer] = fieldSuggestions(taken, from(taken, [words({ bold: true })])).suggestions;
    expect(offer!.words).toBe("Edit red line on B01: text, its look");
  });
});

describe("the ends, the bend and the bumps the field gave a line (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Ends" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const points = [{ x: 0.3, y: 0.3 }, { x: 0.5, y: 0.4 }];
  const arrow = (style: object = {}, at = points) => ({ kind: "markup", id: "a1", shape: "arrow", pageId: "B01", color: "#ff0000", points: at, style: { width: 2, opacity: 1, endHead: "solidTriangle", ...style } });
  const cloud = (level: number) => ({ kind: "markup", id: "q1", shape: "cloud", pageId: "B01", color: "#ff0000", points, style: { width: 2, opacity: 1, cloud: level } });
  const next = (was: object, now: object) => {
    const taken = take(start, from(start, [was]));
    expect(kinds(taken, from(taken, [was]))).toEqual([]);
    const after = take(taken, from(taken, [now]));
    expect(kinds(after, from(after, [now]))).toEqual([]);
    return page(after).shapes[0]!;
  };

  it("takes another end, a bend, and both off again", () => {
    expect(next(arrow(), arrow({ endHead: "openCircle" })).geom).toMatchObject({ kind: "arrow", heads: { endStyle: "circle" } });
    expect(next(arrow(), arrow({ midpoint: { x: 0.4, y: 0.25 } })).geom).toMatchObject({ kind: "arrow", curved: true, mid: { xIn: expect.any(Number) } });
    expect(next(arrow({ midpoint: { x: 0.4, y: 0.25 } }), arrow()).geom).toMatchObject({ mid: null });
    expect(next(arrow(), { ...arrow({ endHead: undefined }), shape: "line" }).geom).toMatchObject({ kind: "line" });
  });

  it("keeps the end and the bend when the line moves", () => {
    const style = { endHead: "openCircle", midpoint: { x: 0.4, y: 0.25 } };
    const moved = { endHead: "openCircle", midpoint: { x: 0.5, y: 0.25 } };
    expect(next(arrow(style), arrow(moved, points.map(({ x, y }) => ({ x: x + 0.1, y })))).geom).toMatchObject({ kind: "arrow", curved: true, heads: { endStyle: "circle" } });
  });

  it("takes bigger bumps on a cloud", () => {
    expect(next(cloud(2), cloud(4)).stroke.bumpIn).toBeCloseTo(2 * next(cloud(4), cloud(2)).stroke.bumpIn!, 2);
  });

  it("takes the true size of the bumps on a plan that was made bigger, and says it on the way out", () => {
    const sized = (cloudUnit: number) => ({ ...cloud(2), style: { ...cloud(2).style, cloudUnit } });
    const [usual, bigger] = [next(cloud(4), cloud(2)), next(cloud(2), sized(1.4))];
    expect(bigger.stroke.bumpIn! / usual.stroke.bumpIn!).toBeCloseTo(1.4, 2);
    const taken = take(start, from(start, [sized(1.4)]));
    const out = kvjobPackage(taken, allSheets(taken).map((sheet) => ({ title: `${drawingNumber(sheet.id)} Plan`, widthPt: 1224, heightPt: 792 })), "2026-12-30T00:00:00.000Z");
    const { cloud: level, cloudUnit } = (out.annotations as readonly { readonly style?: { readonly cloud?: number; readonly cloudUnit?: number } }[]).find((mark) => mark.style)!.style!;
    expect(level! * (cloudUnit ?? 1)).toBeCloseTo(2.8, 1);
  });
});

describe("a red line on its way back to the field (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Out" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const taken = take(start, from(start, [line]));

  it("counts as changed once the designer moves or recolors it", () => {
    const sheet = page(taken);
    const shape = sheet.shapes[0]!;
    expect(markChangedHere(sheet, shape)).toBe(false);
    expect(markChangedHere(sheet, { ...shape, stroke: { ...shape.stroke, color: "#0000ff" } })).toBe(true);
    expect(markChangedHere(sheet, { ...shape, geom: { ...shape.geom, a: { xIn: 0, yIn: 0 } } as typeof shape.geom })).toBe(true);
    // A look it can be given: a dash, a thickness, an opacity, a Fill, a bend, an end.
    for (const stroke of [{ dash: [0.1, 0.05] }, { weightIn: shape.stroke.weightIn * 2 }, { opacity: 0.4 }]) expect(markChangedHere(sheet, { ...shape, stroke: { ...shape.stroke, ...stroke } })).toBe(true);
    expect(markChangedHere(sheet, { ...shape, fill: { kind: "solid", color: "#ffcc00" } })).toBe(true);
    expect(markChangedHere(sheet, { ...shape, geom: { ...shape.geom, mid: { xIn: 3, yIn: 3 } } as typeof shape.geom })).toBe(true);
    expect(markChangedHere(sheet, { ...shape, geom: { ...shape.geom, heads: { start: false, end: true, endStyle: "circle" } } as typeof shape.geom })).toBe(true);
    // One kept before looks were kept has only its spot, color and words to go by.
    const { look: _look, ...older } = sheet.fieldMarks![shape.id]!;
    expect(markChangedHere({ ...sheet, fieldMarks: { [shape.id]: older } }, { ...shape, stroke: { ...shape.stroke, opacity: 0.4 } })).toBe(false);
    // One the designer drew has nothing to compare with.
    expect(markChangedHere(sheet, { ...shape, id: "s-new" })).toBe(false);
  });

  it("goes back as wide as it came, on a page that isn't the shape of the sheet", () => {
    const wide = { ...line, style: { width: 3, opacity: 1 } };
    const job = take(start, from(start, [wide]));
    const out = kvjobPackage(job, allSheets(job).map((sheet) => ({ title: `${drawingNumber(sheet.id)} Plan`, widthPt: 1224, heightPt: 792 })), "2026-12-30T00:00:00.000Z");
    expect((out.annotations as readonly { readonly style?: { readonly width?: number } }[]).find((mark) => mark.style)!.style!.width).toBeCloseTo(3, 2);
  });
});

describe("a mark the crew changed, taken here and changed here again (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Again" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const at = "2026-12-30T12:00:00.000Z";
  const crews = { ...line, color: "#00aa00", print: "crews-look" };
  const sent = (document: PlotDocument) => kvjobPackage(document, allSheets(document).map((sheet) => ({ title: `${drawingNumber(sheet.id)} Plan`, widthPt: 1224, heightPt: 792 })), at).annotations.filter((one: any) => one.shape === "line") as any[];
  const first = take(start, from(start, [line]));

  it("tells Survey which look it took, and still does after the designer's own change and a save", () => {
    expect(sent(first)[0].taken).toBeUndefined();
    const id = page(first).shapes[0]!.id;
    const taken = take(first, from(first, [{ ...crews, id }], { exportedAt: at }));
    expect(page(taken).shapes[0]!.stroke.color).toBe("#00aa00");
    expect(sent(taken)[0].taken).toEqual({ said: "crews-look", at });
    const moved = parsePlot(serializePlot(applyAction({ document: taken, action: { type: "moveShapes", sheetId: page(taken).id, shapeIds: [id], dxIn: 1, dyIn: 0 } })));
    expect(sent(moved)[0]).toMatchObject({ changedHere: true, taken: { said: "crews-look", at } });
  });

  it("tells it for a mark the crew drew too, and not when the file doesn't say its look or its time", () => {
    expect(sent(take(start, from(start, [crews], { exportedAt: at })))[0].taken).toEqual({ said: "crews-look", at });
    expect(sent(take(start, from(start, [crews])))[0].taken).toBeUndefined();
    expect(sent(take(start, from(start, [line], { exportedAt: at })))[0].taken).toBeUndefined();
  });
});

describe("a picture the walk placed on a plan (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Picture" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const bytesBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const picture = (id: string, turnDeg = 0) => ({ id, layerId: LAYER_PICTURES, stroke: { weightIn: 0.02, dash: [], color: "#d32f2f", opacity: 0.5 }, geom: { kind: "image", a: { xIn: 4, yIn: 3 }, b: { xIn: 6, yIn: 4 }, mimeType: "image/png", bytesBase64, widthPx: 40, heightPx: 20 }, ...(turnDeg ? { turnDeg } : {}) }) as Shape;
  const placed = applyAction({ document: start, action: { type: "addFieldMarks", sheetId: page(start).id, shapes: [picture("walks", 30)] } });
  // The designer's own picture is nobody's mark.
  const job: PlotDocument = { ...placed, sections: placed.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === page(placed).id ? { ...sheet, shapes: [...sheet.shapes, picture("designers")] } : sheet)) })) };
  const sent = (document: PlotDocument) => kvjobPackage(document, allSheets(document).map((sheet) => ({ title: `${drawingNumber(sheet.id)} Plan`, widthPt: 1224, heightPt: 792 })), "2026-12-30T00:00:00.000Z").annotations.filter((one: any) => one.shape === "image") as any[];

  it("goes out as a picture anyone can move, and is not printed on the page as well", () => {
    const [mark, ...more] = sent(job);
    expect(more).toEqual([]);
    expect(mark).toMatchObject({ id: "walks", image: { src: `data:image/png;base64,${bytesBase64}`, width: 40, height: 20 }, style: { opacity: 0.5 } });
    expect(mark.points).toHaveLength(4);
    expect(page(withoutSentMarks(job)).shapes.map((shape) => shape.id)).toEqual(["designers"]);
  });

  it("is offered when the crew moved, faded or deleted it, and not when it is where it was", () => {
    const [mark] = sent(job);
    const { image: _bytes, ...back } = mark;
    expect(kinds(job, from(job, [back]))).toEqual([]);
    expect(kinds(job, from(job, [{ ...back, untouched: true, points: back.points.map((point: any) => ({ ...point, x: point.x + 0.1 })) }]))).toEqual([]);
    const moved = { ...back, points: back.points.map((point: any) => ({ ...point, x: point.x + 0.1 })), style: { opacity: 1 } };
    const taken = page(take(job, from(job, [moved]))).shapes.find((shape) => shape.id === "walks")!;
    expect(taken.turnDeg).toBeCloseTo(30, 3);
    expect(taken.stroke.opacity).toBeUndefined();
    expect(taken.geom).toMatchObject({ kind: "image", bytesBase64 });
    expect(kinds(take(job, from(job, [moved])), from(job, [moved]))).toEqual([]);
    const gone = from(job, [], { inspectedMarkups: [{ pageId: "B01", id: "walks" }, { pageId: "B01", id: "designers" }] });
    expect(fieldSuggestions(job, gone).suggestions.map((one) => one.words)).toEqual(["Delete picture on B01"]);
    expect(page(take(job, gone)).shapes.map((shape) => shape.id)).toEqual(["designers"]);
  });
});

describe("ink the eraser cut in pieces is one mark (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Ink" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const box = (x: number, inset = 0) => [[x + inset, 0.2 + inset], [x + 0.1 - inset, 0.2 + inset], [x + 0.1 - inset, 0.4 - inset], [x + inset, 0.4 - inset]].map(([a, b]) => ({ x: a!, y: b! }));
  const piece = (id: string, x: number, rings = [box(x)]) => ({ kind: "markup", id, shape: "polygon", pageId: "B01", color: "#ff0000", points: rings[0], rings, style: { ink: true, fill: "#ff0000", width: 1, opacity: 1 } });
  const ink = [piece("i1", 0.1, [box(0.1), box(0.1, 0.03)]), piece("i1:outline:1", 0.4), piece("i1:outline:2", 0.7)];
  const taken = take(start, from(start, ink));
  const out = (job: PlotDocument) => kvjobPackage(job, allSheets(job).map((sheet) => ({ title: `${drawingNumber(sheet.id)} Plan`, widthPt: 1224, heightPt: 792 })), "2026-12-30T00:00:00.000Z").annotations.filter((mark) => "style" in mark && mark.style?.ink);

  it("comes in once, with its pieces and its hole, and goes out a piece at a time", () => {
    expect(page(taken).shapes).toHaveLength(1);
    expect(page(taken).shapes[0]!.geom).toMatchObject({ kind: "polyline", holes: [expect.any(Array), expect.any(Array), expect.any(Array)] });
    expect(out(taken).map((mark) => [String((mark as { id?: string }).id).replace(/^.*i1/, ""), (mark as { rings?: unknown[] }).rings?.length])).toEqual([["", 2], [":outline:1", 1], [":outline:2", 1]]);
  });

  it("asks once when the crew moved or deleted it, and takes every piece", () => {
    const by = (marks: typeof ink) => marks.map((mark) => { const rings = mark.rings.map((ring) => ring.map(({ x, y }) => ({ x: x + 0.05, y }))); return { ...mark, rings, points: rings[0] }; });
    expect(kinds(taken, from(taken, ink))).toEqual([]);
    expect(kinds(taken, from(taken, by(ink)))).toEqual(["redline-update"]);
    const moved = take(taken, from(taken, by(ink)));
    const lefts = (job: PlotDocument) => { const { points, holes } = page(job).shapes[0]!.geom as unknown as { points: { xIn: number }[]; holes: { xIn: number }[][] }; return [points, ...holes].map((ring) => Math.min(...ring.map(({ xIn }) => xIn))); };
    const steps = lefts(moved).map((x, index) => x - lefts(taken)[index]!);
    expect(steps).toHaveLength(4);
    for (const step of steps) expect(step).toBeCloseTo(steps[0]!, 3);
    expect(steps[0]).toBeGreaterThan(0.1);
  });

  it("is a line again in one step when the crew undoes the eraser", () => {
    const whole = [{ kind: "markup", id: "i1", shape: "pen", pageId: "B01", color: "#ff0000", points: [{ x: 0.1, y: 0.2 }, { x: 0.4, y: 0.3 }, { x: 0.8, y: 0.2 }], style: { width: 3, opacity: 1 } }];
    expect(kinds(taken, from(taken, whole))).toEqual(["redline-update"]);
    const undone = take(taken, from(taken, whole));
    expect(page(undone).shapes).toHaveLength(1);
    expect(page(undone).shapes[0]!.geom.kind).toBe("pen");
    expect(page(undone).shapes[0]!.fill).toBeUndefined();
    expect(kinds(undone, from(undone, whole))).toEqual([]);
  });
});

describe("a red line the field changed in one way and the designer in another (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Both" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const taken = take(start, from(start, [line]));
  const id = page(taken).shapes[0]!.id;
  const blue = applyAction({ document: taken, action: { type: "setShapeStroke", sheetId: page(taken).id, shapeId: id, stroke: { color: "#0000ff" } } });
  const moved = { ...line, id, points: [{ x: 0.4, y: 0.3 }, { x: 0.45, y: 0.4 }], print: "moved", takenSeen: "" };
  const at = (document: PlotDocument) => { const [shape] = page(document).shapes; const geom = shape!.geom as { a: { xIn: number } }; return [shape!.stroke.color, geom.a.xIn > (page(taken).shapes[0]!.geom as { a: { xIn: number } }).a.xIn + 0.5]; };

  it("moves and keeps the designer's color, and the job file still says it was changed here", () => {
    const after = take(blue, from(blue, [{ ...moved, changedParts: ["spot"] }], { exportedAt: "2026-12-31T00:00:00Z" }));
    expect(at(after)).toEqual(["#0000ff", true]);
    expect(markChangedHere(page(after), page(after).shapes[0]!)).toBe(true);
  });

  it("takes the whole mark from a Survey that doesn't say which part changed", () => {
    expect(at(take(blue, from(blue, [moved])))).toEqual(["#ff0000", true]);
  });
});

describe("a sticky note the field placed (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Notes" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const box = (left: number) => [{ x: left, y: 0.3 }, { x: left + 0.02, y: 0.3 }, { x: left + 0.02, y: 0.33 }, { x: left, y: 0.33 }];
  const note = (text: string, sticky = "#74c0fc", left = 0.3, more: object = {}) => ({ kind: "markup", id: "n1", shape: "text", pageId: "B01", text, color: "#000000", points: [box(left)[0]], box: box(left), style: { fontSize: 12, opacity: 1, sticky }, ...more });
  const taken = take(start, from(start, [note("Door swings in")]));
  const [first] = page(taken).shapes;
  const paper = (shape: Shape) => (shape.fill?.kind === "solid" ? shape.fill.color : null);
  const wide = (shape: Shape) => (shape.geom as { a: { xIn: number } }).a.xIn;

  it("lands as a Note with its words and paper, and is no news the second time", () => {
    expect([first!.sticky, first!.note, paper(first!)?.toLowerCase()]).toEqual([true, "Door swings in", "#74c0fc"]);
    expect(kinds(taken, from(taken, [{ ...note("Door swings in"), id: first!.id }]))).toEqual([]);
  });

  it("takes new words, paper and spot from the field", () => {
    const [after] = page(take(taken, from(taken, [{ ...note("Door is locked", "#f783ac", 0.4), id: first!.id }]))).shapes;
    expect([after!.note, paper(after!)?.toLowerCase(), wide(after!) > wide(first!)]).toEqual(["Door is locked", "#f783ac", true]);
  });

  it("goes out in the job file as the field's own note, and is not printed on the page as well", () => {
    const pages = allSheets(taken).map((sheet) => ({ title: `${drawingNumber(sheet.id)} Plan`, widthPt: 1224, heightPt: 792 }));
    const { annotations } = kvjobPackage(taken, pages, "2026-12-31T00:00:00.000Z") as unknown as { annotations: { id: string; shape: string; text?: string; style?: { sticky?: string } }[] };
    const out = annotations.find((one) => one.id === first!.id)!;
    expect([out.shape, out.text, out.style?.sticky?.toLowerCase()]).toEqual(["text", "Door swings in", "#74c0fc"]);
    expect(page(withoutSentMarks(taken)).shapes).toHaveLength(0);
  });

  it("turns a square an older Survey sent into the Note it was", () => {
    const old = take(start, from(start, [{ ...note(""), shape: "rectangle", points: box(0.3), box: undefined, style: { opacity: 1 } }]));
    const [square] = page(old).shapes;
    expect(square!.sticky).toBeUndefined();
    const [after] = page(take(old, from(old, [{ ...note("Door swings in"), id: square!.id }]))).shapes;
    expect([after!.sticky, after!.note]).toEqual([true, "Door swings in"]);
  });
});

describe("a red line the field told of, taken here, and changed on both sides after (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Parts" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const told = (print: string, more: object = {}) => ({ ...line, print, ...more });
  const at = (day: number) => ({ exportedAt: `2026-12-${day}T12:00:00.000Z` });
  const first = take(start, from(start, [told("w1~a.b.c")], at(10)));
  const shape = (document: PlotDocument) => page(document).shapes[0]!;
  const edit = (document: PlotDocument, change: (one: Shape) => Shape) => parsePlot(serializePlot({ ...document, sections: document.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === page(document).id ? { ...sheet, shapes: sheet.shapes.map(change) } : sheet)) })) } as PlotDocument));
  const recolored = edit(first, (one) => ({ ...one, stroke: { ...one.stroke, color: "#0000ff" } }));

  it("takes a move and keeps the color given here since, and still says it was changed here", () => {
    const moved = from(recolored, [told("w2~z.b.c", { points: [{ x: 0.4, y: 0.3 }, { x: 0.45, y: 0.4 }], takenSeen: "" })], at(11));
    const next = take(recolored, moved);
    expect(shape(next).stroke.color).toBe("#0000ff");
    expect(shape(next).geom).not.toEqual(shape(recolored).geom);
    expect(markChangedHere(page(next), shape(next))).toBe(true);
    // The same told once more is no news.
    expect(kinds(next, from(next, [told("w2~z.b.c", { points: [{ x: 0.4, y: 0.3 }, { x: 0.45, y: 0.4 }], takenSeen: "" })], at(12)))).toEqual([]);
  });

  it("takes a Note alone and still says its color was changed here", () => {
    expect(markChangedHere(page(recolored), shape(recolored))).toBe(true);
    const next = take(recolored, from(recolored, [told("w1~a.b.c", { note: "Crew note", changedFacts: ["note"], takenSeen: "" })], at(11)));
    expect(shape(next)).toMatchObject({ note: "Crew note", stroke: { color: "#0000ff" } });
    expect(markChangedHere(page(next), shape(next))).toBe(true);
    // The Note itself is not a change made here.
    const plain = take(first, from(first, [told("w1~a.b.c", { note: "Crew note", changedFacts: ["note"], takenSeen: "" })], at(11)));
    expect(markChangedHere(page(plain), shape(plain))).toBe(false);
  });

  it("remembers the Note it took beside a new look", () => {
    const next = take(recolored, from(recolored, [told("w2~z.b.c", { note: "Crew note", changedFacts: ["note"], points: [{ x: 0.4, y: 0.3 }, { x: 0.45, y: 0.4 }], takenSeen: "" })], at(11)));
    expect(page(next).fieldMarks![shape(next).id]!.facts).toMatchObject({ note: "Crew note", at: at(11).exportedAt });
  });
});
