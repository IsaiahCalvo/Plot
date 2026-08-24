import { validatePlotName } from "./names.ts";

export const PLOT_KIND = "plot.plt" as const;
export const PLOT_VERSION = 1 as const;
export const PLOT_EXTENSION = ".plt" as const;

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

export type Sheet = {
  readonly id: string;
  readonly name: string;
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

export type PlotAction = {
  readonly type: "renameProject";
  readonly name: string;
};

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
    default: {
      const _exhaustive: never = action.type;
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

function parseSheet(value: unknown): Sheet {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") {
    throw new PlotDocumentError("PLT Sheet is invalid");
  }
  return { id: value.id, name: value.name };
}

function parseSection(value: unknown): Section {
  if (!isRecord(value) || !isSectionLetter(value.letter) || typeof value.title !== "string") {
    throw new PlotDocumentError("PLT Section is invalid");
  }
  if (!Array.isArray(value.sheets)) {
    throw new PlotDocumentError(`Section ${value.letter} is missing Sheets`);
  }
  return {
    letter: value.letter,
    title: value.title,
    sheets: value.sheets.map(parseSheet),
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
    sections: withEmptySlots(raw.sections.map(parseSection)),
  };
}

export function serializePlot(document: PlotDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}

export function sectionLettersOf(document: PlotDocument): SectionLetter[] {
  return document.sections.map((section) => section.letter);
}
