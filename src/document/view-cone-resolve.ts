import { BY_OTHERS_CAMERA_BLOCK_ID, deviceField, type Block, type Device } from "./device.ts";
import { isLayerHidden, LAYER_DORI } from "./layers.ts";
import { cameraMountIn } from "./systems/clock-heights.ts";
import { pageScaleOf } from "./scale.ts";
import type { Sheet } from "./sheet.ts";
import { findTypical, type Typical } from "./typicals.ts";
import { isIlluminatorDevice } from "./illuminator.ts";
import { lensForModel, lensForProduct, type CameraLens } from "./typical-gen/camera-lens.ts";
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
  | { readonly kind: "lens"; readonly product: string; readonly lens: CameraLens; readonly heightM: number | null; /** No model known: the stand-in lens (aimOptics). */ readonly assumed?: true };

type Doc = {
  readonly typicals?: readonly Typical[];
  readonly stencil: { readonly blocks: readonly Block[] };
  /** A whole job also gives its Devices and Sheets: a camera beside a camera pole Device takes the pole's height. */
  readonly devices?: readonly Device[];
  readonly sections?: readonly { readonly sheets: readonly { readonly id: string }[] }[];
};

/**
 * Where a camera on a pole sits, inches above grade (blind test 5 job 01, Red Bank Marine Park, round 3 bug 1: six
 * CH63-E on 25 ft poles printed 8 ft, the wall height Columbia O2's swaps carry, so coverage and each cable's pole
 * allowance came out about 12 ft short). Red Bank's bid book (bid item 94, Division 16) sets the NEMA box and GFI outlet
 * 20 ft up its 25 ft poles, the height Plot's pole Block buys (SP-SM25XH, bom-poles.ts), and the camera hangs there;
 * Plot's pole detail draws a 20 ft pole top (camera-typical.ts) and `camera coverage` sets its library multisensor at
 * 20 ft. EDC's Hillsdale design draws its light-pole cameras at 10 ft (elevation P1 to P3): a shorter, existing pole,
 * which a typed Mount Height on the pole or the camera gives (owner's call in docs/research/rule-evidence-audit.md).
 */
export const POLE_CAMERA_IN = 240;
/** Cameras this close to a camera pole Device hang on it, whatever the symbols' size (bom-poles.ts ONE_POLE_FT). */
const ON_POLE_FT = 5;
/**
 * A camera also hangs on a camera pole Device whose symbol stands within this many symbol widths of its own (blind test 5
 * job 01, Red Bank Marine Park, round 4 bug 2: `block find` says to place the pole "a little off the camera's spot", and
 * half an inch off at the plan's 1 in. = 36.7 ft is 18 ft, so the 5 ft tie missed it and the dome printed 14 ft). The pole
 * stands under the camera; the gap on the plan only keeps the two symbols apart, so it is measured in symbols, not feet.
 * `block find` gives the same rule (commands-block.ts POLE_PLACE_WORDS).
 */
export const POLE_TIE_SYMBOLS = 2;
/**
 * Under this, a pole Typical's camera sits at the wall height cameraTypical gives a view that names none (8 ft, about
 * 7 to 8 ft at the camera's center): Columbia O2 and its pole swaps carry it. EDC draws no pole camera that low (its
 * lowest, Hillsdale's light poles, 10 ft); a pole preset that names its own height (N12's 14 ft) keeps it.
 */
const UNSET_WALL_IN = 108;

type Placed = Extract<Device["placement"], { kind: "placed" }>;
const symbolIn = (p: Placed): number => Math.max(p.widthIn, p.heightIn, 0);
const apart = (a: Placed, b: Placed): number => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);

/**
 * The camera pole Device this camera hangs on, on the same scaled plan: the nearest pole within 5 ft or within two symbol
 * widths, when this camera is that pole's nearest camera (or stands within 5 ft of it: two cameras on one pole). A wall
 * camera near another camera's pole stays on its wall.
 */
export function cameraPoleOf(document: Doc, device: Device): Device | null {
  const at = device.placement;
  if (at.kind !== "placed" || !document.devices || !document.sections) return null;
  const poles = new Set(document.stencil.blocks.filter((block) => block.figure === "cameraPole").map((block) => block.id));
  if (poles.size === 0 || poles.has(device.blockId)) return null;
  const sheet = document.sections.flatMap((section) => section.sheets).find((one) => one.id === at.sheetId) as Sheet | undefined;
  const scale = sheet?.viewport ? sheetPlanScale(sheet) : null;
  if (!scale) return null;
  const onPoleIn = ON_POLE_FT * scale * 12;
  const cameraBlocks = new Set(document.stencil.blocks.filter((block) => block.categoryId === "cameras").map((block) => block.id));
  const cameras = document.devices.filter((one) => one.id === device.id || (cameraBlocks.has(one.blockId) && !poles.has(one.blockId) && one.placement.kind === "placed" && one.placement.sheetId === at.sheetId));
  let best: Device | null = null;
  let bestIn = Infinity;
  for (const pole of document.devices) {
    const there = pole.placement;
    if (!poles.has(pole.blockId) || there.kind !== "placed" || there.sheetId !== at.sheetId) continue;
    const d = apart(there, at);
    if (d > Math.max(onPoleIn, POLE_TIE_SYMBOLS * Math.max(symbolIn(there), symbolIn(at))) || d >= bestIn) continue;
    // The pole's own nearest camera holds it; this camera shares it only when it stands within 5 ft of that one.
    let nearest: Placed = at;
    for (const one of cameras) if (apart(one.placement as Placed, there) < apart(nearest, there)) nearest = one.placement as Placed;
    if (nearest !== at && apart(nearest, at) > onPoleIn) continue;
    [best, bestIn] = [pole, d];
  }
  return best;
}

/** True when the Typical's pole view dimensions the camera's height: the height is its rule (an LPR's 8 to 10 ft). */
function heightIsRule(typical: Typical | null): boolean {
  const context = typical?.wiring?.context as { readonly views?: readonly { readonly mount?: string; readonly heightDim?: boolean }[] } | undefined;
  return context?.views?.some((view) => view.heightDim === true) === true;
}

/** True when the Typical draws its camera on a pole (pole-rise.ts isPoleTypical, kept here to spare a cycle). */
function onPoleView(typical: Typical | null): boolean {
  const context = typical?.wiring?.context as { readonly views?: readonly { readonly mount?: string }[] } | undefined;
  return context?.views?.some((view) => view.mount === "pole") === true;
}

/**
 * A pole camera's height in meters when the pole sets it, else null (the drawing's stands): a typed Mount Height on its
 * pole Device, else 20 ft on a camera pole Device, else 20 ft for a pole Typical that names no height of its own.
 */
function poleHeightM(document: Doc, device: Device, typical: Typical | null, drawnM: number | null): number | null {
  if (heightIsRule(typical)) return null;
  const pole = cameraPoleOf(document, device);
  if (pole) {
    const typedIn = cameraMountIn(deviceField(pole, "mountHeight"));
    return (typedIn !== null && typedIn > 0 ? typedIn : POLE_CAMERA_IN) * 0.0254;
  }
  const unset = drawnM === null || drawnM / 0.0254 < UNSET_WALL_IN;
  return onPoleView(typical) && unset ? POLE_CAMERA_IN * 0.0254 : null;
}

/**
 * Where a camera on a building's outside wall sits, inches above grade, when its drawing hangs it lower: 10 ft, the top of
 * the 8 to 10 ft Verkada gives for an outdoor camera on a wall arm (CP52-E install guide V1.8 p.3; the LPR help page gives
 * CB53-E and CB63-E the same 8 to 10 ft), so a person on the ground can't reach it at a public site (blind test 5 job 01,
 * Red Bank round 8 bug 3: R14's drawing put C-1-08 at 8 ft). Rock Center P3, the wall the outdoor mounts are drawn on,
 * carries the 8 ft wall height cameraTypical gives a view that names none. No EDC page names a wall height (owner's call
 * in docs/research/rule-evidence-audit.md); a typed Mount Height wins.
 */
export const OUTDOOR_WALL_CAMERA_IN = 120;
const WALL_MOUNTS: ReadonlySet<string> = new Set(["recessedWall", "surfaceWall", "wallArm"]);

/** An outside wall camera's height in meters when its drawing hangs it under OUTDOOR_WALL_CAMERA_IN, else null. */
function outdoorWallHeightM(typical: Typical | null, drawnM: number | null): number | null {
  const views = (typical?.wiring?.context as { readonly views?: readonly { readonly mount?: string; readonly exterior?: boolean }[] } | undefined)?.views ?? [];
  const outsideWall = views.length > 0 && views.every((view) => WALL_MOUNTS.has(view.mount ?? "")) && views.some((view) => view.exterior === true);
  if (!outsideWall || (drawnM !== null && drawnM / 0.0254 >= OUTDOOR_WALL_CAMERA_IN)) return null;
  return OUTDOOR_WALL_CAMERA_IN * 0.0254;
}

/** The Typical a Device follows: the one set on it, else its Block's default. */
export function deviceTypical(document: Doc, device: Device): Typical | null {
  const typicals = document.typicals ?? [];
  const link = device.typical;
  if (link && link.kind === "ref") return findTypical(typicals, link.typicalId) ?? null;
  if (link) return null;
  const block = document.stencil.blocks.find((item) => item.id === device.blockId);
  return block?.defaultTypicalId ? (findTypical(typicals, block.defaultTypicalId) ?? null) : null;
}

// "Multi-Sensor" and "Dual-Sensor" are cameras; a bare "Sensor" is not: a QC11-W "Wireless Door and Window Sensor"
// asked for a cone and failed job check (Gamer's Choice, hub job 76).
const CAMERA_WORDS = /camera|dome|bullet|fisheye|\b(?:multi|dual|quad)[- ]?sensor/i;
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
  // Only a camera Typical is read by its words: an alarm or door Typical's rows are never its camera.
  if (typical.kind !== "camera") return null;
  const named = typical.parts.find((row) => row.partNumber && CAMERA_WORDS.test(row.description) && !MOUNT_WORDS.test(row.description));
  return named ? rowProduct(named) : null;
}

export function cameraOptics(document: Doc, device: Device): CameraOptics {
  const typical = deviceTypical(document, device);
  const camera = typical ? typicalCamera(typical) : null;
  // A Model typed on the Device that Plot has a lens for is the camera bought (bom.ts boughtModel), so it is the cone
  // too: Luxfer's QNV-C8083R typed on a C drew nothing (job 47 gap 5).
  const typed = deviceField(device, "model").trim();
  const onPole = poleHeightM(document, device, typical, camera?.heightM ?? null);
  const onCamera = camera !== null || document.stencil.blocks.find((item) => item.id === device.blockId)?.categoryId === "cameras";
  const typedLens = typed && onCamera ? lensForModel(typed) : null;
  if (typedLens) {
    const typedIn = cameraMountIn(deviceField(device, "mountHeight"));
    return { kind: "lens", product: typed, lens: typedLens, heightM: typedIn !== null && typedIn > 0 ? typedIn * 0.0254 : onPole ?? outdoorWallHeightM(typical, camera?.heightM ?? null) ?? camera?.heightM ?? null };
  }
  if (!camera) return { kind: "none" };
  const lens = lensForProduct(camera.product);
  // A Mount Height he types wins over the drawing's (UI audit 20), so Reach and the cone use the height the cell prints.
  const typedIn = cameraMountIn(deviceField(device, "mountHeight"));
  const heightM = typedIn !== null && typedIn > 0 ? typedIn * 0.0254 : onPole ?? outdoorWallHeightM(typical, camera.heightM) ?? camera.heightM;
  return lens ? { kind: "lens", product: camera.product, lens, heightM } : { kind: "noLens", product: camera.product };
}

/** What an aimed camera with no model draws its cone with: a common fixed dome, 90° across at 1080p. */
export const ASSUMED_LENS: CameraLens = { hfovDeg: 90, hPixels: 1920, layout: "single" };
export const ASSUMED_CAMERA = "Camera with no model (90° lens assumed)";
const ASSUMED_FISHEYE: CameraLens = { hfovDeg: 180, hPixels: 1920, layout: "fisheye" };

/**
 * The optics a cone is drawn and aimed with. An existing camera the job does
 * not buy has no Typical, so no lens, and its aim could not be drawn at all
 * (Calvary Old Bridge B01: nine old cameras, look pass 5). A Device of a
 * camera Block with no camera part takes a stand-in lens, so its heading can
 * be typed and shown. The schedules keep to cameraOptics: they print no
 * figures for a lens nobody chose.
 */
export function aimOptics(document: Doc, device: Device): CameraOptics {
  const optics = cameraOptics(document, device);
  // A camera Plot has no lens figures for (a Hanwha QNV-C8083R typed on a C) still shows its aim, on the stand-in
  // lens: 14 aimed Luxfer cameras drew no cone at all (job 47 gap 2).
  if (optics.kind === "noLens") {
    // The generic fisheye (P9) names no model: its stand-in is a full circle, not a 90° wedge (hub job 165 gap 2).
    if (/fish ?eye/i.test(deviceTypical(document, device)?.subtitle ?? "")) return { kind: "lens", product: `${optics.product.trim() || "Fisheye camera with no model"} (180° fisheye assumed)`, lens: ASSUMED_FISHEYE, heightM: null, assumed: true };
    return { kind: "lens", product: `${optics.product} (90° lens assumed)`, lens: ASSUMED_LENS, heightM: null, assumed: true };
  }
  if (optics.kind !== "none") return optics;
  const block = document.stencil.blocks.find((item) => item.id === device.blockId);
  // A camera by others draws no cone and is asked for none: nobody here aims it (Perth Amboy Housing, job 151 gap 3).
  // An IR illuminator draws no cone (KAL-612 fixes 173 item 2).
  return block?.categoryId === "cameras" && block.id !== BY_OTHERS_CAMERA_BLOCK_ID && !isIlluminatorDevice(block, deviceTypical(document, device)) ? { kind: "lens", product: ASSUMED_CAMERA, lens: ASSUMED_LENS, heightM: null, assumed: true } : optics;
}

/** The Sheet's plan scale (paper inches per real inch), or null when it has none. */
export function sheetPlanScale(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  return underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
}

/**
 * The longest a cone is drawn on a plan with no traced Walls (Viewport paper
 * inches: 1.1 in on 11 x 17; a 360 camera's disc 0.7 in). With nothing to stop it a 58 ft Observe cone
 * runs through every wall and out past the building, and on a small plan at
 * 3/16" it is 11 to 18 in long and buries the drawing (Cape May PD B01).
 * Schneider's plans carry no cones at all, so the plan wins: the cone shows
 * the aim and the angle, the View panel and the Camera Schedule keep the true
 * reach. Tracing Walls or typing Stop at draws it to its real length.
 */
export const CONE_DRAW_MOST_IN = 2.5;

/** Whether a cone is held to CONE_DRAW_MOST_IN: no Walls on its plan and no typed Stop at. */
export function coneDrawnShort(wallCount: number, view: Device["view"]): boolean {
  return wallCount === 0 && view?.reachFt === undefined;
}

/** Paper inches per real inch a cone is drawn at on a picture plan with no scale: 1/8" = 1'-0". */
const NOMINAL_CONE_SCALE = 0.125 / 12;

/** A placed Device's cone on its Sheet, or null (no lens, no scale, out of reach, not placed). */
export function deviceViewCone(document: Doc, sheet: Sheet, device: Device): ViewCone | null {
  if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) return null;
  // A cone on a photo of a building front means nothing (Sheet.elevation, Harrington Park).
  if (sheet.elevation) return null;
  const optics = aimOptics(document, device);
  if (optics.kind !== "lens") return null;
  // A stand-in lens draws only once he aims it: an old camera nobody aimed shows no cone.
  const aim = device.view?.headingDeg === undefined && device.rotationDeg !== undefined
    ? { ...device.view, headingDeg: device.rotationDeg }
    : device.view;
  if (optics.assumed && aim === undefined) return null;
  const walls = planWalls(sheet);
  // A picture plan with no known scale still shows where each camera looks: its cone at a nominal 1/8" = 1'-0",
  // drawn short as on a plan with no Walls (Boogie Bakery, hub job 62: an NTS plan printed no camera views).
  const scale = sheetPlanScale(sheet);
  const nominal = scale === null && !!sheet.viewport.underlay;
  return viewCone({
    lens: optics.lens,
    view: aim,
    heightM: optics.heightM,
    paperInPerWorldIn: nominal ? NOMINAL_CONE_SCALE : scale,
    apex: { xIn: device.placement.xIn, yIn: device.placement.yIn },
    walls,
    ...(nominal || coneDrawnShort(walls.length, device.view) ? { drawMostIn: CONE_DRAW_MOST_IN } : {}),
    bands: !isLayerHidden(sheet.layerStates, LAYER_DORI),
  });
}

/** The visible Walls drawn on the plan, as segments: a cone stops at them (Noor-Ul-Iman 6). */
export function planWalls(sheet: Pick<Sheet, "shapes"> & { readonly layerStates?: Sheet["layerStates"] }): [ConePoint, ConePoint][] {
  return sheet.shapes.flatMap((shape): [ConePoint, ConePoint][] =>
    shape.geom.kind === "wall" && (!sheet.layerStates || !isLayerHidden(sheet.layerStates, shape.layerId))
      ? [[shape.geom.a, shape.geom.b]]
      : [],
  );
}
