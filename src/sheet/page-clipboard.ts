import type { PlotAction, PlotDocument, SectionLetter } from "../document/model.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { canDetach } from "../document/recipes/detach.ts";
import { drawingNumber, findSheet, type Sheet } from "../document/sheet.ts";
import { nextFreeSheetId, sheetIdAfter, sheetMoveRefusal } from "../document/sheet-actions.ts";
import { moveSheetTo, sectionOfSheet, sheetHost } from "./sheet-manage.ts";

/**
 * Cut, Copy and Paste for a whole Page, in the Page menu, as Survey's
 * pageMenuItems.js has them (KAL-1001). Cut only marks the Page: it stays where
 * it is until Paste moves it. A pasted copy brings its Blocks with new tags.
 */
type Clip = { readonly how: "cut" | "copy"; readonly sheetId: string; readonly document: PlotDocument };

let clip: Clip | null = null;

/** Why a Page can't be cut, or null. */
export function cutRefusal(sheet: Sheet): string | null {
  return sheetMoveRefusal(sheet);
}

/** Why a Page can't be copied, or null. */
export function copyRefusal(sheet: Sheet): string | null {
  if (sheet.generated && canDetach(sheet)) return null;
  if (sheet.generated || isPatchingSheet(sheet) || sheetMoveRefusal(sheet)) return "Plot draws this Page from the job, so it can't be copied";
  return null;
}

/** The Page on the clipboard as the job has it now, or null once it is gone or another job is open. */
export function clippedPage(document: PlotDocument): { readonly how: "cut" | "copy"; readonly sheet: Sheet } | null {
  if (!clip || clip.document.project.id !== document.project.id) return null;
  const id = sheetIdAfter(clip.document, document, clip.sheetId);
  const sheet = id ? findSheet(document, id) : undefined;
  return sheet ? { how: clip.how, sheet } : null;
}

export function clipPage(how: "cut" | "copy", sheetId: string): void {
  const host = sheetHost.peek();
  const document = host?.document();
  if (!host || !document || !findSheet(document, sheetId)) return;
  clip = { how, sheetId, document };
  host.say(how === "cut" ? `Cut ${drawingNumber(sheetId)}. Paste it above or below a Page.` : `Copied ${drawingNumber(sheetId)}. Paste it above or below a Page.`);
}

/** True when Paste on this Page would do something. */
export function canPastePage(document: PlotDocument, sheetId: string): boolean {
  const held = clippedPage(document);
  return Boolean(held) && !(held!.how === "cut" && held!.sheet.id === sheetId);
}

/** The steps that put a copy of `sheet` at a place, and the id the copy is made with. */
export function pasteCopySteps(document: PlotDocument, sheet: Sheet, letter: SectionLetter, index: number): { readonly actions: PlotAction[]; readonly id: string } | null {
  const from = sectionOfSheet(document, sheet.id);
  if (!from) return null;
  const id = nextFreeSheetId(document.sections, from.letter);
  const copy: PlotAction = sheet.generated
    ? { type: "duplicatePage", sheetId: sheet.id }
    : { type: "duplicateSheet", sheetId: sheet.id, buildingFloor: sheet.buildingFloor, bringDevices: true };
  return { actions: [copy, { type: "moveSheet", sheetId: id, section: letter, index }], id };
}

export function pastePage(sheetId: string, side: "above" | "below"): void {
  const host = sheetHost.peek();
  const document = host?.document();
  const held = document ? clippedPage(document) : null;
  const where = document ? sectionOfSheet(document, sheetId) : null;
  if (!host || !document || !held || !where || !canPastePage(document, sheetId)) return;
  const kept = document.sections.find((section) => section.letter === where.letter)!.sheets.filter((one) => held.how === "copy" || one.id !== held.sheet.id);
  const index = kept.findIndex((one) => one.id === sheetId) + (side === "below" ? 1 : 0);
  if (held.how === "cut") {
    clip = null;
    moveSheetTo(held.sheet.id, where.letter, index);
    return;
  }
  const steps = pasteCopySteps(document, held.sheet, where.letter, index);
  if (!steps) return;
  const number = drawingNumber(held.sheet.id);
  host.run(steps.actions, `Paste Page ${number}`, `Pasted a copy of ${number}`, steps.id);
}
