import { copyPlacedDevicesToSheet, type Device, type Stencil } from "./device.ts";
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

function cloneShapes(shapes: readonly Shape[]): Shape[] {
  return shapes.map((shape) => ({
    ...cloneValue(shape),
    id: newId(),
  }));
}

export function cloneSheetForDuplicate(input: {
  source: Sheet;
  id: string;
  buildingFloor: number;
}): Sheet {
  const clonedNotes = cloneNotes(input.source.notes);
  return {
    id: input.id,
    name: input.source.name,
    kind: input.source.kind,
    template: cloneValue(input.source.template),
    titleBlock: cloneValue(input.source.titleBlock),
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
