import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import type { CameraSpot } from "./camera-area.ts";
import { roomNumberOf } from "./camera-must-see.ts";
import type { PlanWord } from "./plan-places.ts";
import { paperInPerFt } from "./range-resolve.ts";
import { wordsShownOn } from "./plan-words-shown.ts";
import type { Sheet } from "./sheet.ts";
import { lensForModel } from "./typical-gen/camera-lens.ts";

/**
 * Domes at a vestibule or foyer that the job's indoor fisheye can take the place of (KAL-612 set 7 fixes 125). The school
 * bid hangs its fisheye (CM9) in the vestibules and foyers: job 03 (T101 to T105B) puts one within 7 ft of the name in 7
 * of its 9 vestibules and foyers (Vestibule B100, A100 twice, Vest. D108, Foyer B101, Foyer C100, the unit B vestibule),
 * a dome in 2. At the stairs the bid splits, so they keep the dome: job 04 (T106A to T107E) hangs a fisheye at 5 of its
 * lower stairs and a dome, a dual head or nothing at the rest, and job 03 hangs domes at its stairs and no fisheye. Its
 * other fisheyes go in small rooms Plot can't size from the plan's words (storage, conference rooms, concessions), left
 * to the designer (rule-evidence-audit.md).
 */

/** A vestibule's or foyer's name, as plans print it. */
const WAY_IN = /^(?:(?:main|front|rear|side|north|south|east|west|entry|entrance|lobby)\s+)?(?:vestibule|vest\.?|foyer)(?:\s+[a-z0-9-]+)?$/i;

/**
 * How near a dome stands to the name to be that room's camera, in feet: job 03's stand 1 to 5 ft from it. Job 04's domes
 * 10 and 11 ft off its D214 and D215 names hang in the corridor past the vestibule, where the bid hangs dual heads.
 */
export const SWAP_FT = 7;

export type FisheyeSwap = { readonly place: string; readonly at: { readonly xIn: number; readonly yIn: number }; readonly tag: string };

/**
 * For each vestibule or foyer the Sheet's plan names (inside its crop, on its side of a match line), the indoor dome (one
 * single lens, not a fisheye) that hangs in it: the nearest within SWAP_FT of the name.
 */
export function fisheyeSwaps(sheet: Sheet, cameras: readonly Device[], spots: readonly CameraSpot[], words: readonly PlanWord[], outdoor: (device: Device) => boolean): FisheyeSwap[] {
  const perFt = paperInPerFt(sheet);
  if (!perFt) return [];
  const products = new Map(spots.map((spot) => [spot.device.id, spot.product]));
  const domes = cameras.flatMap((device) => {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id || !isWork(device) || outdoor(device)) return [];
    return lensForModel(products.get(device.id) ?? "")?.layout === "single" ? [{ device, xIn: device.placement.xIn, yIn: device.placement.yIn }] : [];
  });
  if (domes.length === 0) return [];
  const used = new Set<string>();
  return wordsShownOn(sheet, words, domes).flatMap((word): FisheyeSwap[] => {
    const name = word.text.replace(/\s+/g, " ").trim();
    if (!WAY_IN.test(name) || !(word.x1 > word.x0)) return [];
    const at = { xIn: Math.round(((word.x0 + word.x1) / 2) * 100) / 100, yIn: Math.round(((word.y0 + word.y1) / 2) * 100) / 100 };
    const number = roomNumberOf(word, words);
    const ft = (one: (typeof domes)[number]) => Math.hypot(one.xIn - at.xIn, one.yIn - at.yIn) / perFt;
    const dome = domes.filter((one) => !used.has(one.device.id) && ft(one) <= SWAP_FT).sort((a, b) => ft(a) - ft(b))[0];
    if (!dome) return [];
    used.add(dome.device.id);
    return [{ place: number ? `${name} ${number.toUpperCase()}` : name, at, tag: dome.device.name }];
  });
}
