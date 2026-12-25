import type { PickItem } from "./select.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Show only these, Hide these, Show all again (AutoCAD's ISOLATEOBJECTS,
 * HIDEOBJECTS, UNISOLATEOBJECTS), the rules. A look at the desk, never the
 * job: nothing here is saved in the .plt, printed or undone. Each Page keeps
 * one set of hidden things; Show only these hides what is on the Page now and
 * not picked, so a Shape he draws after it still shows, as in AutoCAD.
 */

export type ObjectView = {
  readonly sheetId: string;
  /** `kind:id` of every hidden Shape, Device and Pathway. */
  readonly hidden: ReadonlySet<string>;
};

/** The kinds this view can hide: the things he picks and works on. */
export type ObjectKind = "shape" | "device" | "pathway";

type PlacedLike = { readonly id: string; readonly placement: { readonly kind: string; readonly sheetId?: string } };

export function objectKey(item: { readonly kind: string; readonly id: string }): string {
  return `${item.kind}:${item.id}`;
}

function hideable(item: PickItem): boolean {
  return item.kind === "shape" || item.kind === "device" || item.kind === "pathway";
}

/** Every Shape, Device and Pathway on the Page, as picks. */
export function pageObjects(sheet: Pick<Sheet, "id" | "shapes" | "pathways">, devices: readonly PlacedLike[]): PickItem[] {
  return [
    ...sheet.shapes.map((shape) => ({ kind: "shape" as const, id: shape.id })),
    ...devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id).map((device) => ({ kind: "device" as const, id: device.id })),
    ...(sheet.pathways ?? []).map((pathway) => ({ kind: "pathway" as const, id: pathway.id })),
  ];
}

function viewOf(sheetId: string, hidden: ReadonlySet<string>): ObjectView | null {
  return hidden.size === 0 ? null : { sheetId, hidden };
}

/** Show only these: everything else on the Page hides, on top of what was hidden already. */
export function showOnly(view: ObjectView | null, sheetId: string, everything: readonly PickItem[], pick: readonly PickItem[]): ObjectView | null {
  const keep = new Set(pick.filter(hideable).map(objectKey));
  if (keep.size === 0) return view;
  const hidden = new Set(view?.sheetId === sheetId ? view.hidden : []);
  for (const item of everything) {
    const key = objectKey(item);
    if (!keep.has(key)) hidden.add(key);
  }
  return viewOf(sheetId, hidden);
}

/** Hide these: the pick hides, on top of what was hidden already. */
export function hideThese(view: ObjectView | null, sheetId: string, pick: readonly PickItem[]): ObjectView | null {
  const hidden = new Set(view?.sheetId === sheetId ? view.hidden : []);
  for (const item of pick) if (hideable(item)) hidden.add(objectKey(item));
  return viewOf(sheetId, hidden);
}

export function isObjectHidden(view: ObjectView | null, sheetId: string, item: { readonly kind: string; readonly id: string }): boolean {
  return view !== null && view.sheetId === sheetId && view.hidden.has(objectKey(item));
}

/** "Showing 6 of 214": what shows of what is on the Page now (a deleted thing counts nowhere). */
export function shownCount(view: ObjectView | null, sheetId: string, everything: readonly PickItem[]): { shown: number; total: number } {
  const total = everything.length;
  const hidden = everything.filter((item) => isObjectHidden(view, sheetId, item)).length;
  return { shown: total - hidden, total };
}

/** The Page with its hidden Shapes and Pathways left out, for the desk to draw, pick and snap. */
export function sheetWithoutHidden<S extends Pick<Sheet, "id" | "shapes" | "pathways">>(view: ObjectView | null, sheet: S): S {
  if (!view || view.sheetId !== sheet.id) return sheet;
  const shapes = sheet.shapes.filter((shape) => !view.hidden.has(objectKey({ kind: "shape", id: shape.id })));
  const pathways = sheet.pathways?.filter((pathway) => !view.hidden.has(objectKey({ kind: "pathway", id: pathway.id })));
  return { ...sheet, shapes, ...(pathways ? { pathways } : {}) };
}

/** The job's Devices with the Page's hidden ones left out. */
export function devicesWithoutHidden<D extends { readonly id: string }>(view: ObjectView | null, sheetId: string, devices: readonly D[]): readonly D[] {
  if (!view || view.sheetId !== sheetId) return devices;
  return devices.filter((device) => !view.hidden.has(objectKey({ kind: "device", id: device.id })));
}
