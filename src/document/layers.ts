import {  } from "./layers.ts";
export type Layer = {
  readonly id: string;
  readonly name: string;
  /** Rayon's layer color pill. Missing means the built-in color for the id. */
  readonly color?: string;
  /**
   * AutoCAD's Plot / No Plot: the Layer shows on the desk but never prints,
   * on any Sheet. Absent means it prints.
   */
  readonly noPrint?: true;
  /**
   * Rayon's layer opacity, 0 to 1: everything on the Layer draws this faded, on the desk and in print. Absent
   * is fully shown. The Underlay's own opacity multiplies with it.
   */
  readonly opacity?: number;
  /** The line weight, inches on paper, a By layer outline takes (layer-style.ts). Absent is Plot's default weight. */
  readonly weightIn?: number;
  /** The dash a By layer outline takes, inches on paper. Absent is solid. */
  readonly dash?: readonly number[];
};

export type SheetLayerState = {
  readonly layerId: string;
  readonly hidden: boolean;
  readonly locked: boolean;
};

export const LAYER_CAMERAS = "layer-cameras";
export const LAYER_DOORS = "layer-doors";
export const LAYER_MOTIONS = "layer-motions";
export const LAYER_BUTTONS = "layer-buttons";
export const LAYER_ACP = "layer-acp";
export const LAYER_INTERCOMS = "layer-intercoms";
export const LAYER_SWITCHES = "layer-switches";
export const LAYER_WAPS = "layer-waps";
export const LAYER_FURNITURE = "layer-furniture";
/** Categories that sat on Annotations before they had a Layer (layers-gap.md): an old job's Devices move on open. */
export const LAYER_DATA = "layer-data";
export const LAYER_SOLAR = "layer-solar";
export const LAYER_RADIOS = "layer-radios";
export const LAYER_SENSORS = "layer-sensors";
// School systems: paging, LENS lockdown and clocks. Bughunt 1: their Devices
// fell to Shapes, so hiding Shapes hid every speaker, strobe and clock.
export const LAYER_PAGING = "layer-paging";
export const LAYER_LENS = "layer-lens";
export const LAYER_CLOCKS = "layer-clocks";
export const LAYER_INTRUSION = "layer-intrusion";
export const LAYER_NOTES = "layer-notes";
export const LAYER_MARKERS = "layer-markers";
export const LAYER_UNDERLAY = "layer-underlay";
/**
 * Customer marks (KAL-671): what someone drew on the plan's own PDF in a viewer (dots, clouds, comments), which
 * are PDF annotations and not part of the page. Display only, shown by default: they sit over the plan in their
 * own colors, on the desk and in print (pdf-marks.ts), and hide with the plan when the Underlay is off.
 */
export const LAYER_CUSTOMER_MARKS = "layer-customer-marks";
/**
 * Plan marks (KAL-685): the old set's symbols, tags, arrows and notes a flattened Visio PDF draws over its floor
 * plan picture as colored shapes and words (pdf-drawn-marks.ts). Display only, shown by default: off, the plan
 * shows and prints with only its pictures and plain lines, on the desk and in print. A plan with no big picture
 * (a CAD line drawing) is left as it is.
 */
export const LAYER_PLAN_MARKS = "layer-plan-marks";
export const LAYER_SHAPES = "layer-shapes";
/**
 * Field marks (KAL-619): red lines the field drew in Survey, brought back with Import field changes. Shown and printed,
 * in their own colors, for the designer to read while making the as-built; hide them to print the clean set.
 */
export const LAYER_FIELD_MARKS = "layer-field-marks";
/** Revision clouds, Wipeouts and pictures, split off Annotations (layers-gap.md): each a real Layer of its own. */
export const LAYER_CLOUDS = "layer-clouds";
export const LAYER_WIPEOUTS = "layer-wipeouts";
export const LAYER_PICTURES = "layer-pictures";

/** The Layer a Shape of this kind goes on when Plot picks: a cloud, Wipeout or picture its own, the rest Annotations. */
export function shapeLayerFor(shape: { readonly geom: { readonly kind: string }; readonly wipeout?: true }): string {
  if (shape.wipeout) return LAYER_WIPEOUTS;
  if (shape.geom.kind === "cloud") return LAYER_CLOUDS;
  if (shape.geom.kind === "image") return LAYER_PICTURES;
  return LAYER_SHAPES;
}
export const LAYER_DIMENSIONS = "layer-dimensions";
// Rayon's Elements. walls.ts and zones.ts carry the same ids.
export const LAYER_WALLS = "layer-walls";
export const LAYER_OPENINGS = "layer-openings";
export const LAYER_ZONES = "layer-zones";
/**
 * Camera view cones (view-cone.ts). Nothing sits on it: it only says whether
 * the cones show and print. Off on every Sheet until he turns it on.
 */
export const LAYER_VIEW_CONES = "layer-view-cones";
/**
 * Coverage: gateway circles and radio beams (range.ts). Display only, like
 * View cones, and off on every Sheet until he turns it on.
 */
export const LAYER_COVERAGE = "layer-coverage";
/**
 * DORI bands on the view cones (IEC 62676-4: Detect, Observe, Recognize, Identify). Display
 * only: it says whether each cone is split where the picture stops being good enough for the
 * next stricter purpose. Off on every Sheet until he turns it on; it needs View cones on.
 */
export const LAYER_DORI = "layer-dori";
/**
 * A legend on the plan itself (plan-legend.ts): this Sheet's symbols and their counts in a box.
 * Display only, and off on every Sheet until he turns it on: the key's home is the Legend page.
 */
export const LAYER_PLAN_LEGEND = "layer-plan-legend";
/**
 * The camera count box on a plan (plan-boxes.ts): this Sheet's cameras counted as EDC's Visio sets print
 * "Proposed Camera Hardware". Display only, and off until he turns it on, as the Plan legend is.
 */
export const LAYER_CAMERA_COUNTS = "layer-camera-counts";
/** The Removed box on a plan (plan-boxes.ts): the old tags of the cameras set to Existing here. Display only, shown. */
export const LAYER_REMOVED_TAGS = "layer-removed-tags";
/** Cable pathways: home runs, conduit, J-hooks and tray (pathways.ts). */
export const LAYER_PATHWAYS = "layer-pathways";
/** Enlarged views: every added view on a Sheet, its frame, title and the callout to it. Display only, shown. */
export const LAYER_VIEWS = "layer-views";
/**
 * A schedule table placed on a plan page. Display only, shown. It never hides a
 * schedule page's own table (the patching or cable schedule): that would print a
 * blank page. A page leaves the set by its In the set switch, not by a Layer.
 */
export const LAYER_SCHEDULE_TABLE = "layer-schedule-table";

/** What a built-in Layer covers when that is not plain from its name, for its row's hover hint. */
const LAYER_HINTS: { readonly [layerId: string]: string } = {
  [LAYER_CUSTOMER_MARKS]: "The marks someone drew on the plan's PDF, like dots, clouds and comments. They show and print in their own colors over the plan.",
  [LAYER_FIELD_MARKS]: "The red lines the field drew in Survey, brought back with Import field changes. Hide them to print the clean set.",
  [LAYER_PLAN_MARKS]: "The symbols, tags and notes an old set drew over its floor plan picture. Turn it off to keep only the plan. A plan drawn all in lines is left as it is.",
  [LAYER_CAMERA_COUNTS]: "A box on the plan that counts this page's cameras by kind, and the existing ones above them, as shop drawings print it. It prints while it shows.",
  [LAYER_REMOVED_TAGS]: "A Removed box on the plan with the old tag of each camera you set to Existing here. It prints while it shows.",
  [LAYER_SCHEDULE_TABLE]: "Hides a schedule table you placed on a plan page. A schedule page always prints its table. To leave that page out, turn off In the set.",
};

export function layerHint(layerId: string): string | null {
  return LAYER_HINTS[layerId] ?? null;
}
/**
 * Plan furniture: the north arrow in the title block, and the bar scale and key plan (his own key plan picture too) in the plan's corner.
 * Display only, shown by default (layers-gap.md). Off, none of it shows or prints; job check then asks for them.
 */
export const LAYER_PLAN_FURNITURE = "layer-plan-furniture";

/** A Shape is hidden by its own Layer, or, for his key plan picture, by the plan furniture Layer. */
export function isShapeHidden(sheet: { readonly layerStates?: readonly SheetLayerState[]; readonly keyPlanOwn?: { readonly shapeId?: string } }, shape: { readonly id: string; readonly layerId: string }): boolean {
  return isLayerHidden(sheet.layerStates, shape.layerId) || (shape.id === sheet.keyPlanOwn?.shapeId && isLayerHidden(sheet.layerStates, LAYER_PLAN_FURNITURE));
}
/** Home runs: a real Layer of their own, apart from the conduit and tray routes on Pathways (layers-gap.md). */
export const LAYER_HOME_RUNS = "layer-home-runs";
/**
 * Device tags: every tag, bubble, leader and stacked head-end label on the plan. Display only, shown by default:
 * off, the symbols stay and their names go (layers-gap.md), on the desk and in print.
 */
export const LAYER_TAGS = "layer-tags";
/**
 * Status Layers (Isaiah, 2026-11-16: "Everything should sit on its own layer, and then users are always able to
 * toggle on and off whatever they want"). AutoCAD and Revit keep existing, demolition and future work on their own
 * layers or phases; Plot's Devices sit on their Category's Layer, so these are display-only like View cones: hiding
 * one hides every Device of that status (device-status.ts), on the desk, in print and as its own PDF layer. Shown by
 * default. New, Owner furnished and Replace are this contract's new work and stay on their Category's Layer alone.
 */
export const LAYER_EXISTING = "layer-status-existing";
export const LAYER_RELOCATE = "layer-status-relocate";
export const LAYER_DEMOLITION = "layer-status-remove";
export const LAYER_FUTURE = "layer-status-future";
const STATUS_LAYER: { readonly [status: string]: string } = { existing: LAYER_EXISTING, relocate: LAYER_RELOCATE, remove: LAYER_DEMOLITION, future: LAYER_FUTURE };
const STATUS_LAYERS: ReadonlySet<string> = new Set(Object.values(STATUS_LAYER));

type LayeredDevice = { readonly layerId: string; readonly status?: string };

/** The status Layer a Device also sits on, or null for new work. */
export function statusLayerOf(device: { readonly status?: string }): string | null {
  return (device.status && STATUS_LAYER[device.status]) || null;
}

/** A Device is hidden when its Category's Layer or its status Layer is. */
export function isDeviceHidden(states: readonly SheetLayerState[] | undefined, device: LayeredDevice): boolean {
  const status = statusLayerOf(device);
  return isLayerHidden(states, device.layerId) || (status !== null && isLayerHidden(states, status));
}

/** A Device is locked when its Category's Layer or its status Layer is. */
export function isDeviceLocked(states: readonly SheetLayerState[] | undefined, device: LayeredDevice): boolean {
  const status = statusLayerOf(device);
  return isLayerLocked(states, device.layerId) || (status !== null && isLayerLocked(states, status));
}

/** The Layer whose lock holds a Device: its status Layer when that one is locked, else its Category's. */
export function lockLayerOf(states: readonly SheetLayerState[] | undefined, device: LayeredDevice): string {
  const status = statusLayerOf(device);
  return status !== null && isLayerLocked(states, status) ? status : device.layerId;
}

/** The PDF layer a Device's ink goes in: its status Layer when it has one, so a reader can switch existing work off. */
export function deviceInkLayer(device: LayeredDevice): string {
  return statusLayerOf(device) ?? device.layerId;
}

/** Layers that start hidden on a Sheet, so a new feature changes no drawing until asked for. */
const HIDDEN_BY_DEFAULT: ReadonlySet<string> = new Set([LAYER_VIEW_CONES, LAYER_COVERAGE, LAYER_DORI, LAYER_PLAN_LEGEND, LAYER_CAMERA_COUNTS]);

/** Layers that hold no items, so nothing can be moved onto them. */
export function isDisplayOnlyLayer(layerId: string): boolean {
  return layerId === LAYER_VIEW_CONES || layerId === LAYER_COVERAGE || layerId === LAYER_DORI || layerId === LAYER_PLAN_LEGEND || layerId === LAYER_CAMERA_COUNTS || layerId === LAYER_REMOVED_TAGS || layerId === LAYER_CUSTOMER_MARKS || layerId === LAYER_PLAN_MARKS || layerId === LAYER_TAGS || layerId === LAYER_VIEWS || layerId === LAYER_SCHEDULE_TABLE || layerId === LAYER_PLAN_FURNITURE || STATUS_LAYERS.has(layerId);
}

const CATEGORY_LAYER: { readonly [categoryId: string]: string } = {
  cameras: LAYER_CAMERAS,
  doors: LAYER_DOORS,
  motions: LAYER_MOTIONS,
  buttons: LAYER_BUTTONS,
  acp: LAYER_ACP,
  intercoms: LAYER_INTERCOMS,
  switches: LAYER_SWITCHES,
  waps: LAYER_WAPS,
  furniture: LAYER_FURNITURE,
  paging: LAYER_PAGING,
  lens: LAYER_LENS,
  "lens-ip": LAYER_LENS,
  clocks: LAYER_CLOCKS,
  "clocks-ip": LAYER_CLOCKS,
  intrusion: LAYER_INTRUSION,
  "intrusion-ip": LAYER_INTRUSION,
  // The desk station answers the intercoms; the viewing station shows the cameras.
  data: LAYER_DATA,
  solar: LAYER_SOLAR,
  radios: LAYER_RADIOS,
  sensors: LAYER_SENSORS,
  "desk-stations": LAYER_INTERCOMS,
  "viewing-stations": LAYER_CAMERAS,
};

export function defaultLayers(): Layer[] {
  return [
    { id: LAYER_CAMERAS, name: "Cameras" },
    { id: LAYER_DOORS, name: "Doors" },
    { id: LAYER_MOTIONS, name: "Motions" },
    { id: LAYER_BUTTONS, name: "Buttons" },
    { id: LAYER_ACP, name: "ACP" },
    { id: LAYER_INTERCOMS, name: "Intercoms" },
    { id: LAYER_SWITCHES, name: "Switches" },
    { id: LAYER_WAPS, name: "WAPs" },
    { id: LAYER_PAGING, name: "Paging" },
    { id: LAYER_LENS, name: "LENS" },
    { id: LAYER_CLOCKS, name: "Clocks" },
    { id: LAYER_INTRUSION, name: "Intrusion" },
    { id: LAYER_DATA, name: "Data outlets" },
    { id: LAYER_SOLAR, name: "Solar" },
    { id: LAYER_RADIOS, name: "Radios" },
    { id: LAYER_SENSORS, name: "Sensors" },
    { id: LAYER_FURNITURE, name: "Furniture" },
    { id: LAYER_NOTES, name: "Keynotes" },
    { id: LAYER_MARKERS, name: "Keynote symbols" },
    { id: LAYER_UNDERLAY, name: "Underlay" },
    { id: LAYER_PLAN_MARKS, name: "Plan marks" },
    { id: LAYER_CUSTOMER_MARKS, name: "Customer marks" },
    { id: LAYER_FIELD_MARKS, name: "Field marks" },
    { id: LAYER_SHAPES, name: "Annotations" },
    { id: LAYER_CLOUDS, name: "Clouds" },
    { id: LAYER_WIPEOUTS, name: "Wipeouts" },
    { id: LAYER_PICTURES, name: "Pictures" },
    { id: LAYER_DIMENSIONS, name: "Dimensions" },
    { id: LAYER_WALLS, name: "Walls" },
    { id: LAYER_OPENINGS, name: "Openings" },
    { id: LAYER_ZONES, name: "Locations" },
    { id: LAYER_VIEW_CONES, name: "View cones" },
    { id: LAYER_COVERAGE, name: "Coverage" },
    { id: LAYER_DORI, name: "DORI bands" },
    { id: LAYER_PLAN_LEGEND, name: "Plan legend" },
    { id: LAYER_CAMERA_COUNTS, name: "Camera counts" },
    { id: LAYER_REMOVED_TAGS, name: "Removed tags" },
    { id: LAYER_PATHWAYS, name: "Pathways" },
    { id: LAYER_HOME_RUNS, name: "Home runs" },
    { id: LAYER_TAGS, name: "Tags" },
    { id: LAYER_VIEWS, name: "Enlarged views" },
    { id: LAYER_SCHEDULE_TABLE, name: "Schedule table" },
    { id: LAYER_PLAN_FURNITURE, name: "Arrow and scale" },
    { id: LAYER_EXISTING, name: "Existing" },
    { id: LAYER_RELOCATE, name: "Relocated" },
    { id: LAYER_DEMOLITION, name: "Demolition" },
    { id: LAYER_FUTURE, name: "Future" },
  ];
}

/**
 * Each Layer's color pill, as Rayon's layer rows carry one. Plot's Layers are
 * a fixed set, so the color follows the id and needs nothing in the job file.
 */
export const LAYER_COLORS: { readonly [layerId: string]: string } = {
  [LAYER_CAMERAS]: "#2f6fde",
  [LAYER_DOORS]: "#b7791f",
  [LAYER_MOTIONS]: "#c2410c",
  [LAYER_BUTTONS]: "#be185d",
  [LAYER_ACP]: "#6d28d9",
  [LAYER_INTERCOMS]: "#0e7490",
  [LAYER_SWITCHES]: "#15803d",
  [LAYER_WAPS]: "#0891b2",
  [LAYER_DATA]: "#2563eb",
  [LAYER_SOLAR]: "#ca8a04",
  [LAYER_RADIOS]: "#0d9488",
  [LAYER_SENSORS]: "#9333ea",
  [LAYER_FURNITURE]: "#8b6f47",
  [LAYER_PAGING]: "#7c3aed",
  [LAYER_LENS]: "#dc2626",
  [LAYER_CLOCKS]: "#15803d",
  [LAYER_INTRUSION]: "#b91c1c",
  [LAYER_NOTES]: "#4b5563",
  [LAYER_MARKERS]: "#dc2626",
  [LAYER_UNDERLAY]: "#7b8290",
  [LAYER_PLAN_MARKS]: "#7b8290",
  [LAYER_CUSTOMER_MARKS]: "#dc2626",
  [LAYER_FIELD_MARKS]: "#d32f2f",
  [LAYER_SHAPES]: "#131313",
  [LAYER_CLOUDS]: "#dc2626",
  [LAYER_WIPEOUTS]: "#7b8290",
  [LAYER_PICTURES]: "#0891b2",
  [LAYER_DIMENSIONS]: "#7c3aed",
  [LAYER_WALLS]: "#3f3f46",
  [LAYER_OPENINGS]: "#0f766e",
  [LAYER_ZONES]: "#a16207",
  [LAYER_VIEW_CONES]: "#0891b2",
  [LAYER_COVERAGE]: "#15803d",
  [LAYER_DORI]: "#0891b2",
  [LAYER_PLAN_LEGEND]: "#4b5563",
  [LAYER_CAMERA_COUNTS]: "#dc2626",
  [LAYER_REMOVED_TAGS]: "#131313",
  [LAYER_PATHWAYS]: "#ea580c",
  [LAYER_HOME_RUNS]: "#ea580c",
  [LAYER_TAGS]: "#131313",
  [LAYER_VIEWS]: "#2f6fde",
  [LAYER_SCHEDULE_TABLE]: "#4b5563",
  [LAYER_PLAN_FURNITURE]: "#4b5563",
  [LAYER_EXISTING]: "#7b8290",
  [LAYER_RELOCATE]: "#0f766e",
  [LAYER_DEMOLITION]: "#dc2626",
  [LAYER_FUTURE]: "#a16207",
};

/** True when the Layer is marked Don't print: shown on the desk, left out of the issued PDF. */
export function isLayerNoPrint(layers: readonly Layer[] | undefined, layerId: string): boolean {
  return layers?.find((layer) => layer.id === layerId)?.noPrint === true;
}

/** The Layers marked Don't print, by id. */
export function noPrintLayerIds(layers: readonly Layer[] | undefined): string[] {
  return (layers ?? []).filter((layer) => layer.noPrint === true).map((layer) => layer.id);
}

/** A Layer's opacity, 0 to 1, kept to whole percents; anything else reads as fully shown. */
export function cleanLayerOpacity(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  return Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
}

/** How shown the Layer is, 0 to 1. */
export function layerOpacity(layers: readonly Layer[] | undefined, layerId: string): number {
  return cleanLayerOpacity(layers?.find((layer) => layer.id === layerId)?.opacity);
}

export function layerColor(layerId: string, layers?: readonly Layer[]): string {
  const own = layers?.find((layer) => layer.id === layerId)?.color;
  return own ?? LAYER_COLORS[layerId] ?? "#999999";
}

/** The swatches a Layer's color pill offers: the built-in pills, in order. */
export const LAYER_SWATCHES: readonly string[] = [
  "#2f6fde", "#0891b2", "#15803d", "#a16207", "#b7791f", "#c2410c",
  "#dc2626", "#be185d", "#6d28d9", "#7c3aed", "#4b5563", "#131313",
];

export function isLayerColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

const BUILTIN_IDS = new Set(defaultLayers().map((layer) => layer.id));

/** Plot drops new Devices, Shapes, Notes and Underlays on these, so they stay. */
export function isBuiltinLayer(layerId: string): boolean {
  return BUILTIN_IDS.has(layerId);
}

export function layerIdForCategory(categoryId: string | null | undefined): string {
  if (!categoryId) {
    return LAYER_SHAPES;
  }
  return CATEGORY_LAYER[categoryId] ?? LAYER_SHAPES;
}

export function findLayer(layers: readonly Layer[], layerId: string): Layer | undefined {
  return layers.find((layer) => layer.id === layerId);
}

export function requireLayer(layers: readonly Layer[], layerId: string): Layer {
  const layer = findLayer(layers, layerId);
  if (!layer) {
    throw new Error("That Layer is not in this Project");
  }
  return layer;
}

export function emptyLayerStates(): SheetLayerState[] {
  return [];
}

export function layerStateOf(
  states: readonly SheetLayerState[] | undefined,
  layerId: string,
): SheetLayerState {
  return states?.find((state) => state.layerId === layerId) ?? {
    layerId,
    hidden: HIDDEN_BY_DEFAULT.has(layerId),
    locked: false,
  };
}

/**
 * Layer Walk (layer-walk.ts) shows Layers for a look without writing to the job. While it runs, the walked Page's
 * Layer settings, that one array, read through this map on the desk and in print alike. An edit to that Page's
 * Layers makes a new array, so the walk stops showing by itself.
 */
let walkView: { readonly states: readonly SheetLayerState[]; readonly hidden: ReadonlyMap<string, boolean> } | null = null;

export function setLayerWalkView(view: typeof walkView): void {
  walkView = view;
}

/** The walk these Layer settings are read through now, for an answer kept from one look to the next. */
export function layerWalkOver(states: readonly SheetLayerState[] | undefined): object | null {
  return walkView !== null && states === walkView.states ? walkView : null;
}

export function isLayerHidden(states: readonly SheetLayerState[] | undefined, layerId: string): boolean {
  if (walkView !== null && states === walkView.states) {
    const hidden = walkView.hidden.get(layerId);
    if (hidden !== undefined) return hidden;
  }
  return layerStateOf(states, layerId).hidden;
}

export function isLayerLocked(states: readonly SheetLayerState[] | undefined, layerId: string): boolean {
  return layerStateOf(states, layerId).locked;
}

export function setLayerStateOn(
  states: readonly SheetLayerState[] | undefined,
  layerId: string,
  patch: { hidden?: boolean; locked?: boolean },
): SheetLayerState[] {
  const current = layerStateOf(states, layerId);
  const next: SheetLayerState = {
    layerId,
    hidden: patch.hidden ?? current.hidden,
    locked: patch.locked ?? current.locked,
  };
  const others = (states ?? []).filter((state) => state.layerId !== layerId);
  // View cones turn on with a plan's first camera unless he set the Layer himself, so hiding them is kept too.
  if (next.hidden === HIDDEN_BY_DEFAULT.has(layerId) && !next.locked && layerId !== LAYER_VIEW_CONES) {
    return others;
  }
  return [...others, next];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Built-in Layer names from before the suite words (KAL-592). A job saved with one opens with the new name. */
const OLD_LAYER_NAMES: Readonly<Record<string, readonly [string, string]>> = {
  [LAYER_MARKERS]: ["Markers", "Keynotes"],
  [LAYER_SHAPES]: ["Shapes", "Annotations"],
  [LAYER_ZONES]: ["Zones", "Locations"],
};

function renamedLayerName(id: string, name: string): string {
  const old = OLD_LAYER_NAMES[id];
  return old && name === old[0] ? old[1] : name;
}

export function parseLayers(value: unknown): Layer[] {
  if (value === undefined) {
    return defaultLayers();
  }
  if (!Array.isArray(value)) {
    throw new Error("The Layers are damaged.");
  }
  const layers = value.map((item) => {
    if (!isRecord(item) || typeof item.id !== "string" || typeof item.name !== "string" || item.name.trim().length === 0) {
      throw new Error("A Layer is damaged.");
    }
    return {
      id: item.id,
      name: renamedLayerName(item.id, item.name.trim()),
      ...(isLayerColor(item.color) ? { color: item.color.toLowerCase() } : {}),
      ...(item.noPrint === true ? { noPrint: true as const } : {}),
      ...(cleanLayerOpacity(item.opacity) < 1 ? { opacity: cleanLayerOpacity(item.opacity) } : {}),
      ...(typeof item.weightIn === "number" && Number.isFinite(item.weightIn) && item.weightIn > 0 ? { weightIn: item.weightIn } : {}),
      ...(Array.isArray(item.dash) && item.dash.length > 0 && item.dash.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0) ? { dash: item.dash as readonly number[] } : {}),
    };
  });
  if (layers.length === 0) {
    return defaultLayers();
  }
  const ids = new Set(layers.map((layer) => layer.id));
  if (ids.size !== layers.length) {
    throw new Error("The Layers are damaged: two share one id.");
  }
  // A built-in Layer an older file lacks goes in after the built-in before it,
  // so Paging, LENS and Clocks sit beside WAPs, not under Pathways (bughunt 1).
  let previous: string | null = null;
  for (const layer of defaultLayers()) {
    if (!ids.has(layer.id)) {
      const at = previous === null ? 0 : layers.findIndex((item) => item.id === previous) + 1;
      layers.splice(at, 0, layer);
      ids.add(layer.id);
    }
    previous = layer.id;
  }
  return layers;
}

export function parseSheetLayerStates(value: unknown): SheetLayerState[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error("The Layer settings on one Page are damaged.");
  }
  return value.map((item) => {
    if (!isRecord(item) || typeof item.layerId !== "string") {
      throw new Error("A Layer setting on one Page is damaged.");
    }
    return {
      layerId: item.layerId,
      hidden: item.hidden === true,
      locked: item.locked === true,
    };
  });
}

/**
 * A Device an older job left on Annotations because its Category had no Layer then (data outlets, solar, radios,
 * sensors) goes onto its Category's Layer when the job opens. One he moved by hand to another Layer stays.
 */
export function withCategoryLayers<D extends { readonly blockId: string; readonly layerId: string }>(
  devices: readonly D[],
  blocks: readonly { readonly id: string; readonly categoryId: string | null }[],
): D[] {
  const categoryOf = new Map(blocks.map((block) => [block.id, block.categoryId]));
  let moved = false;
  const next = devices.map((device) => {
    if (device.layerId !== LAYER_SHAPES) return device;
    const layerId = layerIdForCategory(categoryOf.get(device.blockId));
    if (layerId === LAYER_SHAPES) return device;
    moved = true;
    return { ...device, layerId };
  });
  return moved ? next : (devices as D[]);
}
