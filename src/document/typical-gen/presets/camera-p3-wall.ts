import type { TypicalSpec } from "../types.ts";
import { RC_P3 } from "./camera-rock-center.ts";
import { EDC_S2 } from "./camera-pole-ptz-lpr.ts";

/**
 * Rock Center P3 with its devices swapped, drawn as one joined stack (as S2):
 * the arm's plate on the stone wall's outer face (x 1.8125 in), the cap on
 * the arm's 1.5 in NPT end and the camera on the cap, at Verkada's sizes and
 * S2's scale. P3's white masks (54, 55, 59) would hide the new art; the patch
 * cord (99) enters the plate's back through the wall, as on S2. `box`: the
 * first part's box, its right edge on the wall face.
 */
export function onP3Wall(spec: TypicalSpec, parts: string[], move: NonNullable<TypicalSpec["sceneMove"]>, box: [number, number, number, number] = [1.0707, 1.071, 0.7418, 0.3352], more: Partial<TypicalSpec> = {}): TypicalSpec {
  return { ...spec, sceneStack: { parts, rot: 0, box }, sceneDrop: [54, 55, 59], scenePaths: { 99: EDC_S2.scenePaths![99]! }, sceneMove: move, ...more };
}

/** One key line's step on P3 (its key rows sit 0.1327 in apart). */
export const KEY_STEP = 0.1327;

/**
 * P3 with a third mount keyed: a corner mount takes a fifth key line and
 * bubble, copied from P3's own (N5, R8).
 */
export const P3_CORNER: TypicalSpec = { ...RC_P3, parts: [...RC_P3.parts, { ...RC_P3.parts.find((p) => p.id === "MK2")!, id: "MK3" }] };

/**
 * P3's scene items by what they draw: the key rows (bubble, words, number) for
 * the camera, the pendant (MK1), the arm (MK2) and the junction box, the
 * bubbles on the elevation, and the note lines under the key.
 */
export const P3_ITEMS = {
  keyCam: [5, 6, 7],
  keyMk1: [75, 76, 77],
  keyMk2: [78, 79, 80],
  keyJb: [88, 89, 90],
  bubbleCam: [57, 58],
  bubbleMk1: [81, 82],
  bubbleMk2: [83, 84],
  bubbleJb: [86, 87],
  notes: [91, 92, 93, 94],
} as const;

/**
 * P3 with one mount, not two (a camera on a bracket or a wall box): MK1 (the
 * pendant) goes from the parts, its key row and bubble go, and the rows and
 * bubbles after it are drawn again one number lower and one row higher, so
 * the key reads 1, 2, 3 with no gap. The notes move up with them. `mountBy`:
 * how far the mount's bubble (now "2") moves to sit on the new mount.
 */
export function p3OneMount(base: TypicalSpec, mountBy: [number, number]): Required<Pick<TypicalSpec, "parts" | "sceneDrop" | "sceneCopy">> & { notesUp: NonNullable<TypicalSpec["sceneMove"]>[number] } {
  const I = P3_ITEMS;
  return {
    parts: base.parts.filter((p) => p.id !== "MK1"),
    sceneDrop: [...I.keyMk1, ...I.bubbleMk1, ...I.keyMk2, ...I.keyJb, ...I.bubbleMk2, ...I.bubbleJb],
    sceneCopy: [
      { items: [...I.keyMk2], by: [0, -KEY_STEP], text: { 80: "2" }, bind: { 79: "key:MK2" } },
      { items: [...I.keyJb], by: [0, -KEY_STEP], text: { 90: "3" }, bind: { 89: "key:JB" } },
      { items: [...I.bubbleJb], by: [0, 0], text: { 87: "3" } },
      { items: [...I.bubbleMk2], by: mountBy, text: { 84: "2" } },
    ],
    notesUp: { items: [...I.notes], by: [0, -KEY_STEP] },
  };
}
