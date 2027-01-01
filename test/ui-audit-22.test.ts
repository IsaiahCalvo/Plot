import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawShapes } from "../src/document/print-shapes.ts";
import { parseShape, type Shape } from "../src/document/shapes.ts";
import { pt11Of } from "../src/document/paper-tokens.ts";
import { DEFAULT_TEXT_SIZE_PT, textRegular } from "../src/document/text-size.ts";
import { renderTextLayerHtml } from "../src/sheet/draw-ui.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";
import "../src/document/tag-bubble.ts";
import { paperTagsFor, sheetBubbleIn, shownDevices, taggedDevices, tagSizePt } from "../src/document/print-devices.ts";
import { wallColumnsOnSheet, wallSheetItems } from "../src/document/wall-fields/sheets.ts";
import { WALL_MAX_SCALE } from "../src/document/wall-fields/layout.ts";
import { leftFeedLabel } from "../src/document/riser/riser-draw-links.ts";
import { widthU } from "../src/document/riser/riser-bands.ts";
import { U } from "../src/document/riser/riser-geom.ts";

/**
 * UI audit 22, round 21's Left 2 to 5: G02's rack words reach Schneider's
 * sizes, long plan tags keep the Sheet's type in a slightly larger ring, a
 * Text box reads its size in paper inches, and a plan note is set regular.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const shapes = (doc: PlotDocument): readonly Shape[] => findSheet(doc, S)!.shapes;
const job = (): PlotDocument => apply(createProject({ name: "Notes" }), { type: "createSheet", section: "B", buildingFloor: 1 });
const faces = (doc: PlotDocument): string[] => {
  const page = new PdfPageBuilder();
  drawShapes(page, findSheet(doc, S)!);
  return [...page.build().operators.matchAll(/\/(F[12]) [\d.]+ Tf/g)].map((m) => m[1]!);
};

describe("plan notes are set regular", () => {
  it("sets a tool's Text box and Callout regular, and keeps old boxes and closet tags bold", () => {
    let doc = apply(job(), { type: "drawText", sheetId: S, origin: P(2, 2), widthIn: 4, text: "New note", sizePt: DEFAULT_TEXT_SIZE_PT });
    doc = apply(doc, { type: "drawCallout", sheetId: S, tip: P(1, 1), origin: P(2, 4), widthIn: 4, text: "New callout", sizePt: DEFAULT_TEXT_SIZE_PT });
    doc = apply(doc, { type: "drawText", sheetId: S, origin: P(2, 6), widthIn: 4, text: "Old note" });
    const [note, callout, old] = shapes(doc);
    expect(textRegular(note!.geom as never)).toBe(true);
    expect(textRegular(callout!.geom as never)).toBe(true);
    expect(textRegular(old!.geom as never)).toBe(false);
    expect(faces(doc)).toEqual(["F1", "F1", "F2"]);
    const html = renderTextLayerHtml({ sheet: findSheet(doc, S)!, selection: { kind: "none" } as never, pxPerIn: 96 });
    expect(html.match(/data-weight="regular"/g)?.length).toBe(2);
    // Saved and opened again, it stays regular.
    expect(textRegular(parseShape(JSON.parse(JSON.stringify(note))).geom as never)).toBe(true);
    const tag = parseShape({ id: "t", layerId: "shapes", stroke: { weightIn: 0.01, dash: [], color: "#000000" }, geom: { kind: "text", origin: P(1, 1), widthIn: 1, heightIn: 0.4, text: "MDF (120)", sizePt: 14, align: "center" } });
    expect(textRegular(tag.geom as never)).toBe(false);
  });

  it("wraps a regular note by the regular face's widths, so it needs fewer lines", () => {
    const text = "Mount each device at the height its typical detail shows, unless noted otherwise.";
    const doc = apply(job(), { type: "drawText", sheetId: S, origin: P(2, 2), widthIn: 2.2, text, sizePt: DEFAULT_TEXT_SIZE_PT }, { type: "drawText", sheetId: S, origin: P(2, 5), widthIn: 2.2, text: `${text}`, sizePt: DEFAULT_TEXT_SIZE_PT, align: "center" } as Action);
    const [regular, bold] = shapes(doc);
    expect(regular!.geom.kind === "text" && bold!.geom.kind === "text" && regular!.geom.heightIn <= bold!.geom.heightIn).toBe(true);
  });
});

let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 60_000);

describe("a picked Text box reads paper inches", () => {
  it("shows Width and Height in inches on a scaled plan, like X and Y", () => {
    const sheetId = allSheets(school).find((s) => s.id === "B1")!.id;
    let doc = apply(school, { type: "drawText", sheetId, origin: P(6, 6), widthIn: 3, text: "Note", sizePt: DEFAULT_TEXT_SIZE_PT });
    const id = findSheet(doc, sheetId)!.shapes.at(-1)!.id;
    doc = { ...doc, selection: { kind: "pick", sheetId, items: [{ kind: "shape", id }] } } as PlotDocument;
    const html = renderSelectionSectionHtml({ document: doc, sheet: findSheet(doc, sheetId)!, tool: "select" });
    expect(html).toMatch(/data-pp-edit="shape-w"[^>]*value="3"/);
    expect(html).not.toMatch(/data-pp-edit="shape-w"[^>]*data-pp-scale/);
    expect(html).not.toMatch(/\d+'-/);
  });
});

describe("every plan bubble on a Sheet is one size", () => {
  // Isaiah, 2026-10-20: "some tags are bigger than others". A long tag sets its words smaller instead of growing its ring.
  it("draws every ring at the Sheet's size and fits long words inside it", () => {
    const sheet = allSheets(school).find((s) => s.id === "B1")!;
    // A door's contact and closet gear print bare (tagsOnPlan): only tagged Devices have a ring.
    const devices = taggedDevices(school, shownDevices(school, sheet));
    const ring = sheetBubbleIn(school, devices)!;
    const tags = paperTagsFor(school, sheet);
    expect(tags.size).toBe(devices.length);
    for (const device of devices) {
      const box = tags.get(device.id)!.box;
      expect(box.right - box.left).toBeCloseTo(ring, 6);
    }
  });
});

describe("G02's rack prints at Schneider's sizes", () => {
  it("draws the rack at full size beside a tall wall, its unit numbers at 5.04 pt", () => {
    const sheet = allSheets(school).find((s) => s.id === "G2")!;
    const view = viewportBoxInches(sheet);
    const cols = wallColumnsOnSheet(school as never, sheet);
    expect(cols.map((c) => c.kind)).toEqual(["wall", "rack"]);
    const items = wallSheetItems(school as never, sheet, view.w, view.h).flatMap((i) => (i.kind === "generated" ? [i] : []));
    const rack = items.find((i) => i.typicalId === cols[1]!.id)!;
    expect(rack.scale).toBeCloseTo(WALL_MAX_SCALE, 6);
    const units = rack.column.drawing.prims.filter((p) => p.t === "text" && p.tag === "ru");
    // #709 marks the units on both rails of the 18U rack (#843): 36 labels, 18 a rail.
    expect(units.length).toBe(36);
    const xs = units.flatMap((u) => (u.t === "text" ? [u.x] : []));
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    expect(xs.filter((x) => x < mid).length).toBe(18);
    expect(xs.filter((x) => x > mid).length).toBe(18);
    for (const u of units) if (u.t === "text") expect(pt11Of(u.size * rack.scale)).toBeCloseTo(5.04, 2);
  });
});

describe("the Project window", () => {
  it("lays its sections out in two columns, with no hole beside a short one", () => {
    const css = readFileSync("src/styles/right-rail.css", "utf8");
    expect(css).toMatch(/\.rw-body > \[data-project-window\] \{\s*columns: 2 300px;/);
    expect(css).toMatch(/\[data-project-window\] \.pp-sect \{\s*break-inside: avoid;/);
  });
});

describe("the riser keeps a closet's feed count inside its box", () => {
  it("breaks a count too long for the room at its commas, each line inside the box", () => {
    const u = { k: 1, w: 1000, h: 1000, x: (v: number) => v, pt: (v: number) => v } as never;
    const trace = { kind: "closet", id: "c" } as never;
    const boxX = 100;
    const tx = boxX + widthU("(21) A1", true) + U.codeGap + 6;
    const words = leftFeedLabel(u, tx, 50, "(3) A7, (21) A1", boxX, trace).flatMap((item) => (item.kind === "text" ? [item] : []));
    expect(words.map((w) => w.text)).toEqual(["(21) A1", "(3) A7,"]);
    for (const w of words) expect(tx - U.codeGap - widthU(w.text, true)).toBeGreaterThanOrEqual(boxX);
    // With room for it all, one line, as before.
    expect(leftFeedLabel(u, tx + 200, 50, "(3) A7, (21) A1", boxX, trace).filter((item) => item.kind === "text")).toHaveLength(1);
  });
});
