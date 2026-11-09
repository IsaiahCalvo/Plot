import { deviceField, type Block, type Device } from "./device.ts";
import { isLayerHidden, LAYER_DORI } from "./layers.ts";
import { parseHeightIn } from "./systems/clock-heights.ts";
import { pageScaleOf } from "./scale.ts";
import type { Sheet } from "./sheet.ts";
import { findTypical, type Typical } from "./typicals.ts";
import { lensForProduct, type CameraLens } from "./typical-gen/camera-lens.ts";
import { resolveHeights } from "./typical-gen/heights.ts";
import { viewCone, type ConePoint, type ViewCone } from "./view-cone-geometry.ts";

/**
 * A camera Device's cone, found the way he already works: Device -> its
 * Typical -> the camera part in that Typical -> the lens. No per-Device
 * product picking. Height comes from the same part's mount height.
 */

export type CameraOptics =
  /** No Typical, or a Typical with no camera in it. Not a camera to Plot. */
  | { readonly kind: "none" }
  /** A camera Plot has no lens figures for. */
  | { readonly kind: "noLens"; readonly product: string }
  | { readonly kind: "lens"; readonly product: string; readonly lens: CameraLens; readonly heightM: number | null };

type Doc = {
  readonly typicals?: readonly Typical[];
  readonly stencil: { readonly blocks: readonly Block[] };
};

/** The Typical a Device follows: the one set on it, else its Block's default. */
export function deviceTypical(document: Doc, device: Device): Typical | null {
  const typicals = document.typicals ?? [];
  const link = device.typical;
  if (link && link.kind === "ref") return findTypical(typicals, link.typicalId) ?? null;
  if (link) return null;
  const block = document.stencil.blocks.find((item) => item.id === device.blockId);
  return block?.defaultTypicalId ? (findTypical(typicals, block.defaultTypicalId) ?? null) : null;
}

const CAMERA_WORDS = /camera|dome|bullet|fisheye|sensor/i;
/** A mount, box or cover for a camera is not the camera. */
const MOUNT_WORDS = /mount|bracket|box|cap|cover|housing|kit|arm|adapter|plate/i;

/** The camera in a Typical: its wiring's camera part, else a key row that names a known camera. */
export function typicalCamera(typical: Typical): { product: string; heightM: number | null } | null {
  const spec = typical.wiring;
  const part = spec?.parts.find((item) => item.kind === "camera" || item.kind === "sensorUnit");
  if (spec && part) {
    let heightM: number | null = null;
    try {
      const aff = resolveHeights(spec).aff[part.id];
      heightM = aff !== undefined && aff > 0 ? aff * 0.0254 : null;
    } catch {
      heightM = null;
    }
    // The key prints on the detail: when he types a different camera into it
    // (Axis P3265-LV to Verkada CD52), the key's camera wins over the wiring's.
    const keyed = keyCamera(typical);
    const product = keyed && !typical.parts.some((row) => rowProduct(row) === part.productId.trim()) ? keyed : part.productId;
    return { product, heightM };
  }
  // A door is never a camera, even when a key row names a REX motion "sensor" with a part number.
  if (spec?.context.kind === "door") return null;
  const keyed = keyCamera(typical);
  return keyed ? { product: keyed, heightM: null } : null;
}

function rowProduct(row: Typical["parts"][number]): string {
  return `${row.maker} ${row.partNumber}`.trim();
}

/** The key row that names a camera: one Plot has a lens for, else one whose words say camera. */
function keyCamera(typical: Typical): string | null {
  const lensRow = typical.parts.find((row) => row.partNumber && lensForProduct(rowProduct(row)));
  if (lensRow) return rowProduct(lensRow);
  const named = typical.parts.find((row) => row.partNumber && CAMERA_WORDS.test(row.description) && !MOUNT_WORDS.test(row.description));
  return named ? rowProduct(named) : null;
}

export function cameraOptics(document: Doc, device: Device): CameraOptics {
  const typical = deviceTypical(document, device);
  const camera = typical ? typicalCamera(typical) : null;
  if (!camera) return { kind: "none" };
  const lens = lensForProduct(camera.product);
  // A Mount Height he types wins over the drawing's (UI audit 20), so Reach and the cone use the height the cell prints.
  const typedIn = parseHeightIn(deviceField(device, "mountHeight"));
  const heightM = typedIn !== null && typedIn > 0 ? typedIn * 0.0254 : camera.heightM;
  return lens ? { kind: "lens", product: camera.product, lens, heightM } : { kind: "noLens", product: camera.product };
}

/** The Sheet's plan scale (paper inches per real inch), or null when it has none. */
export function sheetPlanScale(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  return underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
}

/** A placed Device's cone on its Sheet, or null (no lens, no scale, out of reach, not placed). */
export function deviceViewCone(document: Doc, sheet: Sheet, device: Device): ViewCone | null {
  if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) return null;
  const optics = cameraOptics(document, device);
  if (optics.kind !== "lens") return null;
  return viewCone({
    lens: optics.lens,
    view: device.view,
    heightM: optics.heightM,
    paperInPerWorldIn: sheetPlanScale(sheet),
    apex: { xIn: device.placement.xIn, yIn: device.placement.yIn },
    walls: planWalls(sheet),
    bands: !isLayerHidden(sheet.layerStates, LAYER_DORI),
  });
}

/** The Walls drawn on the plan, as segments: a cone stops at them (Noor-Ul-Iman 6). */
export function planWalls(sheet: Pick<Sheet, "shapes">): [ConePoint, ConePoint][] {
  return sheet.shapes.flatMap((shape): [ConePoint, ConePoint][] => (shape.geom.kind === "wall" ? [[shape.geom.a, shape.geom.b]] : []));
}
