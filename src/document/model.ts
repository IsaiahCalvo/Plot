import { validatePlotName } from "./names.ts";
import {
  drawingScaleLabel,
  emptyTitleBlock,
  emptyViewport,
  findSheet,
  isSheetKind,
  sheetTemplateOf,
  viewportBoxInches,
  allSheets,
  type Sheet,
  type SheetKind,
  type TitleBlock,
  type TitleBlockEdit,
  type Viewport,
  type RevisionRow,
} from "./sheet.ts";
import { ARCH_D_PAPER, EDC_ARCH_D_TEMPLATE, EDC_ARCH_D_TEMPLATE_ID } from "./template.ts";
import {
  applyCalibrationToUnderlay,
  sameUnderlaySource,
  type CalibrateDrawingScaleInput,
} from "./scale.ts";
import {
  buildUnderlay,
  nudgeUnderlayPlacement,
  type PlaceUnderlayInput,
  type Underlay,
  type UnderlayPageScale,
  type UnderlayPlacement,
  type UnderlaySource,
} from "./underlay.ts";
import {
  createUnplacedDeviceOn,
  deleteDeviceOn,
  dropDeviceOn,
  emptyDeviceCatalog,
  isDeviceDeleteMode,
  parseDeviceCatalog,
  requireBuildingFloor,
  retagDevicesOnSheetFloor,
  type Device,
  type DeviceDeleteMode,
  type Stencil,
} from "./device.ts";
import {
  addMarkerOn,
  addNoteItemOn,
  addNotesOn,
  deleteMarkerOn,
  deleteNoteOn,
  editNoteOn,
  emptySelection,
  moveNotesOn,
  pruneSelection,
  requireNoteNumber,
  requireNoteText,
  resizeNotesOn,
  retargetMarkerOn,
  selectMarkerOn,
  selectNoteOn,
  setMarkerPuffOn,
  type Marker,
  type Note,
  type NotesFrame,
  type PlotSelection,
} from "./notes.ts";

export const PLOT_KIND = "plot.plt" as const;
export const PLOT_VERSION = 1 as const;
export const PLOT_EXTENSION = ".plt" as const;

export type { Sheet, SheetKind, TitleBlock, TitleBlockEdit, Viewport, RevisionRow } from "./sheet.ts";
export type { Underlay, UnderlayKind, UnderlayPageScale, UnderlayPlacement, UnderlaySource, UnderlaySourceUnit } from "./underlay.ts";
export type { CalibrateDrawingScaleInput, ScaleApplyScope, ScalePoint } from "./scale.ts";
export type {
  Block,
  Category,
  Device,
  DeviceDeleteMode,
  DevicePlacement,
  FigureId,
  Series,
  SeriesPiece,
  Stencil,
} from "./device.ts";
export {
  highlightedMarkerIds,
  highlightedNoteId,
  markerNumber,
  NOTES_HEADING,
  type Marker,
  type Note,
  type NotesFrame,
  type PlotSelection,
} from "./notes.ts";

export const SECTION_LETTERS = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
] as const;

export type SectionLetter = (typeof SECTION_LETTERS)[number];

export const SECTION_TITLES: { readonly [Letter in SectionLetter]: string } = {
  A: "Cover",
  B: "Floor plans",
  C: "Risers",
  D: "",
  E: "",
  F: "",
  G: "",
  H: "",
  I: "",
  J: "",
  K: "",
  L: "",
  M: "",
  N: "",
  O: "",
  P: "",
  Q: "",
  R: "",
  S: "",
  T: "",
  U: "",
  V: "",
  W: "",
  X: "",
  Y: "",
  Z: "",
};

export type Section = {
  readonly letter: SectionLetter;
  readonly title: string;
  readonly sheets: readonly Sheet[];
};

export type Project = {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type PlotDocument = {
  readonly kind: typeof PLOT_KIND;
  readonly version: typeof PLOT_VERSION;
  readonly project: Project;
  readonly sections: readonly Section[];
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly deviceDeleteMode: DeviceDeleteMode;
  readonly selection: PlotSelection;
};

export type PlotAction =
  | { readonly type: "renameProject"; readonly name: string }
  | { readonly type: "createSheet"; readonly section: SectionLetter; readonly name?: string; readonly buildingFloor?: number }
  | { readonly type: "setSheetBuildingFloor"; readonly sheetId: string; readonly buildingFloor: number }
  | { readonly type: "editTitleBlockField"; readonly sheetId: string; readonly edit: TitleBlockEdit }
  | ({ readonly type: "placeUnderlay"; readonly sheetId: string } & PlaceUnderlayInput)
  | { readonly type: "nudgeUnderlay"; readonly sheetId: string; readonly xIn: number; readonly yIn: number }
  | ({ readonly type: "calibrateDrawingScale"; readonly sheetId: string } & CalibrateDrawingScaleInput)
  | { readonly type: "dropDevice"; readonly sheetId: string; readonly blockId: string; readonly xIn: number; readonly yIn: number }
  | { readonly type: "createUnplacedDevice"; readonly blockId: string; readonly buildingFloor?: number }
  | { readonly type: "deleteDevice"; readonly deviceId: string; readonly mode?: DeviceDeleteMode }
  | { readonly type: "addNotes"; readonly sheetId: string }
  | { readonly type: "addNoteItem"; readonly sheetId: string; readonly text?: string }
  | { readonly type: "editNote"; readonly sheetId: string; readonly noteId: string; readonly number?: number; readonly text?: string }
  | { readonly type: "deleteNote"; readonly sheetId: string; readonly noteId: string }
  | { readonly type: "moveNotes"; readonly sheetId: string; readonly xIn: number; readonly yIn: number }
  | { readonly type: "resizeNotes"; readonly sheetId: string; readonly widthIn: number; readonly heightIn: number }
  | { readonly type: "addMarker"; readonly sheetId: string; readonly noteId: string; readonly xIn: number; readonly yIn: number; readonly puff?: boolean }
  | { readonly type: "retargetMarker"; readonly sheetId: string; readonly markerId: string; readonly noteId: string }
  | { readonly type: "setMarkerPuff"; readonly sheetId: string; readonly markerId: string; readonly puff: boolean }
  | { readonly type: "deleteMarker"; readonly sheetId: string; readonly markerId: string }
  | { readonly type: "selectNote"; readonly sheetId: string; readonly noteId: string | null }
  | { readonly type: "selectMarker"; readonly sheetId: string; readonly markerId: string | null };

export class PlotDocumentError extends Error {
  readonly name = "PlotDocumentError";
}

function requireProjectName(name: string): string {
  try {
    return validatePlotName(name, "Project name");
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Project name is invalid");
  }
}

function nowIso(now: Date | undefined): string {
  return (now ?? new Date()).toISOString();
}

export function emptySections(): Section[] {
  return SECTION_LETTERS.map((letter) => ({
    letter,
    title: SECTION_TITLES[letter],
    sheets: [],
  }));
}

export function createProject(input: { name: string; now?: Date }): PlotDocument {
  const name = requireProjectName(input.name);
  const timestamp = nowIso(input.now);
  const catalog = emptyDeviceCatalog();
  return {
    kind: PLOT_KIND,
    version: PLOT_VERSION,
    project: {
      id: crypto.randomUUID(),
      name,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    sections: emptySections(),
    stencil: catalog.stencil,
    devices: catalog.devices,
    deviceDeleteMode: catalog.deviceDeleteMode,
    selection: emptySelection(),
  };
}

function kindForSection(letter: SectionLetter): SheetKind {
  return letter === "A" ? "cover" : "plan";
}

function usedSheetIds(document: PlotDocument): Set<string> {
  return new Set(document.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id)));
}

export function nextSheetId(document: PlotDocument, letter: SectionLetter): string {
  const used = usedSheetIds(document);
  let n = (document.sections.find((section) => section.letter === letter)?.sheets.length ?? 0) + 1;
  let id = `${letter}${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${letter}${n}`;
  }
  return id;
}

function createSheetOn(input: {
  document: PlotDocument;
  section: SectionLetter;
  name?: string;
  buildingFloor?: number;
  now?: Date;
}): PlotDocument {
  const { document, section: letter } = input;
  if (!isSectionLetter(letter)) {
    throw new PlotDocumentError(`Unknown Section: ${letter}`);
  }
  let buildingFloor = 1;
  try {
    buildingFloor = requireBuildingFloor(input.buildingFloor ?? 1);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Building floor is invalid");
  }
  const id = nextSheetId(document, letter);
  const drawingTitle = input.name?.trim() ? input.name.trim() : `Sheet ${id}`;
  const sheet: Sheet = {
    id,
    name: drawingTitle,
    kind: kindForSection(letter),
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    titleBlock: emptyTitleBlock({
      projectName: document.project.name,
      drawingTitle,
      template: EDC_ARCH_D_TEMPLATE,
    }),
    viewport: emptyViewport(),
    buildingFloor,
    notes: null,
    markers: [],
  };
  return {
    ...document,
    project: { ...document.project, updatedAt: nowIso(input.now) },
    sections: document.sections.map((section) =>
      section.letter === letter ? { ...section, sheets: [...section.sheets, sheet] } : section,
    ),
  };
}

function editTitleBlockOn(input: {
  document: PlotDocument;
  sheetId: string;
  edit: TitleBlockEdit;
  now?: Date;
}): PlotDocument {
  const current = findSheet(input.document, input.sheetId);
  if (!current) {
    throw new PlotDocumentError(`Sheet ${input.sheetId} is not in this Project`);
  }
  const titleBlock = applyTitleBlockEdit(current.titleBlock, input.edit);
  const name = input.edit.field === "drawingTitle" ? titleBlock.drawingTitle || current.name : current.name;
  return {
    ...input.document,
    project: { ...input.document.project, updatedAt: nowIso(input.now) },
    sections: input.document.sections.map((section) => ({
      ...section,
      sheets: section.sheets.map((sheet) =>
        sheet.id === input.sheetId ? { ...sheet, name, titleBlock } : sheet,
      ),
    })),
  };
}

function updateSheet(document: PlotDocument, sheetId: string, next: Sheet, now?: Date): PlotDocument {
  return {
    ...document,
    project: { ...document.project, updatedAt: nowIso(now) },
    sections: document.sections.map((section) => ({
      ...section,
      sheets: section.sheets.map((sheet) => (sheet.id === sheetId ? next : sheet)),
    })),
  };
}

function requireSheet(document: PlotDocument, sheetId: string): Sheet {
  const current = findSheet(document, sheetId);
  if (!current) {
    throw new PlotDocumentError(`Sheet ${sheetId} is not in this Project`);
  }
  return current;
}

function placeUnderlayOn(input: {
  document: PlotDocument;
  sheetId: string;
  source: PlaceUnderlayInput;
  now?: Date;
}): PlotDocument {
  const current = requireSheet(input.document, input.sheetId);
  let underlay: Underlay;
  try {
    underlay = buildUnderlay({
      ...input.source,
      viewport: viewportBoxInches(current),
    });
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Underlay could not be placed");
  }
  return updateSheet(
    input.document,
    input.sheetId,
    { ...current, viewport: { drawingScale: null, underlay } },
    input.now,
  );
}

function nudgeUnderlayOn(input: {
  document: PlotDocument;
  sheetId: string;
  xIn: number;
  yIn: number;
  now?: Date;
}): PlotDocument {
  const current = requireSheet(input.document, input.sheetId);
  if (!current.viewport.underlay) {
    throw new PlotDocumentError(`Sheet ${input.sheetId} has no Underlay to nudge`);
  }
  let underlay: Underlay;
  try {
    underlay = nudgeUnderlayPlacement(current.viewport.underlay, input.xIn, input.yIn);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Underlay could not be nudged");
  }
  return updateSheet(
    input.document,
    input.sheetId,
    { ...current, viewport: { ...current.viewport, underlay } },
    input.now,
  );
}

function calibrateDrawingScaleOn(input: {
  document: PlotDocument;
  sheetId: string;
  calibration: CalibrateDrawingScaleInput;
  now?: Date;
}): PlotDocument {
  const current = requireSheet(input.document, input.sheetId);
  if (!current.viewport.underlay) {
    throw new PlotDocumentError("Place an Underlay before you set Drawing Scale");
  }
  const paper = current.template.paper;
  const titleBlock = current.titleBlock;
  let calibrated: { underlay: Underlay; label: string; pages: readonly number[] };
  try {
    calibrated = applyCalibrationToUnderlay(current.viewport.underlay, input.calibration);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Drawing Scale could not be set");
  }
  if (current.template.paper.widthIn !== paper.widthIn || current.template.paper.heightIn !== paper.heightIn) {
    throw new PlotDocumentError("Drawing Scale must not change the paper");
  }
  if (current.titleBlock !== titleBlock) {
    throw new PlotDocumentError("Drawing Scale must not change the title block");
  }

  const appliesHere = calibrated.pages.includes(current.viewport.underlay.source.page);
  let next = updateSheet(
    input.document,
    input.sheetId,
    {
      ...current,
      viewport: {
        drawingScale: appliesHere ? calibrated.label : current.viewport.drawingScale,
        underlay: calibrated.underlay,
      },
    },
    input.now,
  );

  for (const sheet of allSheets(next)) {
    if (sheet.id === input.sheetId) {
      continue;
    }
    const underlay = sheet.viewport.underlay;
    if (!underlay || !sameUnderlaySource(underlay.source, calibrated.underlay.source)) {
      continue;
    }
    if (!calibrated.pages.includes(underlay.source.page)) {
      continue;
    }
    const copied = {
      ...underlay,
      pageScales: calibrated.underlay.pageScales,
    };
    next = updateSheet(
      next,
      sheet.id,
      {
        ...sheet,
        viewport: { drawingScale: calibrated.label, underlay: copied },
      },
      input.now,
    );
  }

  const after = requireSheet(next, input.sheetId);
  if (after.template.paper.widthIn !== 36 || after.template.paper.heightIn !== 24) {
    throw new PlotDocumentError("Drawing Scale must not change Arch D paper");
  }
  if (JSON.stringify(after.titleBlock) !== JSON.stringify(current.titleBlock)) {
    throw new PlotDocumentError("Drawing Scale must not change the title block");
  }
  return next;
}

function withDevices(
  document: PlotDocument,
  devices: readonly Device[],
  now?: Date,
  extra?: { deviceDeleteMode?: DeviceDeleteMode },
): PlotDocument {
  return {
    ...document,
    project: { ...document.project, updatedAt: nowIso(now) },
    devices,
    deviceDeleteMode: extra?.deviceDeleteMode ?? document.deviceDeleteMode,
  };
}

function wrapDeviceError<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Device action failed");
  }
}

function wrapNotesError<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    if (error instanceof PlotDocumentError) {
      throw error;
    }
    throw new PlotDocumentError(error instanceof Error ? error.message : "Notes action failed");
  }
}

function withSheetSelection(
  document: PlotDocument,
  sheetId: string,
  now: Date | undefined,
  work: (sheet: Sheet) => { sheet: Sheet; selection?: PlotSelection },
): PlotDocument {
  const current = requireSheet(document, sheetId);
  const result = wrapNotesError(() => work(current));
  const selection = pruneSelection(result.selection ?? document.selection, result.sheet);
  return {
    ...updateSheet(document, sheetId, result.sheet, now),
    selection,
  };
}

function setSheetBuildingFloorOn(input: {
  document: PlotDocument;
  sheetId: string;
  buildingFloor: number;
  now?: Date;
}): PlotDocument {
  const current = requireSheet(input.document, input.sheetId);
  const buildingFloor = wrapDeviceError(() => requireBuildingFloor(input.buildingFloor));
  const devices = wrapDeviceError(() =>
    retagDevicesOnSheetFloor({
      stencil: input.document.stencil,
      devices: input.document.devices,
      sheetId: input.sheetId,
      buildingFloor,
    }),
  );
  return {
    ...updateSheet(input.document, input.sheetId, { ...current, buildingFloor }, input.now),
    devices,
  };
}

function dropDeviceActionOn(input: {
  document: PlotDocument;
  sheetId: string;
  blockId: string;
  xIn: number;
  yIn: number;
  now?: Date;
}): PlotDocument {
  const sheet = requireSheet(input.document, input.sheetId);
  const devices = wrapDeviceError(() =>
    dropDeviceOn({
      stencil: input.document.stencil,
      devices: input.document.devices,
      sheet,
      blockId: input.blockId,
      xIn: input.xIn,
      yIn: input.yIn,
    }),
  );
  return withDevices(input.document, devices, input.now);
}

function createUnplacedDeviceActionOn(input: {
  document: PlotDocument;
  blockId: string;
  buildingFloor?: number;
  now?: Date;
}): PlotDocument {
  const devices = wrapDeviceError(() =>
    createUnplacedDeviceOn({
      stencil: input.document.stencil,
      devices: input.document.devices,
      blockId: input.blockId,
      buildingFloor: input.buildingFloor ?? 1,
    }),
  );
  return withDevices(input.document, devices, input.now);
}

function deleteDeviceActionOn(input: {
  document: PlotDocument;
  deviceId: string;
  mode?: DeviceDeleteMode;
  now?: Date;
}): PlotDocument {
  const mode = input.mode ?? input.document.deviceDeleteMode;
  if (!isDeviceDeleteMode(mode)) {
    throw new PlotDocumentError("Delete must choose resequence or leave a gap");
  }
  const result = wrapDeviceError(() =>
    deleteDeviceOn({
      stencil: input.document.stencil,
      devices: input.document.devices,
      deviceId: input.deviceId,
      mode,
    }),
  );
  return withDevices(input.document, result.devices, input.now, { deviceDeleteMode: result.mode });
}

function applyTitleBlockEdit(titleBlock: TitleBlock, edit: TitleBlockEdit): TitleBlock {
  switch (edit.field) {
    case "forRecord":
      return { ...titleBlock, forRecord: edit.value };
    case "revision": {
      if (edit.row < 0 || edit.row >= titleBlock.revisions.length) {
        throw new PlotDocumentError("Revision row is out of range");
      }
      return {
        ...titleBlock,
        revisions: titleBlock.revisions.map((row, index) =>
          index === edit.row ? { ...row, [edit.column]: edit.value } : row,
        ),
      };
    }
    default:
      return { ...titleBlock, [edit.field]: edit.value };
  }
}

export function applyAction(input: {
  document: PlotDocument;
  action: PlotAction;
  now?: Date;
}): PlotDocument {
  const { document, action } = input;
  switch (action.type) {
    case "renameProject": {
      return {
        ...document,
        project: {
          ...document.project,
          name: requireProjectName(action.name),
          updatedAt: nowIso(input.now),
        },
      };
    }
    case "createSheet":
      return createSheetOn({
        document,
        section: action.section,
        name: action.name,
        buildingFloor: action.buildingFloor,
        now: input.now,
      });
    case "setSheetBuildingFloor":
      return setSheetBuildingFloorOn({
        document,
        sheetId: action.sheetId,
        buildingFloor: action.buildingFloor,
        now: input.now,
      });
    case "dropDevice":
      return dropDeviceActionOn({
        document,
        sheetId: action.sheetId,
        blockId: action.blockId,
        xIn: action.xIn,
        yIn: action.yIn,
        now: input.now,
      });
    case "createUnplacedDevice":
      return createUnplacedDeviceActionOn({
        document,
        blockId: action.blockId,
        buildingFloor: action.buildingFloor,
        now: input.now,
      });
    case "deleteDevice":
      return deleteDeviceActionOn({
        document,
        deviceId: action.deviceId,
        mode: action.mode,
        now: input.now,
      });
    case "editTitleBlockField":
      return editTitleBlockOn({
        document,
        sheetId: action.sheetId,
        edit: action.edit,
        now: input.now,
      });
    case "placeUnderlay": {
      const { type: _type, sheetId, ...source } = action;
      return placeUnderlayOn({
        document,
        sheetId,
        source,
        now: input.now,
      });
    }
    case "nudgeUnderlay":
      return nudgeUnderlayOn({
        document,
        sheetId: action.sheetId,
        xIn: action.xIn,
        yIn: action.yIn,
        now: input.now,
      });
    case "calibrateDrawingScale": {
      const { type: _type, sheetId, ...calibration } = action;
      return calibrateDrawingScaleOn({
        document,
        sheetId,
        calibration,
        now: input.now,
      });
    }
    case "addNotes":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: addNotesOn(sheet) }));
    case "addNoteItem":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: addNoteItemOn(sheet, action.text ?? ""),
      }));
    case "editNote":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: editNoteOn(sheet, { noteId: action.noteId, number: action.number, text: action.text }),
      }));
    case "deleteNote":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: deleteNoteOn(sheet, action.noteId),
      }));
    case "moveNotes":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: moveNotesOn(sheet, action.xIn, action.yIn),
      }));
    case "resizeNotes":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: resizeNotesOn(sheet, action.widthIn, action.heightIn),
      }));
    case "addMarker":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: addMarkerOn(sheet, {
          noteId: action.noteId,
          xIn: action.xIn,
          yIn: action.yIn,
          puff: action.puff,
        }),
      }));
    case "retargetMarker":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: retargetMarkerOn(sheet, action.markerId, action.noteId),
      }));
    case "setMarkerPuff":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: setMarkerPuffOn(sheet, action.markerId, action.puff),
      }));
    case "deleteMarker":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: deleteMarkerOn(sheet, action.markerId),
      }));
    case "selectNote":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) =>
        selectNoteOn(sheet, document.selection, action.noteId),
      );
    case "selectMarker":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) =>
        selectMarkerOn(sheet, document.selection, action.markerId),
      );
    default: {
      const _exhaustive: never = action;
      throw new PlotDocumentError(`Unknown action: ${String(_exhaustive)}`);
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSectionLetter(value: unknown): value is SectionLetter {
  return typeof value === "string" && (SECTION_LETTERS as readonly string[]).includes(value);
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new PlotDocumentError(`${label} is invalid`);
  }
  return value;
}

function parseRevisionRow(value: unknown): RevisionRow {
  if (!isRecord(value)) {
    throw new PlotDocumentError("PLT revision row is invalid");
  }
  return {
    number: requireString(value.number, "Revision #"),
    date: requireString(value.date, "Revision date"),
    description: requireString(value.description, "Revision description"),
    by: requireString(value.by, "Revision by"),
  };
}

function parseTitleBlock(value: unknown, fallback: { projectName: string; drawingTitle: string }): TitleBlock {
  if (!isRecord(value)) {
    return emptyTitleBlock(fallback);
  }
  return {
    systemsDescription: requireString(value.systemsDescription, "Systems Description"),
    projectName: requireString(value.projectName, "Title-block project name"),
    site: requireString(value.site, "Site"),
    address: requireString(value.address, "Address"),
    drawingTitle: requireString(value.drawingTitle, "Drawing title"),
    companyAddress: requireString(value.companyAddress, "Company address"),
    companyPhone: requireString(value.companyPhone, "Company phone"),
    companySite: requireString(value.companySite, "Company site"),
    legalLine: requireString(value.legalLine, "Legal line"),
    forRecord: typeof value.forRecord === "boolean" ? value.forRecord : false,
    revisions: Array.isArray(value.revisions) ? value.revisions.map(parseRevisionRow) : emptyTitleBlock(fallback).revisions,
  };
}

function parseUnderlaySource(value: unknown): UnderlaySource {
  if (!isRecord(value)) {
    throw new PlotDocumentError("PLT Underlay source is invalid");
  }
  const kind = value.kind;
  if (kind !== "pdf" && kind !== "image") {
    throw new PlotDocumentError("PLT Underlay kind is invalid");
  }
  const unit = value.unit;
  if (unit !== "px" && unit !== "pdfUser") {
    throw new PlotDocumentError("PLT Underlay source unit is invalid");
  }
  const page = value.page;
  if (typeof page !== "number" || !Number.isInteger(page) || page < 1) {
    throw new PlotDocumentError("PLT Underlay page is invalid");
  }
  const pageCount = value.pageCount === undefined ? 1 : value.pageCount;
  if (typeof pageCount !== "number" || !Number.isInteger(pageCount) || pageCount < 1) {
    throw new PlotDocumentError("PLT Underlay page count is invalid");
  }
  const width = value.width;
  const height = value.height;
  if (typeof width !== "number" || !Number.isFinite(width) || width <= 0) {
    throw new PlotDocumentError("PLT Underlay source width is invalid");
  }
  if (typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
    throw new PlotDocumentError("PLT Underlay source height is invalid");
  }
  return {
    kind,
    fileName: requireString(value.fileName, "Underlay file name"),
    mimeType: requireString(value.mimeType, "Underlay MIME type"),
    bytesBase64: requireString(value.bytesBase64, "Underlay bytes"),
    page,
    pageCount,
    width,
    height,
    unit,
  };
}

function parseUnderlayPlacement(value: unknown): UnderlayPlacement {
  if (!isRecord(value)) {
    throw new PlotDocumentError("PLT Underlay placement is invalid");
  }
  const xIn = value.xIn;
  const yIn = value.yIn;
  const widthIn = value.widthIn;
  const heightIn = value.heightIn;
  if (typeof xIn !== "number" || !Number.isFinite(xIn)) {
    throw new PlotDocumentError("PLT Underlay X is invalid");
  }
  if (typeof yIn !== "number" || !Number.isFinite(yIn)) {
    throw new PlotDocumentError("PLT Underlay Y is invalid");
  }
  if (typeof widthIn !== "number" || !Number.isFinite(widthIn) || widthIn <= 0) {
    throw new PlotDocumentError("PLT Underlay width is invalid");
  }
  if (typeof heightIn !== "number" || !Number.isFinite(heightIn) || heightIn <= 0) {
    throw new PlotDocumentError("PLT Underlay height is invalid");
  }
  return { xIn, yIn, widthIn, heightIn };
}

function parseScaleUv(value: unknown, label: string): { u: number; v: number } {
  if (!isRecord(value)) {
    throw new PlotDocumentError(`${label} is invalid`);
  }
  const u = value.u;
  const v = value.v;
  if (typeof u !== "number" || !Number.isFinite(u) || typeof v !== "number" || !Number.isFinite(v)) {
    throw new PlotDocumentError(`${label} is invalid`);
  }
  return { u, v };
}

function parsePageScale(value: unknown): UnderlayPageScale {
  if (!isRecord(value)) {
    throw new PlotDocumentError("PLT Drawing Scale page is invalid");
  }
  const page = value.page;
  const paperInPerWorldIn = value.paperInPerWorldIn;
  const worldInches = value.worldInches;
  if (typeof page !== "number" || !Number.isInteger(page) || page < 1) {
    throw new PlotDocumentError("PLT Drawing Scale page is invalid");
  }
  if (typeof paperInPerWorldIn !== "number" || !Number.isFinite(paperInPerWorldIn) || paperInPerWorldIn <= 0) {
    throw new PlotDocumentError("PLT Drawing Scale ratio is invalid");
  }
  if (typeof worldInches !== "number" || !Number.isFinite(worldInches) || worldInches <= 0) {
    throw new PlotDocumentError("PLT Drawing Scale length is invalid");
  }
  return {
    page,
    label: requireString(value.label, "Drawing Scale"),
    paperInPerWorldIn,
    worldInches,
    a: parseScaleUv(value.a, "Drawing Scale first point"),
    b: parseScaleUv(value.b, "Drawing Scale second point"),
  };
}

function parseUnderlay(value: unknown): Underlay | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!isRecord(value)) {
    throw new PlotDocumentError("PLT Underlay is invalid");
  }
  const pageScales = Array.isArray(value.pageScales) ? value.pageScales.map(parsePageScale) : [];
  return {
    source: parseUnderlaySource(value.source),
    placement: parseUnderlayPlacement(value.placement),
    pageScales,
  };
}

function parseViewport(value: unknown): Viewport {
  if (!isRecord(value)) {
    return emptyViewport();
  }
  let drawingScale: string | null = null;
  if (value.drawingScale !== null && value.drawingScale !== undefined) {
    if (typeof value.drawingScale !== "string") {
      throw new PlotDocumentError("Drawing Scale is invalid");
    }
    drawingScale = value.drawingScale;
  }
  return { drawingScale, underlay: parseUnderlay(value.underlay) };
}

function parseNote(value: unknown): Note {
  if (!isRecord(value) || typeof value.id !== "string") {
    throw new PlotDocumentError("PLT Note is invalid");
  }
  try {
    return {
      id: value.id,
      number: requireNoteNumber(value.number as number),
      text: requireNoteText(typeof value.text === "string" ? value.text : ""),
    };
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "PLT Note is invalid");
  }
}

function parseNotesFrame(value: unknown): NotesFrame | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!isRecord(value)) {
    throw new PlotDocumentError("PLT Notes are invalid");
  }
  const xIn = value.xIn;
  const yIn = value.yIn;
  const widthIn = value.widthIn;
  const heightIn = value.heightIn;
  if (
    typeof xIn !== "number" ||
    !Number.isFinite(xIn) ||
    typeof yIn !== "number" ||
    !Number.isFinite(yIn) ||
    typeof widthIn !== "number" ||
    !Number.isFinite(widthIn) ||
    widthIn <= 0 ||
    typeof heightIn !== "number" ||
    !Number.isFinite(heightIn) ||
    heightIn <= 0
  ) {
    throw new PlotDocumentError("PLT Notes frame is invalid");
  }
  if (!Array.isArray(value.notes)) {
    throw new PlotDocumentError("PLT Notes list is invalid");
  }
  return { xIn, yIn, widthIn, heightIn, notes: value.notes.map(parseNote) };
}

function parseMarker(value: unknown): Marker {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.noteId !== "string") {
    throw new PlotDocumentError("PLT Marker is invalid");
  }
  const xIn = value.xIn;
  const yIn = value.yIn;
  if (typeof xIn !== "number" || !Number.isFinite(xIn) || typeof yIn !== "number" || !Number.isFinite(yIn)) {
    throw new PlotDocumentError("PLT Marker point is invalid");
  }
  return { id: value.id, noteId: value.noteId, xIn, yIn, puff: value.puff === true };
}

function parseSelection(value: unknown): PlotSelection {
  if (value === null || value === undefined) {
    return emptySelection();
  }
  if (!isRecord(value) || typeof value.kind !== "string") {
    throw new PlotDocumentError("PLT selection is invalid");
  }
  if (value.kind === "none") {
    return emptySelection();
  }
  if (value.kind === "note" && typeof value.sheetId === "string" && typeof value.noteId === "string") {
    return { kind: "note", sheetId: value.sheetId, noteId: value.noteId };
  }
  if (value.kind === "marker" && typeof value.sheetId === "string" && typeof value.markerId === "string") {
    return { kind: "marker", sheetId: value.sheetId, markerId: value.markerId };
  }
  throw new PlotDocumentError("PLT selection is invalid");
}

function parseSheet(value: unknown, projectName: string): Sheet {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") {
    throw new PlotDocumentError("PLT Sheet is invalid");
  }
  const kind = isSheetKind(value.kind) ? value.kind : "plan";
  const templateRecord = isRecord(value.template) ? value.template : null;
  const paperRecord = templateRecord && isRecord(templateRecord.paper) ? templateRecord.paper : null;
  const template = {
    id: typeof templateRecord?.id === "string" ? templateRecord.id : EDC_ARCH_D_TEMPLATE_ID,
    paper: {
      name: "Arch D" as const,
      widthIn: paperRecord?.widthIn === 36 ? (36 as const) : ARCH_D_PAPER.widthIn,
      heightIn: paperRecord?.heightIn === 24 ? (24 as const) : ARCH_D_PAPER.heightIn,
    },
  };
  let buildingFloor = 1;
  if (value.buildingFloor !== undefined) {
    if (typeof value.buildingFloor !== "number" || !Number.isInteger(value.buildingFloor) || value.buildingFloor < 1) {
      throw new PlotDocumentError("PLT building floor is invalid");
    }
    buildingFloor = value.buildingFloor;
  }
  return {
    id: value.id,
    name: value.name,
    kind,
    template,
    titleBlock: parseTitleBlock(value.titleBlock, { projectName, drawingTitle: value.name }),
    viewport: parseViewport(value.viewport),
    buildingFloor,
    notes: parseNotesFrame(value.notes),
    markers: Array.isArray(value.markers) ? value.markers.map(parseMarker) : [],
  };
}

function parseSection(value: unknown, projectName: string): Section {
  if (!isRecord(value) || !isSectionLetter(value.letter) || typeof value.title !== "string") {
    throw new PlotDocumentError("PLT Section is invalid");
  }
  if (!Array.isArray(value.sheets)) {
    throw new PlotDocumentError(`Section ${value.letter} is missing Sheets`);
  }
  return {
    letter: value.letter,
    title: value.title,
    sheets: value.sheets.map((sheet) => parseSheet(sheet, projectName)),
  };
}

function withEmptySlots(sections: readonly Section[]): Section[] {
  const byLetter = new Map(sections.map((section) => [section.letter, section]));
  if (byLetter.size !== sections.length) {
    throw new PlotDocumentError("PLT has duplicate Section letters");
  }
  return emptySections().map((slot) => byLetter.get(slot.letter) ?? slot);
}

export function parsePlot(text: string): PlotDocument {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new PlotDocumentError("PLT is not valid JSON");
  }
  if (!isRecord(raw)) {
    throw new PlotDocumentError("PLT root must be an object");
  }
  if (raw.kind !== PLOT_KIND) {
    throw new PlotDocumentError("File is not a PLT");
  }
  if (raw.version !== PLOT_VERSION) {
    throw new PlotDocumentError(`Unsupported PLT version: ${String(raw.version)}`);
  }
  if (!isRecord(raw.project)) {
    throw new PlotDocumentError("PLT is missing a Project");
  }
  const { id, name, createdAt, updatedAt } = raw.project;
  if (
    typeof id !== "string" ||
    typeof name !== "string" ||
    typeof createdAt !== "string" ||
    typeof updatedAt !== "string"
  ) {
    throw new PlotDocumentError("PLT Project is invalid");
  }
  if (!Array.isArray(raw.sections)) {
    throw new PlotDocumentError("PLT is missing Sections");
  }
  let catalog;
  try {
    catalog = parseDeviceCatalog(raw);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "PLT Devices are invalid");
  }
  const parsed: PlotDocument = {
    kind: PLOT_KIND,
    version: PLOT_VERSION,
    project: { id, name, createdAt, updatedAt },
    sections: withEmptySlots(raw.sections.map((section) => parseSection(section, name))),
    stencil: catalog.stencil,
    devices: catalog.devices,
    deviceDeleteMode: catalog.deviceDeleteMode,
    selection: emptySelection(),
  };
  const incoming = parseSelection(raw.selection);
  const selectedSheet = incoming.kind === "none" ? undefined : findSheet(parsed, incoming.sheetId);
  return { ...parsed, selection: pruneSelection(incoming, selectedSheet) };
}

export function serializePlot(document: PlotDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}

export function sectionLettersOf(document: PlotDocument): SectionLetter[] {
  return document.sections.map((section) => section.letter);
}

export function drawingScaleOf(sheet: Sheet): string {
  return drawingScaleLabel(sheet);
}
