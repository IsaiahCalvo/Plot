import { validatePlotName } from "./names.ts";
import {
  drawingScaleLabel,
  emptyTitleBlock,
  emptyViewport,
  findSheet,
  isSheetKind,
  sheetTemplateOf,
  type Sheet,
  type SheetKind,
  type TitleBlock,
  type TitleBlockEdit,
  type Viewport,
  type RevisionRow,
} from "./sheet.ts";
import { ARCH_D_PAPER, EDC_ARCH_D_TEMPLATE, EDC_ARCH_D_TEMPLATE_ID } from "./template.ts";

export const PLOT_KIND = "plot.plt" as const;
export const PLOT_VERSION = 1 as const;
export const PLOT_EXTENSION = ".plt" as const;

export type { Sheet, SheetKind, TitleBlock, TitleBlockEdit, Viewport, RevisionRow } from "./sheet.ts";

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
};

export type PlotAction =
  | { readonly type: "renameProject"; readonly name: string }
  | { readonly type: "createSheet"; readonly section: SectionLetter; readonly name?: string }
  | { readonly type: "editTitleBlockField"; readonly sheetId: string; readonly edit: TitleBlockEdit };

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
  now?: Date;
}): PlotDocument {
  const { document, section: letter } = input;
  if (!isSectionLetter(letter)) {
    throw new PlotDocumentError(`Unknown Section: ${letter}`);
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
        now: input.now,
      });
    case "editTitleBlockField":
      return editTitleBlockOn({
        document,
        sheetId: action.sheetId,
        edit: action.edit,
        now: input.now,
      });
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

function parseViewport(value: unknown): Viewport {
  if (!isRecord(value)) {
    return emptyViewport();
  }
  if (value.drawingScale === null || value.drawingScale === undefined) {
    return { drawingScale: null };
  }
  if (typeof value.drawingScale !== "string") {
    throw new PlotDocumentError("Drawing Scale is invalid");
  }
  return { drawingScale: value.drawingScale };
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
  return {
    id: value.id,
    name: value.name,
    kind,
    template,
    titleBlock: parseTitleBlock(value.titleBlock, { projectName, drawingTitle: value.name }),
    viewport: parseViewport(value.viewport),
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
  return {
    kind: PLOT_KIND,
    version: PLOT_VERSION,
    project: { id, name, createdAt, updatedAt },
    sections: withEmptySlots(raw.sections.map((section) => parseSection(section, name))),
  };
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
