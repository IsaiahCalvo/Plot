import { defaultFrontMatter, frontOf, type FrontMatter } from "./front-matter.ts";
import { applyAction, type PlotDocument } from "./model.ts";
import { emptySelection } from "./notes.ts";
import { emptyScheduleCopies } from "./schedule.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Job templates (Rayon's Templates tab, Sep '26): a job saved as a starting
 * point for the next one. It keeps how a job is set up and drops what belongs
 * to one site:
 *
 * - Kept: every Page with its paper, title block and Layout, Keynote and
 *   General Notes frames, Layers and Layer sets, the Template (Categories and
 *   Blocks), Typicals, cable codes, Legend abbreviations, and the job's settings
 *   (symbols, tags, paper, schedules, mounting heights, licenses).
 * - Dropped: Blocks placed on the plans, cable runs, closets and the riser,
 *   placed floor plans, everything drawn on a floor plan Page, revisions and
 *   issues, site photos, the site, address, job number and Survey link.
 *
 * Annotations on Pages that are not floor plans (a standard detail drawn by
 * hand) stay: they are not about one site.
 *
 * The screen says "job template", since "Template" alone means the Blocks
 * panel (CONTEXT.md). Templates live in their own folder in the jobs root.
 */

export const JOB_TEMPLATES_FOLDER = "Plot Job Templates";

function frontFor(front: FrontMatter): FrontMatter {
  return {
    ...defaultFrontMatter(),
    abbreviations: front.abbreviations,
    abbreviationsHidden: front.abbreviationsHidden,
    ...(front.abbreviationOrder ? { abbreviationOrder: front.abbreviationOrder } : {}),
    combineLegendAndList: front.combineLegendAndList,
  };
}

function sheetFor(sheet: Sheet, projectName: string): Sheet {
  const plan = sheet.kind === "plan";
  const { building: _b, wing: _w, suitePage: _s, suiteKey: _sk, fieldMarks: _fm, fieldSentAt: _fs, importedFloorLabel: _fl, floorAreas: _f, keyPlanOwn: _k, pathways: _p, enlargedPlans: _e, ownSite: _o, layerIsolation: _l, ...rest } = sheet;
  const { stamp: _stamp, ...titleBlock } = sheet.titleBlock;
  return {
    ...rest,
    titleBlock: { ...titleBlock, projectName, site: "", address: "", forRecord: false, revisions: [] },
    viewport: { drawingScale: sheet.viewport.underlay ? null : sheet.viewport.drawingScale, underlay: null },
    markers: plan ? [] : sheet.markers,
    shapes: plan ? [] : sheet.shapes,
  };
}

/** The job as a job template named `name`. The result is a whole PLT that opens like any job. */
export function jobTemplateFrom(document: PlotDocument, input: { name: string; now?: Date }): PlotDocument {
  const named = applyAction({ document, action: { type: "renameProject", name: input.name }, now: input.now });
  const name = named.project.name;
  const time = (input.now ?? new Date()).toISOString();
  const sections = named.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => sheetFor(sheet, name)) }));
  const shapeIds = new Set(sections.flatMap((section) => section.sheets.flatMap((sheet) => sheet.shapes.map((shape) => shape.id))));
  const {
    viewportViews: _vv, tagCounters: _tc, closets: _cl, equipment: _eq, cableRuns: _cr, closetFloorRules: _fr, photos: _ph, wallPhotos: _wp,
    issues: _is, riser: _ri, bomItems: _bi, cellNotes: _cn, overrides: _ov, lockedSources: _ls, fireAlarmTieIn: _fa, licenseEdits: _le, walks: _wk, fieldRemoved: _fd, fieldGone: _fg, pastSheetKeys: _pk, activity: _ac,
    ...kept
  } = named;
  return {
    ...kept,
    project: { id: crypto.randomUUID(), name, createdAt: time, updatedAt: time },
    sections,
    devices: [],
    // A group is kept only when every member is still there (Annotations on a Page that is not a floor plan).
    groups: named.groups.filter((group) => group.members.every((member) => member.kind === "shape" && shapeIds.has(member.id))),
    selection: emptySelection(),
    scheduleView: null,
    scheduleCopies: emptyScheduleCopies(),
    lastOpenSheetId: null,
    front: frontFor(frontOf(named)),
  };
}

/**
 * A new job from a job template: its own id and dates, the Project name on
 * every title block, and the Systems and job number asked in New Project.
 */
export function jobFromTemplate(template: PlotDocument, input: { name: string; systemsDescription?: string; jobNumber?: string; now?: Date }): PlotDocument {
  const fresh = jobTemplateFrom(template, { name: input.name, now: input.now });
  let doc = fresh;
  const systems = input.systemsDescription?.trim() ?? "";
  if (systems) {
    doc = {
      ...doc,
      sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => ({ ...sheet, titleBlock: { ...sheet.titleBlock, systemsDescription: systems } })) })),
    };
  }
  const jobNumber = input.jobNumber?.trim() ?? "";
  return jobNumber ? { ...doc, front: { ...frontOf(doc), jobNumber } } : doc;
}
