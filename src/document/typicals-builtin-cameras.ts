import { EDC_N1, EDC_N7, EDC_N14, EDC_N15, EDC_P1, EDC_Q1, EDC_Q4, EDC_R1, EDC_R2, EDC_R5, EDC_R6 } from "./typical-gen/presets/camera-library.ts";
import { EDC_N12, EDC_N13, EDC_Q3, EDC_S1, EDC_S2 } from "./typical-gen/presets/camera-pole-ptz-lpr.ts";
import { EDC_MOUNT_CAMERAS } from "./typical-gen/presets/camera-mounts.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { systemTypical } from "./typicals-builtin-systems.ts";
import type { Typical } from "./typicals.ts";

/**
 * EDC's Verkada cameras in the built-in library, one per Verkada camera Block
 * (2026-10-03): EDC mostly installs Verkada, so a dropped CD43 comes with its
 * dome detail, its key rows ("Verkada, Fixed Dome Camera, CD43") and its A1
 * cable, and nobody retypes the maker and model. Library ids say "vk" so they
 * never meet Schneider's Axis N1 (lib-camera-n1).
 */

/** The Block, its Verkada model, and the detail it takes. */
export const VERKADA_CAMERA_BLOCKS: readonly { readonly blockId: string; readonly model: string; readonly spec: TypicalSpec }[] = [
  { blockId: "block-vk-cd43", model: "CD43", spec: EDC_N1 },
  { blockId: "block-vk-cd53", model: "CD53", spec: EDC_N14 },
  { blockId: "block-vk-cd63", model: "CD63", spec: EDC_N15 },
  { blockId: "block-vk-cm42", model: "CM42", spec: EDC_N7 },
  { blockId: "block-vk-cb53", model: "CB53-E", spec: EDC_Q1 },
  { blockId: "block-vk-cb63", model: "CB63-E", spec: EDC_Q4 },
  { blockId: "block-vk-ch53", model: "CH53-E", spec: EDC_R1 },
  { blockId: "block-vk-ch63", model: "CH63-E", spec: EDC_R5 },
  { blockId: "block-vk-cy53", model: "CY53-E", spec: EDC_R2 },
  { blockId: "block-vk-cy63", model: "CY63-E", spec: EDC_R6 },
  { blockId: "block-vk-cp63", model: "CP63-E", spec: EDC_S2 },
  { blockId: "block-vk-cf83", model: "CF83-E", spec: EDC_P1 },
];

export function verkadaCameraLibraryId(spec: Pick<TypicalSpec, "code">): string {
  return `lib-camera-vk-${spec.code.toLowerCase()}`;
}

const SEC_N = "Reference to SEC-N series drawings for mounting type.";
export const PLAIN_SEC_N = "The N details show each way to mount the camera.";

function cameraTypical(spec: TypicalSpec): Typical {
  const base = systemTypical(spec, "camera", spec.title.replace(/^Camera Type \w+:\s*/, ""), ["Verkada", "Ditek", "Altronix"]);
  const id = verkadaCameraLibraryId(spec);
  // Plot's own words, not a Schneider copy: plain English, and EDC's camera label.
  const notes = base.notes.map((note) => (note === SEC_N ? PLAIN_SEC_N : note));
  return { ...base, id, library: { id, version: 1 }, notes, cableLabelRule: "C-yy-zz" };
}

/**
 * EDC's pole cameras (ruled 2026-10-02): a short copper pole (N12), a pole fed
 * by fiber through the NetWay switch (N13), the license plate camera (Q3) and
 * the PTZ on a pole (S1). No Block takes them by default; a site job gives
 * them by `--typical N12` or the Device card (bughunt 14).
 */
const POLE_CAMERAS: readonly TypicalSpec[] = [EDC_N12, EDC_N13, EDC_Q3, EDC_S1];

/**
 * The wall, corner and junction box mounts EDC buys for its outdoor Verkada
 * cameras (Davion plant, 2026-11-02): N16 CD43-E and N18 CD63-E on the L-bracket, R7 CY53-E on
 * its junction box, R8 CY53-E on a corner, R9 CH53-E on the large arm. No
 * Block takes them by default; a Device takes one by `--typical`.
 */
const MOUNT_CAMERAS: readonly TypicalSpec[] = EDC_MOUNT_CAMERAS;

export const BUILTIN_VERKADA_CAMERAS: readonly Typical[] = [...VERKADA_CAMERA_BLOCKS.map((item) => item.spec), ...POLE_CAMERAS, ...MOUNT_CAMERAS].map(cameraTypical);
