import { copyPlacedDevicesToSheet, type Device, type Stencil } from "./device.ts";
import type { DimensionLink } from "./dimension.ts";
import type { Marker, NotesFrame } from "./notes.ts";
import type { Shape } from "./shapes.ts";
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
  return shapes.map((shape) => {
    const copy = cloneValue(shape);
    const geom = copy.geom.kind === "dimension" ? { ...copy.geom, aLink: relink(copy.geom.aLink), bLink: relink(copy.geom.bLink) } : copy.geom;
    return { ...copy, geom, id: ids.get(shape.id)! };
  });
}

/**
 * After Devices came along to the new Sheet, a Dimension tied to a source
 * Device is tied to its copy (same Block, same spot). Without the Devices the
 * tie is dropped and the Dimension keeps its measured points.
 */
export function relinkDuplicatedDevices(sheet: Sheet, source: readonly Device[], copies: readonly Device[]): Sheet {
  if (!sheet.shapes.some((shape) => shape.geom.kind === "dimension")) {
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
  return {
    ...sheet,
    shapes: sheet.shapes.map((shape) =>
      shape.geom.kind === "dimension" ? { ...shape, geom: { ...shape.geom, aLink: relink(shape.geom.aLink), bLink: relink(shape.geom.bLink) } } : shape,
    ),
  };
}

export function cloneSheetForDuplicate(input: {
  source: Sheet;
  id: string;
  buildingFloor: number;
}): Sheet {
  const clonedNotes = cloneNotes(input.source.notes);
  // A name he typed comes along; the default one follows the new id, so B2
  // is not called "Sheet B1".
  const stock = `Sheet ${input.source.id}`;
  const own = (value: string): string => (value === stock ? `Sheet ${input.id}` : value);
  const titleBlock = cloneValue(input.source.titleBlock);
  return {
    id: input.id,
    name: own(input.source.name),
    kind: input.source.kind,
    template: cloneValue(input.source.template),
    titleBlock: { ...titleBlock, drawingTitle: own(titleBlock.drawingTitle) },
    viewport: cloneValue(input.source.viewport),
    buildingFloor: input.buildingFloor,
    notes: clonedNotes.notes,
    sheetTable: input.source.sheetTable ? { ...input.source.sheetTable } : null,
    views: input.source.views.map((view) => ({ ...view, id: newId() })),
    markers: cloneMarkers(input.source.markers, clonedNotes.noteIds),
    shapes: cloneShapes(input.source.shapes),
    layerStates: cloneValue(input.source.layerStates),
  };
}

export function devicesAfterDuplicate(input: {
  stencil: Stencil;
  devices: readonly Device[];
  sourceSheetId: string;
  targetSheetId: string;
  buildingFloor: number;
  bringDevices: boolean;
}): Device[] {
  if (input.bringDevices !== true) {
    return [...input.devices];
  }
  return copyPlacedDevicesToSheet(input);
}
