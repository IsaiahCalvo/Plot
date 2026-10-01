import { CAMERAS, MOUNTS, type Product } from "../camera-catalog.ts";
import type { TypicalSpec } from "../types.ts";
import { CAMERA_N1 } from "./camera-n1.ts";
import { RC_N2, RC_N3, RC_O1, RC_P1, RC_P3, RC_P4, RC_Q2, RC_R1 } from "./camera-rock-center.ts";
import { COL_N2, COL_N3, COL_O2 } from "./camera-columbia.ts";

/**
 * EDC's camera typical library: the lines EDC sells (Verkada, i-PRO, Hanwha)
 * on Schneider's own construction. Each one is the closest Schneider detail
 * (its lifted scene, presets/camera-rock-center.ts and camera-columbia.ts)
 * with only the devices swapped: the camera, and a mount where the maker sells
 * its own, take the new product's crisp art in Schneider's device box, its key
 * words and its terminals. Walls, ceilings, conduit, boxes, callouts, notes and
 * the wiring column stay Schneider's. Family letters follow Schneider's camera
 * families: N domes, O elevator and split, P fisheye and panoramic, Q bullets,
 * R multi-sensor and dual-lens.
 */

const product = (key: string): Product => {
  const p = CAMERAS[key] ?? MOUNTS[key];
  if (!p) throw new Error(`No camera product "${key}"`);
  return p;
};

/** `base` with its parts swapped (part id to catalog key), renamed `code` / `title`. */
export function swapDevices(base: TypicalSpec, code: string, title: string, swaps: Record<string, string>, keys: Record<string, string> = {}): TypicalSpec {
  const spec: TypicalSpec = structuredClone(base);
  spec.code = code;
  spec.title = `Camera Type ${code}: ${title}`;
  for (const [id, key] of Object.entries(swaps)) {
    const part = spec.parts.find((p) => p.id === id);
    if (!part) throw new Error(`${base.code} has no part ${id}`);
    const p = product(key);
    part.productId = `${p.maker} ${p.model}`;
    part.keyText = keys[id] ?? `${p.maker}, ${p.what}, ${p.model}`;
    part.art = p.art;
    if (part.kind === "mountKit") part.label = p.what;
    else part.size = { w: p.size.w, h: part.size.h === part.size.w ? p.size.w : p.size.h, d: part.size.d === part.size.w ? p.size.w : p.size.h };
  }
  for (const [id, words] of Object.entries(keys)) if (!(id in swaps)) spec.parts.find((p) => p.id === id)!.keyText = words;
  spec.sceneSwap = Object.keys(swaps);
  return spec;
}

// N: domes.
export const EDC_N1 = swapDevices(CAMERA_N1, "N1", "Verkada Fixed Dome – Recessed or Surface Ceiling", { CAM: "CD43", MK: "ACC-MNT-REC-2" });
export const EDC_N2 = swapDevices(RC_N3, "N2", "Verkada Fixed Dome – Pendant", { CAM: "CD43" });
export const EDC_N3 = swapDevices(RC_N2, "N3", "Verkada Fixed Dome – Wall", { CAM: "CD43" });
export const EDC_N4 = swapDevices(RC_P3, "N4", "Verkada Outdoor Dome – Wall Arm", { CAM: "CD63-E", MK1: "ACC-MNT-PEND-1", MK2: "ACC-MNT-ARM-1" });
export const EDC_N5 = swapDevices(RC_P3, "N5", "Verkada Outdoor Dome – Corner", { CAM: "CD63-E", MK1: "ACC-MNT-ARM-1", MK2: "ACC-MNT-CORNER-1" });
export const EDC_N6 = swapDevices(COL_O2, "N6", "Verkada Outdoor Dome – Pole", { CAM: "CD63-E", MK1: "ACC-MNT-PEND-1", MK2: "ACC-MNT-ARM-1", MK3: "ACC-MNT-POLE-1" });
export const EDC_N7 = swapDevices(COL_N2, "N7", "Verkada Mini Dome – Surface Ceiling", { CAM: "CM42" });
export const EDC_N8 = swapDevices(RC_P1, "N8", "i-PRO Indoor Dome – Recessed Ceiling", { CAM: "WV-S22500-V3L", MK1: "WV-QEM500-W" });
export const EDC_N9 = swapDevices(RC_Q2, "N9", "i-PRO Outdoor Dome – Wall", { CAM: "WV-S25500-V3LN" });
export const EDC_N10 = swapDevices(COL_N3, "N10", "i-PRO Compact Dome – Exterior Wall", { CAM: "WV-S35402-F2L" });
export const EDC_N11 = swapDevices(RC_R1, "N11", "Hanwha Indoor Dome – Surface Ceiling", { CAM: "XND-C6083RV" });

// O: elevator and split cameras.
export const EDC_O1 = swapDevices(RC_O1, "O1", "Verkada Split Camera – Elevator Cab", { CAM: "CM42-S" }, { S2: "Verkada, Split Camera Main Unit, CM42-S" });

// P: fisheye and panoramic.
export const EDC_P1 = swapDevices(RC_R1, "P1", "Verkada Fisheye – Surface Ceiling", { CAM: "CF83-E" });
export const EDC_P2 = swapDevices(RC_P4, "P2", "i-PRO 360 Fisheye – Recessed Ceiling, Exterior", { CAM: "WV-S4556L", MK1: "WV-QEM500-W" });

// Q: bullets.
export const EDC_Q1 = swapDevices(RC_Q2, "Q1", "Verkada Bullet – Exterior Wall", { CAM: "CB53-E" });
export const EDC_Q2 = swapDevices(RC_Q2, "Q2", "i-PRO Outdoor Bullet – Exterior Wall", { CAM: "WV-S15500-V3LN" });

// R: multi-sensor and dual-lens.
export const EDC_R1 = swapDevices(RC_N3, "R1", "Verkada Multisensor – Pendant", { CAM: "CH53-E" });
export const EDC_R2 = swapDevices(RC_P3, "R2", "Verkada Dual-Sensor – Wall Arm", { CAM: "CY53-E", MK1: "ACC-MNT-PEND-1", MK2: "ACC-MNT-ARM-1" });
export const EDC_R3 = swapDevices(COL_O2, "R3", "i-PRO Multi-Sensor – Pole", { CAM: "WV-S8544L", MK2: "WV-QWL500-W", MK3: "WV-QPL500-W" });
export const EDC_R4 = swapDevices(RC_R1, "R4", "Hanwha Multi-Directional – Surface Ceiling", { CAM: "PNM-7000VD" });

/** The EDC library camera typicals. */
export const EDC_CAMERAS: TypicalSpec[] = [EDC_N1, EDC_N2, EDC_N3, EDC_N4, EDC_N5, EDC_N6, EDC_N7, EDC_N8, EDC_N9, EDC_N10, EDC_N11, EDC_O1, EDC_P1, EDC_P2, EDC_Q1, EDC_Q2, EDC_R1, EDC_R2, EDC_R3, EDC_R4];
