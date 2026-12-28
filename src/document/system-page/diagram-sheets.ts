import { symbolStyleOf } from "../plan-symbols.ts";
import { handWorkOf, refreshPage, type PageWant } from "../recipes/generated.ts";
import { reconcilePages } from "../recipes/reconcile.ts";
import { emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet, type TitleBlock } from "../sheet.ts";
import { EDC_ARCH_D_TEMPLATE } from "../template.ts";
import { diagramItems, type DiagramItem } from "./diagram-layout.ts";
import { diagramPages } from "./diagram-pages.ts";
import { buildDiagramModel, type DiagramHost, type DiagramModel } from "./diagram-model.ts";

/**
 * The System Diagram Sheet (Schneider's SE-011 SEC-D01) draws itself from the
 * job, as the riser does: one page (more when the bar can't hold every system), after the risers in Section C, where
 * SE-011 has it in the set (risers, system diagram, schedules). Plot owns the
 * drawing; the Sheet is his: its title block edits and the Shapes he adds stay
 * while the drawing follows the job. Detach turns the drawing into Shapes he
 * can move, Visio's way, and Plot then leaves it alone.
 */

export const DIAGRAM_SECTION = "C";
export const DIAGRAM_RECIPE = "systemDiagram";
const keyOf = (page: number): string => `systemDiagram:${page}`;

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };
export type DiagramSheetHost = DiagramHost & { readonly project: { readonly name: string } };

export function isSystemDiagramSheet(sheet: Pick<Sheet, "kind">): boolean {
  return sheet.kind === "diagram";
}

/** A system diagram he drew or seeded himself (system-diagram.ts): the job then has its diagram, and Plot adds no second one. */
function hasOwnDiagram(sections: readonly { readonly sheets: readonly Sheet[] }[]): boolean {
  return sections.some((section) => section.sheets.some((sheet) => !isSystemDiagramSheet(sheet) && !sheet.detachedFrom && /\bsystems? diagram\b/i.test(`${sheet.name} ${sheet.titleBlock.drawingTitle}`)));
}

let last: { key: readonly unknown[]; model: DiagramModel } | null = null;

/** The diagram's data, kept while the job's Devices and closets stand still. */
export function diagramModel(host: DiagramHost): DiagramModel {
  const key = [host.devices, host.stencil, host.typicals, host.cableTypes, host.closets, host.equipment, host.riser, host.lineSymbols, host.symbolStyles];
  if (last && last.key.every((item, index) => item === key[index])) return last.model;
  const model = buildDiagramModel(host);
  last = { key, model };
  return model;
}

const split = new WeakMap<DiagramModel, DiagramModel[]>();
const pageBox = viewportBoxInches({ template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE) } as Sheet);

/** The diagram's pages, split once per model (diagram-pages.ts). */
function pagesOf(model: DiagramModel): DiagramModel[] {
  let pages = split.get(model);
  if (!pages) split.set(model, (pages = diagramPages(model, pageBox.w, pageBox.h)));
  return pages;
}

export function diagramWants(host: DiagramHost): PageWant[] {
  if (hasOwnDiagram(host.sections)) return [];
  const model = diagramModel(host);
  // It follows the riser, as SEC-D01 follows SE-011's C sheets. A job with no riser (a few cameras on the owner's switch, a solar camera) still carries the page when its gear reports to a cloud service: the cameras, the LAN, the firewall and the cloud are then worth a page.
  if (model.cloud.length === 0 && !host.sections.some((section) => section.sheets.some((sheet) => sheet.kind === "riser"))) return [];
  if (model.above.length + model.below.length + model.apart.length === 0) return [];
  return pagesOf(model).map((_, index, all) => ({ recipe: DIAGRAM_RECIPE, key: keyOf(index + 1), title: all.length > 1 ? `${model.title} ${index + 1} of ${all.length}` : model.title }));
}

function makeDiagramSheet(id: string, title: string, projectName: string, titleFrom?: TitleBlock): Sheet {
  return {
    id,
    name: title,
    kind: "diagram",
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    titleBlock: withSetWideTitle(emptyTitleBlock({ projectName, drawingTitle: title, template: EDC_ARCH_D_TEMPLATE }), titleFrom),
    viewport: emptyViewport(),
    buildingFloor: 1,
    notes: null,
    sheetTable: null,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
  };
}

/** The Sections with Section C's System Diagram Sheet added, refreshed or dropped; the same array when nothing changed. */
export function withDiagramSheets<S extends SectionLike>(host: Omit<DiagramSheetHost, "sections"> & { readonly sections: readonly S[] }): readonly S[] {
  const section = host.sections.find((item) => item.letter === DIAGRAM_SECTION);
  if (!section) return host.sections;
  const wants = diagramWants(host as unknown as DiagramHost);
  if (wants.length === 0 && !section.sheets.some(isSystemDiagramSheet)) return host.sections;
  const titleFrom = titleSourceSheet(host)?.titleBlock;
  const sheets = reconcilePages(section, {
    wants,
    owns: isSystemDiagramSheet,
    make: (want, id, existing) => (existing ? refreshPage(existing, id, want) : { ...makeDiagramSheet(id, want.title, host.project.name, titleFrom), generated: want }),
  });
  if (!sheets) return host.sections;
  return host.sections.map((item) => (item === section ? ({ ...item, sheets } as S) : item));
}

/** The job without the page Plot draws, when it holds none of his work: his own diagram is about to take its place. */
export function withoutDiagramPage<D extends { readonly sections: readonly { readonly sheets: readonly Sheet[] }[] }>(document: D): D {
  const gone = (sheet: Sheet): boolean => isSystemDiagramSheet(sheet) && handWorkOf(sheet) === null;
  if (!document.sections.some((section) => section.sheets.some(gone))) return document;
  return { ...document, sections: document.sections.map((section) => (section.sheets.some(gone) ? { ...section, sheets: section.sheets.filter((sheet) => !gone(sheet)) } : section)) };
}

const cache = new WeakMap<Sheet, { key: readonly unknown[]; items: DiagramItem[] }>();

/** The part of the diagram this Sheet carries. */
export function diagramOnSheet(host: DiagramHost, sheet: Sheet): DiagramModel {
  const pages = pagesOf(diagramModel(host));
  return pages[Math.max(0, pages.findIndex((_, index) => keyOf(index + 1) === sheet.generated?.key))]!;
}

/** The items a System Diagram Sheet draws, for the desk and the Issue alike. */
export function diagramItemsForSheet(host: DiagramHost, sheet: Sheet): DiagramItem[] {
  if (!isSystemDiagramSheet(sheet)) return [];
  const model = diagramOnSheet(host, sheet);
  const box = viewportBoxInches(sheet);
  const key = [model, box.w, box.h];
  const hit = cache.get(sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.items;
  const items = diagramItems(model, symbolStyleOf(host), box.w, box.h);
  cache.set(sheet, { key, items });
  return items;
}
