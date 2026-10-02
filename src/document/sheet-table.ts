import type { OpenScheduleKind } from "./schedule.ts";
import { isOpenScheduleKind } from "./schedule.ts";
import type { Sheet } from "./sheet.ts";

export const MIN_SHEET_TABLE_WIDTH_IN = 4;
export const MIN_SHEET_TABLE_HEIGHT_IN = 1.4;

export type SheetTable = {
  readonly kind: OpenScheduleKind;
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
};

export class SheetTableError extends Error {
  readonly name = "SheetTableError";
}

function requireFinite(value: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new SheetTableError(`${label} needs a number.`);
  }
  return value;
}

export function defaultSheetTable(kind: OpenScheduleKind): SheetTable {
  return { kind, xIn: 26.2, yIn: 0.55, widthIn: 8.6, heightIn: 8 };
}

export function clampSheetTable(
  paper: { widthIn: number; heightIn: number },
  box: { xIn: number; yIn: number; widthIn: number; heightIn: number },
): { xIn: number; yIn: number; widthIn: number; heightIn: number } {
  const widthIn = Math.min(Math.max(requireFinite(box.widthIn, "Table width"), MIN_SHEET_TABLE_WIDTH_IN), paper.widthIn);
  const heightIn = Math.min(Math.max(requireFinite(box.heightIn, "Table height"), MIN_SHEET_TABLE_HEIGHT_IN), paper.heightIn);
  const xIn = Math.min(Math.max(requireFinite(box.xIn, "Table X"), 0), paper.widthIn - widthIn);
  const yIn = Math.min(Math.max(requireFinite(box.yIn, "Table Y"), 0), paper.heightIn - heightIn);
  return { xIn, yIn, widthIn, heightIn };
}

export function placeSheetTable(sheet: Sheet, kind: OpenScheduleKind): Sheet {
  const box = clampSheetTable(sheet.template.paper, defaultSheetTable(kind));
  return { ...sheet, sheetTable: { kind, ...box } };
}

export function moveSheetTable(
  sheet: Sheet,
  box: { xIn: number; yIn: number; widthIn?: number; heightIn?: number },
): Sheet {
  if (!sheet.sheetTable) {
    throw new SheetTableError("Put a schedule on this Sheet first");
  }
  const next = clampSheetTable(sheet.template.paper, {
    xIn: box.xIn,
    yIn: box.yIn,
    widthIn: box.widthIn ?? sheet.sheetTable.widthIn,
    heightIn: box.heightIn ?? sheet.sheetTable.heightIn,
  });
  return { ...sheet, sheetTable: { ...sheet.sheetTable, ...next } };
}

export function parseSheetTable(value: unknown): SheetTable | null {
  if (value == null) {
    return null;
  }
  if (typeof value !== "object") {
    throw new SheetTableError("The table on one Sheet is damaged.");
  }
  const raw = value as Record<string, unknown>;
  if (!isOpenScheduleKind(raw.kind)) {
    throw new SheetTableError("The table on one Sheet is damaged: Plot can't tell which Schedule it shows.");
  }
  const box = clampSheetTable(
    { widthIn: 36, heightIn: 24 },
    {
      xIn: Number(raw.xIn),
      yIn: Number(raw.yIn),
      widthIn: Number(raw.widthIn),
      heightIn: Number(raw.heightIn),
    },
  );
  return { kind: raw.kind, ...box };
}
