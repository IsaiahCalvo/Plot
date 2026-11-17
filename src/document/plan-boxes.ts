import { canvasPt } from "./paper-tokens.ts";
import { text, widthOf, HEAVY, THIN, type FrontItem } from "./front-layout-kit.ts";
import { isDeviceHidden, isLayerHidden, LAYER_CAMERA_COUNTS, LAYER_REMOVED_TAGS } from "./layers.ts";
import { cameraClass, cameraCounts } from "./camera-counts.ts";
import { placePlanBox, type BoxIn } from "./plan-box-place.ts";
import { planLegend } from "./plan-legend.ts";
import type { FrontHost } from "./front-data.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The two boxes EDC's Visio sets print on a camera plan (KAL-685, Bellmawr design pages 1, 2 and 4):
 * - the camera count box down the right edge, below the notes: "(8) Existing Verkada Cams", then the heading
 *   "Proposed Camera Hardware" over pink rows, internal kinds, their new Cat6 runs, then external (camera-counts.ts);
 * - the Removed box down the left edge: the old tag of each camera set to Existing on that page, yellow for an
 *   internal camera, pink for an external one, in a heavy frame under a bold "Removed".
 * Each has its own Layer. Main view inches, drawn by FrontItems so the desk and the Issue match.
 */

export type PlanBox = { readonly layerId: string; readonly box: BoxIn; readonly items: readonly FrontItem[] };

const PAD = 0.12;
const ROW = 0.34;
const GAP = 0.08;
const HEAD_PT = canvasPt(11);
const ROW_PT = canvasPt(9);
/** EDC's rows: a light red fill in a thin frame. */
const PINK = { color: "#ff8a8a", alpha: 0.85 };
const YELLOW = { color: "#ffff00", alpha: 1 };

function rect(x: number, y: number, w: number, h: number, weight: number, fill?: { color: string; alpha: number }): FrontItem {
  return { kind: "ring", points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], weight, ...(fill ? { fill } : {}) };
}

const base = (pt: number): number => (pt / 72) * 0.35;

export function cameraCountsOn(sheet: Pick<Sheet, "kind" | "layerStates">): boolean {
  return sheet.kind === "plan" && !isLayerHidden(sheet.layerStates, LAYER_CAMERA_COUNTS);
}

export function removedTagsOn(sheet: Pick<Sheet, "kind" | "layerStates">): boolean {
  return sheet.kind === "plan" && !isLayerHidden(sheet.layerStates, LAYER_REMOVED_TAGS);
}

/** The camera count box, or null when its Layer is off or the plan has no cameras showing. */
export function cameraCountBox(host: FrontHost, sheet: Sheet, avoid: readonly BoxIn[]): PlanBox | null {
  if (!cameraCountsOn(sheet)) return null;
  const counts = cameraCounts(host, sheet);
  if (!counts || (!counts.existing && counts.proposed.length === 0)) return null;
  const words = (row: { label: string; count: number }): string => `(${row.count}) ${row.label}`;
  const heading = "Proposed Camera Hardware";
  const lines = [...(counts.existing ? [words(counts.existing)] : []), ...counts.proposed.map(words)];
  const w = Math.max(widthOf(heading, HEAD_PT, true), ...lines.map((line) => widthOf(line, ROW_PT, true))) + 2 * PAD;
  // EDC opens a wider gap where the internal rows end and the external ones start.
  const split = counts.proposed.findIndex((row) => row.label.startsWith("External"));
  const groupGap = split > 0 ? ROW / 2 : 0;
  const proposedH = counts.proposed.length ? ROW + counts.proposed.length * (ROW + GAP) + groupGap : 0;
  const h = (counts.existing ? ROW + GAP : 0) + proposedH;
  const box = placePlanBox(host, sheet, w, h, "right", avoid);
  const row = (y: number, value: string): FrontItem[] => [rect(box.x, y, w, ROW, THIN, PINK), text(box.x + PAD, y + ROW / 2 + base(ROW_PT), value, ROW_PT, true)];
  const items: FrontItem[] = [];
  let y = box.y;
  if (counts.existing) {
    items.push(...row(y, words(counts.existing)));
    y += ROW + GAP;
  }
  if (counts.proposed.length) {
    items.push(text(box.x + PAD, y + ROW / 2 + base(HEAD_PT), heading, HEAD_PT, true));
    y += ROW;
    counts.proposed.forEach((one, index) => {
      if (index === split && split > 0) y += groupGap;
      items.push(...row(y, words(one)));
      y += ROW + GAP;
    });
  }
  return { layerId: LAYER_CAMERA_COUNTS, box, items };
}

/** The old tags on this Sheet: each shown camera set to Existing that had one, in tag order. */
export function removedTags(host: FrontHost, sheet: Sheet): { tag: string; outdoor: boolean }[] {
  return host.devices
    .filter((device) => device.removedTag && device.status === "existing" && device.placement.kind === "placed" && device.placement.sheetId === sheet.id && !isDeviceHidden(sheet.layerStates, device))
    .map((device) => ({ tag: device.removedTag!, outdoor: cameraClass(host, device).outdoor }))
    .sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }));
}

/** The Removed box, or null when its Layer is off or no camera here lost its tag. */
export function removedTagsBox(host: FrontHost, sheet: Sheet, avoid: readonly BoxIn[]): PlanBox | null {
  if (!removedTagsOn(sheet)) return null;
  const tags = removedTags(host, sheet);
  if (tags.length === 0) return null;
  const tagW = Math.max(...tags.map((tag) => widthOf(tag.tag, ROW_PT, true))) + 2 * PAD;
  const w = Math.max(tagW + 2 * PAD, widthOf("Removed", HEAD_PT, true) + 2 * PAD);
  const frameTop = ROW;
  const h = frameTop + PAD + tags.length * (ROW + GAP) - GAP + PAD;
  const box = placePlanBox(host, sheet, w, h, "left", avoid);
  const items: FrontItem[] = [text(box.x + w / 2, box.y + ROW / 2 + base(HEAD_PT), "Removed", HEAD_PT, true, "middle"), rect(box.x, box.y + frameTop, w, h - frameTop, HEAVY)];
  tags.forEach((tag, index) => {
    const y = box.y + frameTop + PAD + index * (ROW + GAP);
    const x = box.x + (w - tagW) / 2;
    items.push(rect(x, y, tagW, ROW, THIN, tag.outdoor ? PINK : YELLOW), text(x + tagW / 2, y + ROW / 2 + base(ROW_PT), tag.tag, ROW_PT, true, "middle"));
  });
  return { layerId: LAYER_REMOVED_TAGS, box, items };
}

/** Both boxes for a plan Sheet, each kept off the plan legend and the other. */
export function planBoxes(host: FrontHost, sheet: Sheet): PlanBox[] {
  if (sheet.kind !== "plan") return [];
  const legend = planLegend(host, sheet)?.box;
  const avoid: BoxIn[] = legend ? [legend] : [];
  const counts = cameraCountBox(host, sheet, avoid);
  const removed = removedTagsBox(host, sheet, counts ? [...avoid, counts.box] : avoid);
  return [...(counts ? [counts] : []), ...(removed ? [removed] : [])];
}
