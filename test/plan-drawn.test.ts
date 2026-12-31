import { expect, it } from "vitest";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import type { Shape } from "../src/document/shapes.ts";
import { withSheets } from "../src/document/recipes/page-state.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** KAL-1055: Survey keeps a crew's own plan on top while nothing drawn on Plot's plan changed. The Sheet's number and "Sheet N of M" don't count. */
const page = (document: PlotDocument) => allSheets(document).find((one) => one.suitePage)!;
const drawn = (document: PlotDocument) => {
  const sheets = allSheets(document);
  const out = kvjobPackage(document, sheets.map((sheet) => ({ title: `${drawingNumber(sheet.id)} ${sheet.name}`, widthPt: 2592, heightPt: 1728 })), "2026-12-31T00:00:00.000Z");
  return out.pages.find((one) => one.source.nativeId === page(document).id)!.plan!.drawn;
};
const onPage = (document: PlotDocument, change: (sheet: ReturnType<typeof page>) => ReturnType<typeof page>) => withSheets(document, (sheet) => (sheet.suitePage ? change(sheet) : sheet));

it("stays the same while only the title block, the Devices and the marks change", async () => {
  const mark = { kind: "markup", id: "m1", pageId: "P1", shape: "line", points: [{ x: 0.1, y: 0.1 }, { x: 0.3, y: 0.3 }], color: "#ff0000" };
  const { document } = await landed(createProject({ name: "Drawn" }), await walkOf({ pages: [{ id: "page-1", title: "Plan" }], nodes: [{ id: "c1", tag: "Cam", category: "Camera", x: 0.2, y: 0.3 }], marks: [mark] }));
  const was = drawn(document);
  expect(was).toMatch(/^[0-9a-z]+\.[0-9a-z]+$/);
  expect(drawn(parsePlot(serializePlot(document)))).toBe(was);
  const added = applyAction({ document, action: { type: "createSheet", section: "B", name: "Attic" } });
  expect(drawn(added)).toBe(was);
  expect(drawn(applyAction({ document, action: { type: "editTitleBlockField", sheetId: page(document).id, edit: { field: "drawingTitle", value: "Second Floor" } } }))).toBe(was);
  expect(drawn({ ...document, devices: [] })).toBe(was);
  expect(drawn(onPage(document, (sheet) => ({ ...sheet, shapes: [] })))).toBe(was);
});

it("changes with the plan, how it sits, and what the designer draws on it", async () => {
  const { document } = await landed(createProject({ name: "Drawn" }), await walkOf({ pages: [{ id: "page-1", title: "Plan" }], nodes: [] }));
  const under = page(document).viewport.underlay!;
  const with_ = (underlay: object) => onPage(document, (sheet) => ({ ...sheet, viewport: { ...sheet.viewport, underlay: { ...under, ...underlay } } }));
  const shape = { id: "s1", layerId: "layer-walls", geom: { kind: "line", points: [{ xIn: 1, yIn: 1 }, { xIn: 2, yIn: 2 }] } } as unknown as Shape;
  const all = [
    document,
    with_({ source: { ...under.source, bytesBase64: `${under.source.bytesBase64}AAAA` } }),
    with_({ source: { ...under.source, page: 2 } }),
    with_({ placement: { ...under.placement, xIn: under.placement.xIn + 1 } }),
    with_({ layersOff: ["A-FURN"] }),
    onPage(document, (sheet) => ({ ...sheet, shapes: [shape] })),
  ].map(drawn);
  expect(new Set(all).size).toBe(all.length);
});

it("a notes box the app moves out of the way by itself is no change, and one the designer put somewhere is", async () => {
  const { document } = await landed(createProject({ name: "Drawn" }), await walkOf({ pages: [{ id: "page-1", title: "Plan" }], nodes: [] }));
  const notes = { layerId: "layer-notes", widthIn: 4, heightIn: 1, notes: [] };
  const at = (xIn: number, placed: boolean) => drawn(onPage(document, (sheet) => ({ ...sheet, notes: { ...notes, xIn, yIn: 3, heightIn: placed ? 1 : xIn, placed } })));
  expect(at(4, false)).toBe(at(9, false));
  expect(at(4, true)).not.toBe(at(9, true));
});
