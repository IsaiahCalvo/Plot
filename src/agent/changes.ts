import type { PlotDocument } from "../document/model.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { typicalCode } from "../document/typicals.ts";
import { cableTagSnapshot, tagChangeText, tagChanges } from "../document/cable-tag-changes.ts";
import { deviceField } from "../document/device.ts";
import { keptWords } from "../document/generated-keep.ts";
import { SET_SCHEDULE_INFO } from "../document/set-schedules/index.ts";
import { setScheduleKindsOnSheet, setScheduleSheetsOf } from "../document/set-schedules/sheets.ts";
import { withBuilding } from "../document/closet-words.ts";

/**
 * What one step changed, by name: so an agent reads "added C-1-03, changed
 * A1" back from every command and knows the edit landed where it meant.
 */

export type Changes = {
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly changed: readonly string[];
  /** A page Plot no longer draws that held his notes, kept as a plain Sheet: "IDF 3 is gone. G06 had your notes, so Plot kept it as a plain Sheet." */
  readonly kept?: string;
  /** Cable tags a rename moved, so their labels get redone: "CR-D-01-01 is now CR-D-01-02 (CR-1-01)". */
  readonly tags?: readonly string[];
  /** A step that took Sheets away says what the set holds now: a `gear set` joined two wall layouts on one page and the set went from 16 pages to 15 with no word (hub, Manchester Phase 3). */
  readonly pages?: string;
  /** Where a removed Sheet's schedule went: "Camera Schedule (was N01) is on G01 now" (Mt Vernon gap 5: adding K2 removed N01 with no word). */
  readonly moved?: readonly string[];
};

/**
 * Changed in what it holds, not only a new object: undo and redo read the
 * step's document back from its journal file, so every record is a new
 * object and a reference check called the whole job changed (CLI-E2E).
 */
function differs(a: unknown, b: unknown): boolean {
  return a !== b && JSON.stringify(a) !== JSON.stringify(b);
}

type Named = { key: string; name: string; value: unknown };

function diff(before: readonly Named[], after: readonly Named[], out: { added: string[]; removed: string[]; changed: string[] }): void {
  const old = new Map(before.map((item) => [item.key, item]));
  const now = new Map(after.map((item) => [item.key, item]));
  for (const item of after) {
    const was = old.get(item.key);
    if (!was) out.added.push(item.name);
    else if (differs(was.value, item.value)) out.changed.push(item.name === was.name ? item.name : `${was.name} (now ${item.name})`);
  }
  for (const item of before) if (!now.has(item.key)) out.removed.push(item.name);
}

function cablesByDevice(document: PlotDocument): Named[] {
  const names = new Map(document.devices.map((device) => [device.id, device.name]));
  const runs = new Map<string, unknown[]>();
  for (const run of document.cableRuns ?? []) {
    const end = run.a as { kind: string; deviceId?: string };
    if (end.kind !== "device" || !end.deviceId || !names.has(end.deviceId)) continue;
    runs.set(end.deviceId, [...(runs.get(end.deviceId) ?? []), run]);
  }
  return [...runs].map(([deviceId, value]) => ({ key: `cables:${deviceId}`, name: `Cables of ${names.get(deviceId)}`, value }));
}

function things(document: PlotDocument): Named[][] {
  return [
    document.devices.map((device) => ({ key: `device:${device.id}`, name: `Device ${device.name}`, value: device })),
    allSheets(document).map((sheet) => ({ key: `sheet:${sheet.id}`, name: `Sheet ${drawingNumber(sheet.id)}`, value: sheet })),
    document.typicals.map((typical) => ({ key: `typical:${typical.id}`, name: `Typical ${typicalCode(typical)}`, value: typical })),
    document.cableTypes.map((type) => ({ key: `cable:${type.id}`, name: `Cable Type ${type.code}`, value: type })),
    document.layers.map((layer) => ({ key: `layer:${layer.id}`, name: `Layer ${layer.name}`, value: layer })),
    // The first v4 wave's own records, named as the drawing names them.
    (document.closets ?? []).map((closet) => ({ key: `closet:${closet.id}`, name: `Closet ${withBuilding(closet.name, closet.building ?? "")}`, value: closet })),
    (document.riser?.backbones ?? []).map((backbone) => ({ key: `backbone:${backbone.id}`, name: `Backbone ${closetWord(document, backbone.fromClosetId)} to ${closetWord(document, backbone.toClosetId)}`, value: backbone })),
    (document.issues ?? []).map((issue) => ({ key: `issue:${issue.id}`, name: `Revision ${issue.number}`, value: issue })),
    // A Device's cables: a port, a far end, a typed length or label changes the run, not the Device
    // (`device cable-port` replied with an empty list though it moved the port).
    cablesByDevice(document),
    // The Bill of Materials' loose items (`bom add` replied with an empty list though it added bi1: Beaufort, blind test 2 job 01).
    (document.bomItems ?? []).map((item) => ({ key: `bomItem:${item.id}`, name: `Other Item ${item.id}${item.partNumber.trim() ? ` (${item.partNumber.trim()})` : item.description.trim() ? ` (${item.description.trim()})` : ""}`, value: item })),
  ];
}

/** A rename: a Device's tag, number, floor or Door field, or a Typical's label rule. */
function renamed(before: PlotDocument, after: PlotDocument): boolean {
  const was = new Map(before.devices.map((device) => [device.id, device]));
  const doorOf = (device: PlotDocument["devices"][number]): string => deviceField(device, "door");
  const moved = after.devices.some((device) => {
    const old = was.get(device.id);
    return old !== undefined && (old.name !== device.name || old.sequence !== device.sequence || old.buildingFloor !== device.buildingFloor || doorOf(old) !== doorOf(device));
  });
  const rules = new Map(before.typicals.map((typical) => [typical.id, typical.cableLabelRule]));
  return moved || after.typicals.some((typical) => rules.has(typical.id) && rules.get(typical.id) !== typical.cableLabelRule);
}

/** The cable tags a rename changed, in words. */
function renamedTags(before: PlotDocument, after: PlotDocument): string[] {
  if (before === after || !renamed(before, after)) return [];
  return tagChanges(cableTagSnapshot(before), cableTagSnapshot(after), after.devices).map(tagChangeText);
}

function closetWord(document: PlotDocument, id: string): string {
  return document.closets?.find((closet) => closet.id === id)?.name ?? id;
}

export function changesBetween(before: PlotDocument, after: PlotDocument): Changes {
  const out = { added: [] as string[], removed: [] as string[], changed: [] as string[] };
  if (before === after) return out;
  const a = things(before);
  const b = things(after);
  a.forEach((list, index) => diff(list, b[index]!, out));
  // A Device that comes or goes brings or takes its cables: "Cables of C-1-01" says nothing "Device C-1-01" does not.
  for (const list of [out.added, out.removed]) {
    const devices = new Set(list.filter((name) => name.startsWith("Device ")).map((name) => name.slice("Device ".length)));
    for (let i = list.length - 1; i >= 0; i -= 1) if (list[i]!.startsWith("Cables of ") && devices.has(list[i]!.slice("Cables of ".length))) list.splice(i, 1);
  }
  if (differs(before.stencil, after.stencil)) out.changed.push("Stencil");
  if (differs(before.mountingHeights, after.mountingHeights)) out.changed.push("Mounting heights");
  if (differs(before.front, after.front)) out.changed.push("Front of the set");
  if (before.riser?.mainClosetId !== after.riser?.mainClosetId || differs(before.riser?.hiddenSystems, after.riser?.hiddenSystems) || differs(before.riser?.statuses, after.riser?.statuses)) out.changed.push("Riser");
  if (differs(before.closetFloorRules, after.closetFloorRules)) out.changed.push("Closet floor rules");
  if (differs(before.overrides, after.overrides)) out.changed.push("Your changes to pages Plot draws");
  if (before.project.name !== after.project.name) out.changed.push(`Project name (now ${after.project.name})`);
  const kept = keptWords(before, after);
  const tags = renamedTags(before, after);
  const was = allSheets(before).length;
  const now = allSheets(after).length;
  const pages = now < was && out.removed.some((name) => /^(?:Sheet|Page) /.test(name)) ? `The set has ${now} Sheets now. It had ${was}.` : "";
  const moved = movedSchedules(before, after);
  return { ...out, ...(kept ? { kept } : {}), ...(tags.length > 0 ? { tags } : {}), ...(pages ? { pages } : {}), ...(moved.length > 0 ? { moved } : {}) };
}

/** Each schedule a removed Sheet printed, and the Sheet it prints on now. */
function movedSchedules(before: PlotDocument, after: PlotDocument): string[] {
  const now = allSheets(after);
  const ids = new Set(now.map((sheet) => sheet.id));
  const out: string[] = [];
  for (const sheet of allSheets(before)) {
    if (ids.has(sheet.id)) continue;
    for (const kind of setScheduleKindsOnSheet(sheet)) {
      const on = setScheduleSheetsOf(now, kind).map((one) => drawingNumber(one.id));
      const what = `${SET_SCHEDULE_INFO[kind].title} (was ${drawingNumber(sheet.id)})`;
      const text = on.length > 0 ? `${what} is on ${on.join(", ")} now` : `${what} is no longer in the set`;
      if (!out.some((line) => line.startsWith(`${SET_SCHEDULE_INFO[kind].title} (`))) out.push(text);
    }
  }
  return out;
}
