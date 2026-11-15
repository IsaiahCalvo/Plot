import { namedFloor } from "./floor-label.ts";
import { copyPlacedDevicesToSheet, deviceField, emptyDevicePatch, withDeviceField, type Device, type Stencil } from "./device.ts";
import { drawingNumber, emptyRevisionRow } from "./sheet.ts";
import type { DimensionLink } from "./dimension.ts";
import type { Marker, NotesFrame } from "./notes.ts";
import type { ArrowGeom, LineGeom, LineGlue, Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

function newId(): string {
  return crypto.randomUUID();
}

function cloneValue<T>(value: T): T {
  return structuredClone(value);
}

function cloneNotes(frame: NotesFrame | null): { notes: NotesFrame | null; noteIds: Map<string, string> } {
  if (!frame) {
    return { notes: null, noteIds: new Map() };
  }
  const noteIds = new Map<string, string>();
  return {
    noteIds,
    notes: {
      ...frame,
      notes: frame.notes.map((note) => {
        const id = newId();
        noteIds.set(note.id, id);
        return { ...note, id };
      }),
    },
  };
}

function cloneMarkers(markers: readonly Marker[], noteIds: Map<string, string>): Marker[] {
  return markers.flatMap((marker) => {
    const noteId = noteIds.get(marker.noteId);
    if (!noteId) {
      return [];
    }
    return [{ ...marker, id: newId(), noteId }];
  });
}

/**
 * Every Shape gets a new id. A Dimension tied to a Shape on the source Sheet
 * is tied to that Shape's copy, so it still follows the Wall or corner it
 * measures. A tie to a Device is left for `relinkDuplicatedDevices`.
 */
function cloneShapes(shapes: readonly Shape[]): Shape[] {
  const ids = new Map(shapes.map((shape) => [shape.id, newId()] as const));
  const relink = (link: DimensionLink | null): DimensionLink | null => {
    if (!link || link.kind === "device") return link;
    const shapeId = ids.get(link.shapeId);
    return shapeId ? { ...link, shapeId } : null;
  };
  // A line glued to a box is glued to that box's copy.
  const reglue = <G extends LineGeom | ArrowGeom>(geom: G): G => {
    const { aGlue, bGlue, ...rest } = geom;
    const move = (glue: LineGlue | undefined) => (glue && ids.has(glue.shapeId) ? { ...glue, shapeId: ids.get(glue.shapeId)! } : undefined);
    const a = move(aGlue);
    const b = move(bGlue);
    return { ...rest, ...(a ? { aGlue: a } : {}), ...(b ? { bGlue: b } : {}) } as G;
  };
  return shapes.map((shape) => {
    const copy = cloneValue(shape);
    const geom = copy.geom.kind === "dimension" ? { ...copy.geom, aLink: relink(copy.geom.aLink), bLink: relink(copy.geom.bLink) } : copy.geom.kind === "line" || copy.geom.kind === "arrow" ? reglue(copy.geom) : copy.geom;
    return { ...copy, geom, id: ids.get(shape.id)! };
  });
}

/**
 * After Devices came along to the new Sheet, a Dimension tied to a source
 * Device is tied to its copy (same Block, same spot). Without the Devices the
 * tie is dropped and the Dimension keeps its measured points.
 */
export function relinkDuplicatedDevices(sheet: Sheet, source: readonly Device[], copies: readonly Device[]): Sheet {
  const hasDimensions = sheet.shapes.some((shape) => shape.geom.kind === "dimension");
  if (!hasDimensions && !sheet.pathways?.length) {
    return sheet;
  }
  const copyOf = (deviceId: string): string | null => {
    const from = source.find((device) => device.id === deviceId);
    if (!from || from.placement.kind !== "placed") return null;
    const at = from.placement;
    const match = copies.find((device) => device.blockId === from.blockId && device.placement.kind === "placed" && device.placement.xIn === at.xIn && device.placement.yIn === at.yIn);
    return match?.id ?? null;
  };
  const relink = (link: DimensionLink | null): DimensionLink | null => {
    if (!link || link.kind !== "device") return link;
    const deviceId = copyOf(link.deviceId);
    return deviceId ? { kind: "device", deviceId } : null;
  };
  // A Pathway serves the copies of its Devices; without them it serves none.
  const pathways = sheet.pathways?.map((pathway) => ({
    ...pathway,
    deviceIds: pathway.deviceIds.flatMap((deviceId) => {
      const copy = copyOf(deviceId);
      return copy ? [copy] : [];
    }),
  }));
  return {
    ...sheet,
    shapes: sheet.shapes.map((shape) =>
      shape.geom.kind === "dimension" ? { ...shape, geom: { ...shape.geom, aLink: relink(shape.geom.aLink), bLink: relink(shape.geom.bLink) } } : shape,
    ),
    ...(pathways ? { pathways } : {}),
  };
}

const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"];

function suffixed(n: number): string {
  const tens = n % 100;
  const end = tens >= 11 && tens <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${n}${end}`;
}

/**
 * The copy's drawing title, with the floor word swapped the way a set is
 * titled: "First Floor Security Plan" on floor 2 reads "Second Floor Security
 * Plan", and "Level 1" or "Floor 1" or "1st Floor" take the new number.
 * A title with no floor in it comes back unchanged (workflow audit 5).
 */
export function retitleForFloor(title: string, from: number, to: number): string {
  // A mezzanine or the roof (bughunt 23): its title is its name, so the copy swaps names ("Mezzanine Plan" to "Roof Plan").
  const fromName = namedFloor(from);
  const toName = namedFloor(to);
  if (fromName) return toName ? title.replace(new RegExp(`\\b${fromName}\\b`, "i"), toName) : title;
  if (toName) {
    const word = ORDINALS[from - 1];
    const words = [word ? `\\b${word}\\s+Floor\\b` : "", `\\b${suffixed(from)}\\s+Floor\\b`, `\\b(Floor|Level)\\s*${from}\\b`].filter(Boolean);
    for (const pattern of words) {
      const re = new RegExp(pattern, "i");
      if (re.test(title)) return title.replace(re, toName);
    }
    return title;
  }
  // Below grade (bughunt 18): "Level P1" takes the new level; a floor title going below grade reads "Level P2".
  if (from < 0) return to < 0 ? title.replace(new RegExp(`\\bP${-from}\\b`, "i"), `P${-to}`) : title;
  if (to < 0) {
    const word = ORDINALS[from - 1];
    const level = `Level P${-to}`;
    const words = [word ? `\\b${word}\\s+Floor\\b` : "", `\\b${suffixed(from)}\\s+Floor\\b`, `\\b(Floor|Level)\\s*${from}\\b`].filter(Boolean);
    for (const pattern of words) {
      const re = new RegExp(pattern, "i");
      if (re.test(title)) return title.replace(re, level);
    }
    return title;
  }
  const fromWord = ORDINALS[from - 1];
  const toWord = ORDINALS[to - 1] ?? suffixed(to);
  let next = title;
  if (fromWord) {
    next = next.replace(new RegExp(`\\b${fromWord}(\\s+(Floor|Level))`, "i"), (_all, rest: string) => `${matchCase(fromWord, _all, toWord)}${rest}`);
  }
  next = next.replace(new RegExp(`\\b${suffixed(from)}(\\s+(Floor|Level))`, "i"), (_all, rest: string) => `${suffixed(to)}${rest}`);
  next = next.replace(new RegExp(`\\b(Floor|Level|Flr\\.?|L)(\\s*)${from}\\b`, "i"), (_all, word: string, gap: string) => `${word}${gap}${to}`);
  return next;
}

function matchCase(word: string, found: string, next: string): string {
  if (found.startsWith(word.toUpperCase())) return next.toUpperCase();
  if (found.startsWith(word.toLowerCase())) return next.toLowerCase();
  return next;
}

export function cloneSheetForDuplicate(input: {
  source: Sheet;
  id: string;
  buildingFloor: number;
  /** The copy's drawing title. Absent keeps the source's. */
  title?: string;
  /** Carry the revision table over. The copy starts clean by default. */
  keepRevisions?: boolean;
}): Sheet {
  const clonedNotes = cloneNotes(input.source.notes);
  // A name he typed comes along; the default one follows the new id, so B2
  // is not called "Page B1". Files from before the suite words call it "Sheet B1".
  const stock = ["Page", "Sheet"].flatMap((word) => [`${word} ${input.source.id}`, `${word} ${drawingNumber(input.source.id)}`]);
  const own = (value: string): string => (stock.includes(value) ? `Page ${drawingNumber(input.id)}` : value);
  const titleBlock = cloneValue(input.source.titleBlock);
  return {
    id: input.id,
    // A Sheet named after its drawing title takes the new title with it.
    name: input.title !== undefined && input.title.trim() && input.source.name === input.source.titleBlock.drawingTitle ? input.title : own(input.source.name),
    kind: input.source.kind,
    template: cloneValue(input.source.template),
    titleBlock: {
      ...titleBlock,
      drawingTitle: input.title !== undefined ? input.title : own(titleBlock.drawingTitle),
      revisions: input.keepRevisions ? titleBlock.revisions : titleBlock.revisions.map(() => emptyRevisionRow()),
      forRecord: input.keepRevisions ? titleBlock.forRecord : false,
    },
    viewport: cloneValue(input.source.viewport),
    buildingFloor: input.buildingFloor,
    // The copy is another floor of the same building and wing, so it keeps both (suite spec KAL-584).
    ...(input.source.building ? { building: input.source.building } : {}),
    ...(input.source.wing ? { wing: input.source.wing } : {}),
    notes: clonedNotes.notes,
    sheetTable: input.source.sheetTable ? { ...input.source.sheetTable } : null,
    views: input.source.views.map((view) => ({ ...view, id: newId() })),
    // The enlarged plans come along too, with fresh ids; Duplicate Sheet used to drop them.
    ...(input.source.enlargedPlans?.length ? { enlargedPlans: input.source.enlargedPlans.map((plan) => ({ ...cloneValue(plan), id: newId() })) } : {}),
    markers: cloneMarkers(input.source.markers, clonedNotes.noteIds),
    shapes: cloneShapes(input.source.shapes),
    layerStates: cloneValue(input.source.layerStates),
    // An isolated Sheet's copy is isolated too, so it keeps its bar, its Unisolate and Issue's warning (bughunt 24).
    ...(input.source.layerIsolation ? { layerIsolation: cloneValue(input.source.layerIsolation) } : {}),
    // The routes come along with fresh ids; relinkDuplicatedDevices points them at the copies.
    ...(input.source.pathways?.length ? { pathways: input.source.pathways.map((pathway) => ({ ...cloneValue(pathway), id: newId() })) } : {}),
  };
}

export function devicesAfterDuplicate(input: {
  stencil: Stencil;
  devices: readonly Device[];
  sourceSheetId: string;
  targetSheetId: string;
  buildingFloor: number;
  bringDevices: boolean;
  /** Carry IP, switch port, MAC and the rest onto the copies. Off by default: floor 2 is not wired like floor 1. */
  keepPatch?: boolean;
  /** Keep each copy's typed Location. Off by default: a room on floor 1 is not on floor 2. */
  keepLocation?: boolean;
}): Device[] {
  if (input.bringDevices !== true) {
    return [...input.devices];
  }
  const before = new Set(input.devices.map((device) => device.id));
  // A typed Location is a room on the source floor ("Server Room"); the copy
  // takes its room from the Zones on its own Sheet instead, which stays
  // automatic (critique 8). Model, mount height, door and hardware carry over.
  const copied = withCopiedPanels(input.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === input.sourceSheetId), copyPlacedDevicesToSheet(input).map((device) => (before.has(device.id) || input.keepLocation ? device : withDeviceField(device, "location", ""))), before);
  if (input.keepPatch) {
    return copied;
  }
  return copied.map((device) => (before.has(device.id) ? device : { ...device, patch: emptyDevicePatch() }));
}

/**
 * A copied door whose Panel field names a panel that was copied with it names the copy (bughunt 28).
 * The copy of a site plan's guard booth door said "ACP-1-03", the source's panel, so it landed there
 * and left the copied panel with no door. A panel left behind stays named, as he typed it.
 */
function withCopiedPanels(source: readonly Device[], all: Device[], before: ReadonlySet<string>): Device[] {
  const spot = (device: Device): string => (device.placement.kind === "placed" ? `${device.seriesId}|${device.placement.xIn}|${device.placement.yIn}` : "");
  const copies = all.filter((device) => !before.has(device.id));
  const renamed = new Map<string, string>();
  for (const copy of copies) {
    const was = source.find((device) => device.placement.kind === "placed" && spot(device) === spot(copy));
    if (was) renamed.set(was.name.toLowerCase(), copy.name);
  }
  return all.map((device) => {
    const panel = before.has(device.id) ? "" : deviceField(device, "panel").trim();
    const to = panel ? renamed.get(panel.toLowerCase()) : undefined;
    const paneled = to ? withDeviceField(device, "panel", to) : device;
    // A kept switch that was copied too is the copy's: Bus 2's cameras land on Bus 2's kit, not Bus 1's (hub job 126 gap 2).
    const switchName = before.has(device.id) ? "" : (paneled.patch?.switch ?? "").trim();
    const toSwitch = switchName ? renamed.get(switchName.toLowerCase()) : undefined;
    return toSwitch ? { ...paneled, patch: { ...paneled.patch, switch: toSwitch } } : paneled;
  });
}
