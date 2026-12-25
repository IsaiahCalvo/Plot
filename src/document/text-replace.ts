import type { Device } from "./device.ts";
import { cleanDimensionWords } from "./dimension.ts";
import { deviceField, withDeviceField, type DeviceFieldKey } from "./device.ts";
import { isLayerLocked } from "./layers.ts";
import { editNoteOn } from "./notes.ts";
import { fitNotesFrame } from "./notes-fit.ts";
import { fitTextGeom } from "./print-text.ts";
import type { Shape } from "./shapes.ts";
import type { PlotDocument } from "./model.ts";
import { allSheets, type Sheet } from "./sheet.ts";
import { swapText, type ReplaceOptions } from "./text-replace-match.ts";

export type { ReplaceOptions } from "./text-replace-match.ts";

/**
 * Find and replace words across the job (AutoCAD's FIND with Replace). Words a
 * person typed: Text boxes, Callouts, a Dimension's words, Keynotes, and a
 * Device's free text fields. Never a Device's Tag (renumber has its own rules)
 * and never the floor plan picture. Pure: the action is `replaceText` in model.ts.
 */

/** A Device's free text fields Replace may change. */
export const REPLACE_DEVICE_FIELDS = ["description", "location", "model", "door", "hardware"] as const;
export type ReplaceDeviceField = (typeof REPLACE_DEVICE_FIELDS)[number];

const DEVICE_FIELD_WORD: Readonly<Record<ReplaceDeviceField, string>> = {
  description: "Description", location: "Location", model: "Model", door: "Door", hardware: "Hardware",
};

export type ReplaceIn = "text" | "callout" | "dimension" | "keynote" | "device";

export type ReplaceHit = {
  /** Stable for the same job: `shape:<page>:<shape>`, `note:<page>:<note>`, `device:<device>:<field>`. */
  readonly id: string;
  readonly in: ReplaceIn;
  /** The Page it is on; null for a Device not placed on a plan yet. */
  readonly sheetId: string | null;
  readonly shapeId?: string;
  readonly noteId?: string;
  readonly deviceId?: string;
  readonly field?: ReplaceDeviceField;
  /** What a list shows: "Text box", "Callout", "Dimension", "Keynote 3", "C-1-01 Location". */
  readonly label: string;
  readonly before: string;
  readonly after: string;
  /** How many times the words are in it. */
  readonly count: number;
  /** A Text box or Callout left with no words: it is deleted, as the desk deletes an emptied one. */
  readonly empties?: true;
  /** On a Layer locked on its Page: listed, never changed. */
  readonly locked?: true;
};

export type ReplaceQuery = { readonly find: string; readonly with: string } & ReplaceOptions;

/** A keynote's live page number, `{sheet:riser}` (note-refs-live.ts). */
const LIVE_REF = /\{sheets?:[^{}\n]{1,80}\}/g;
/** A Dimension's stand-in for its measured length. */
const LENGTH_MARK = /<>/g;

/** What a replace leaves alone in each kind of text, so a preview marks the same words the replace changes. */
export function replaceGuard(kind: ReplaceIn): RegExp | undefined {
  return kind === "keynote" ? LIVE_REF : kind === "dimension" ? LENGTH_MARK : undefined;
}

function sheetHits(sheet: Sheet, query: ReplaceQuery): ReplaceHit[] {
  const out: ReplaceHit[] = [];
  const locked = (layerId: string): { locked?: true } => (isLayerLocked(sheet.layerStates, layerId) ? { locked: true } : {});
  for (const shape of sheet.shapes) {
    const geom = shape.geom;
    if (geom.kind === "text" || geom.kind === "callout") {
      const swap = swapText(geom.text, query.find, query.with, query);
      if (swap.count === 0) continue;
      // Trimmed, as a Text box typed on the desk is (draw.ts editShapeTextOn).
      const after = swap.text.trim();
      const empties = after === "" ? { empties: true as const } : {};
      out.push({ id: `shape:${sheet.id}:${shape.id}`, in: geom.kind, sheetId: sheet.id, shapeId: shape.id, label: geom.kind === "text" ? "Text box" : "Callout", before: geom.text, after, count: swap.count, ...empties, ...locked(shape.layerId) });
    } else if (geom.kind === "dimension" && geom.words) {
      const swap = swapText(geom.words, query.find, query.with, query, LENGTH_MARK);
      if (swap.count === 0) continue;
      out.push({ id: `shape:${sheet.id}:${shape.id}`, in: "dimension", sheetId: sheet.id, shapeId: shape.id, label: "Dimension", before: geom.words, after: cleanDimensionWords(swap.text) ?? "", count: swap.count, ...locked(shape.layerId) });
    }
  }
  for (const note of sheet.notes?.notes ?? []) {
    const swap = swapText(note.text, query.find, query.with, query, LIVE_REF);
    if (swap.count === 0) continue;
    out.push({ id: `note:${sheet.id}:${note.id}`, in: "keynote", sheetId: sheet.id, noteId: note.id, label: `Keynote ${note.number}`, before: note.text, after: swap.text, count: swap.count, ...locked(sheet.notes!.layerId) });
  }
  return out;
}

export function deviceText(device: Device, field: ReplaceDeviceField): string {
  return field === "description" ? device.description : deviceField(device, field as DeviceFieldKey);
}

function deviceHits(devices: readonly Device[], query: ReplaceQuery): ReplaceHit[] {
  const out: ReplaceHit[] = [];
  for (const device of devices) {
    const sheetId = device.placement.kind === "placed" ? device.placement.sheetId : null;
    for (const field of REPLACE_DEVICE_FIELDS) {
      const before = deviceText(device, field);
      const swap = swapText(before, query.find, query.with, query);
      if (swap.count === 0) continue;
      const after = field === "description" ? swap.text : swap.text.trim();
      out.push({ id: `device:${device.id}:${field}`, in: "device", sheetId, deviceId: device.id, field, label: `${device.name} ${DEVICE_FIELD_WORD[field]}`, before, after, count: swap.count });
    }
  }
  return out;
}

/**
 * Every place the words are, Page by Page in set order, then the Devices. An empty
 * find finds nothing. A hit whose text would not change is left out.
 */
export function findReplaceHits(document: Pick<PlotDocument, "sections" | "devices">, query: ReplaceQuery): ReplaceHit[] {
  if (typeof query.find !== "string" || query.find.length === 0) return [];
  const hits = [...allSheets(document).flatMap((sheet) => sheetHits(sheet, query)), ...deviceHits(document.devices, query)];
  return hits.filter((hit) => hit.after !== hit.before);
}

/** The hits a replace changes: every unlocked one, or only those named by id. */
export function hitsToReplace(hits: readonly ReplaceHit[], hitIds?: readonly string[]): ReplaceHit[] {
  const want = hitIds ? new Set(hitIds) : null;
  return hits.filter((hit) => !hit.locked && (!want || want.has(hit.id)));
}

/** How many replacements a step makes: the number in "Replace 'X' with 'Y' (N)". */
export function replaceCount(hits: readonly ReplaceHit[]): number {
  return hits.reduce((sum, hit) => sum + hit.count, 0);
}

export type ReplaceResult = {
  readonly sections: PlotDocument["sections"];
  readonly devices: readonly Device[];
  /** The hits it changed. Empty: nothing changed, and `sections` and `devices` are the ones it was given. */
  readonly done: readonly ReplaceHit[];
};

/** The longest words a Text box or Callout holds (draw.ts). */
const SHAPE_TEXT_MAX = 2000;

function replaceOnSheet(sheet: Sheet, hits: readonly ReplaceHit[]): Sheet {
  const byShape = new Map(hits.filter((hit) => hit.shapeId).map((hit) => [hit.shapeId!, hit]));
  const byNote = new Map(hits.filter((hit) => hit.noteId).map((hit) => [hit.noteId!, hit]));
  let next = sheet;
  if (byShape.size > 0) {
    const shapes = sheet.shapes.flatMap((shape): Shape[] => {
      const hit = byShape.get(shape.id);
      if (!hit) return [shape];
      const geom = shape.geom;
      if (geom.kind === "text" || geom.kind === "callout") {
        if (hit.empties) return [];
        if (hit.after.length > SHAPE_TEXT_MAX) throw new Error(`That makes a ${hit.label} on ${sheet.id} too long. Keep it under ${SHAPE_TEXT_MAX} letters.`);
        return [{ ...shape, geom: fitTextGeom({ ...geom, text: hit.after }) }];
      }
      if (geom.kind === "dimension") {
        const { words: _was, ...rest } = geom;
        return [{ ...shape, geom: hit.after ? { ...rest, words: hit.after } : rest }];
      }
      return [shape];
    });
    next = { ...next, shapes };
  }
  if (byNote.size > 0 && next.notes) {
    for (const hit of byNote.values()) next = editNoteOn(next, { noteId: hit.noteId!, text: hit.after });
    next = fitNotesFrame(next);
  }
  return next;
}

function replaceOnDevices(devices: readonly Device[], hits: readonly ReplaceHit[]): readonly Device[] {
  const byDevice = new Map<string, ReplaceHit[]>();
  for (const hit of hits) if (hit.deviceId) byDevice.set(hit.deviceId, [...(byDevice.get(hit.deviceId) ?? []), hit]);
  if (byDevice.size === 0) return devices;
  return devices.map((device) =>
    (byDevice.get(device.id) ?? []).reduce<Device>(
      (current, hit) => (hit.field === "description" ? { ...current, description: hit.after } : withDeviceField(current, hit.field as DeviceFieldKey, hit.after)),
      device,
    ),
  );
}

/**
 * Replaces the words in every unlocked hit, or only in the hits named by id, worked
 * out afresh from this document so a stale list can never write old words back.
 */
export function replaceTextOn(document: Pick<PlotDocument, "sections" | "devices">, query: ReplaceQuery, hitIds?: readonly string[]): ReplaceResult {
  const done = hitsToReplace(findReplaceHits(document, query), hitIds);
  if (done.length === 0) return { sections: document.sections, devices: document.devices, done };
  const bySheet = new Map<string, ReplaceHit[]>();
  for (const hit of done) if (hit.in !== "device" && hit.sheetId) bySheet.set(hit.sheetId, [...(bySheet.get(hit.sheetId) ?? []), hit]);
  const sections = document.sections.map((section) =>
    section.sheets.some((sheet) => bySheet.has(sheet.id))
      ? { ...section, sheets: section.sheets.map((sheet) => (bySheet.has(sheet.id) ? replaceOnSheet(sheet, bySheet.get(sheet.id)!) : sheet)) }
      : section,
  );
  return { sections, devices: replaceOnDevices(document.devices, done), done };
}

/** The step's name in the undo list: "Replace 'CAT6' with 'CAT 6A' (12)". */
export function replaceStepName(find: string, replaceWith: string, count: number): string {
  const cut = (words: string): string => (words.length > 24 ? `${words.slice(0, 23)}…` : words);
  return `Replace '${cut(find)}' with '${cut(replaceWith)}' (${count})`;
}
