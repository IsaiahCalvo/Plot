export const STRIP_WIDTH_IN = 22.9;
export const STRIP_HEIGHT_IN = 2.32;
/** The strip ends 19.6 pt from the paper's right edge on 11x17, as Schneider's does (x 1128.4 to 1204.4 pt). */
export const STRIP_RIGHT_IN = 0.05;
export const STRIP_INSET_Y_IN = 0.55;
export const STRIP_GAP_IN = 0.14;
export const BRAND_WIDTH_IN = 4.05;
export const META_WIDTH_IN = 3.2;
export const PROJECT_WIDTH_IN = 4.35;
export const REVISION_WIDTH_IN = 5.7;
export const MAIN_WIDTH_IN = STRIP_WIDTH_IN - STRIP_GAP_IN - BRAND_WIDTH_IN;
export const BLANK_WIDTH_IN = MAIN_WIDTH_IN - META_WIDTH_IN - PROJECT_WIDTH_IN - REVISION_WIDTH_IN;
/**
 * Two lines run straight across the strip (Isaiah, 2026-12-27: "It should be one line across"). The first is under
 * Systems Description and the REVISION head. The second halves the rest: over Drawing Number, Drawing Scale and
 * Drawing Title, and between two revision rows.
 */
export const SYSTEMS_HEIGHT_IN = 0.72;
export const REVISION_HEAD_HEIGHT_IN = SYSTEMS_HEIGHT_IN;
/** The strip less its two 1 px borders and the first band, halved. title-block.css writes the same sum. */
export const PROJECT_TITLE_HEIGHT_IN = (STRIP_HEIGHT_IN - 2 / 96 - SYSTEMS_HEIGHT_IN) / 2;

export type Box = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
};

const brandX = MAIN_WIDTH_IN + STRIP_GAP_IN;
const projectX = META_WIDTH_IN;
const blankX = projectX + PROJECT_WIDTH_IN;
const revisionX = blankX + BLANK_WIDTH_IN;

export const TITLE_STRIP_BOXES = {
  metadata: { x: 0, y: 0, w: META_WIDTH_IN, h: STRIP_HEIGHT_IN },
  titles: { x: projectX, y: 0, w: PROJECT_WIDTH_IN, h: STRIP_HEIGHT_IN },
  blank: { x: blankX, y: 0, w: BLANK_WIDTH_IN, h: STRIP_HEIGHT_IN },
  revision: { x: revisionX, y: 0, w: REVISION_WIDTH_IN, h: STRIP_HEIGHT_IN },
  company: { x: brandX, y: 0, w: BRAND_WIDTH_IN, h: STRIP_HEIGHT_IN },
  main: { x: 0, y: 0, w: MAIN_WIDTH_IN, h: STRIP_HEIGHT_IN },
} as const;

/**
 * The north arrow's middle in the blank box, strip inches (plan-furniture.ts titleBlockNorth): next to the project,
 * so the rest of the box stays free for an engineer's stamp.
 */
export const NORTH_SPOT = { x: blankX + 0.95, y: STRIP_HEIGHT_IN / 2 } as const;

export const METADATA_FIELDS = [
  { key: "systemsDescription", label: "Systems Description", editable: true },
  { key: "sheetInSet", label: "Page in Set", editable: false },
  { key: "drawingSize", label: "Drawing Size", editable: false },
  { key: "drawingNumber", label: "Drawing Number", editable: false },
  { key: "drawingScale", label: "Drawing Scale", editable: false },
] as const;

export const TITLE_FIELDS = [
  { key: "projectName", label: "Project", editable: true },
  { key: "site", label: "Site", editable: true },
  { key: "address", label: "Address", editable: true },
  { key: "drawingTitle", label: "Drawing Title", editable: true },
] as const;

export const COMPANY_FIELDS = [
  { key: "companyName", label: "Company", editable: true },
  { key: "companyAddress", label: "Address", editable: true },
  { key: "companyPhone", label: "Phone", editable: true },
  { key: "companySite", label: "Site", editable: true },
  { key: "legalLine", label: "Legal", editable: true },
] as const;

export const REVISION_COLUMNS = [
  { key: "number", label: "#", width: 0.46 },
  { key: "date", label: "DATE", width: 1.14 },
  { key: "description", label: "DESCRIPTION", width: 3.42 },
  { key: "by", label: "BY", width: 0.68 },
] as const;

/**
 * A field of the printed strip. `name` is its `data-field` value, which is the
 * only handle the edit controller, the tab order and the pixel test use.
 *
 * `kind` decides what entering Title block mode does to the element:
 * `text` becomes `contenteditable`, `readonly` becomes focusable but not
 * editable (§6.3 — computed values can be read but not broken), and `flag`
 * is the For Record toggle, which Space or Enter flips.
 *
 * `wraps` marks the two fields §6.3 lets `Enter` break a line in. Everything
 * else commits and leaves on `Enter`.
 */
export type TitleBlockFieldKind = "text" | "readonly" | "flag";

export type TitleBlockFieldSpec = {
  readonly name: string;
  readonly label: string;
  readonly kind: TitleBlockFieldKind;
  readonly wraps: boolean;
};

export function revisionFieldName(row: number, column: string): string {
  return `revision-${row}-${column}`;
}

export function parseRevisionFieldName(name: string): { row: number; column: string } | null {
  const match = /^revision-(\d+)-(number|date|description|by)$/.exec(name);
  return match ? { row: Number(match[1]), column: match[2] as string } : null;
}

function revisionFieldSpecs(): readonly TitleBlockFieldSpec[] {
  const rows: TitleBlockFieldSpec[] = [];
  for (let row = 0; row < 5; row += 1) {
    for (const column of REVISION_COLUMNS) {
      rows.push({
        name: revisionFieldName(row, column.key),
        label: `Revision ${row + 1} ${column.label}`,
        kind: "text",
        wraps: column.key === "description",
      });
    }
  }
  return rows;
}

/**
 * §6.3's tab order: the strip's printed reading order, skipping nothing. It is
 * also the DOM order `titleStripHtml` paints, so `Tab` can walk the DOM and
 * still match this list. `test/title-block.test.ts` asserts they agree.
 */
export const STRIP_FIELD_ORDER: readonly TitleBlockFieldSpec[] = [
  { name: "systemsDescription", label: "Systems Description", kind: "text", wraps: true },
  { name: "sheetInSet", label: "Page in Set", kind: "readonly", wraps: false },
  { name: "drawingNumber", label: "Drawing Number", kind: "readonly", wraps: false },
  { name: "drawingSize", label: "Drawing Size", kind: "readonly", wraps: false },
  { name: "drawingScale", label: "Drawing Scale", kind: "readonly", wraps: false },
  { name: "projectName", label: "Project", kind: "text", wraps: false },
  { name: "site", label: "Site", kind: "text", wraps: false },
  { name: "address", label: "Address", kind: "text", wraps: false },
  { name: "drawingTitle", label: "Drawing Title", kind: "text", wraps: false },
  { name: "forRecord", label: "For Record", kind: "flag", wraps: false },
  ...revisionFieldSpecs(),
  { name: "companyName", label: "Our Company", kind: "text", wraps: false },
  { name: "companyAddress", label: "Our Address", kind: "text", wraps: false },
  { name: "companyPhone", label: "Phone", kind: "text", wraps: false },
  { name: "companySite", label: "Website", kind: "text", wraps: false },
  { name: "legalLine", label: "Legal", kind: "text", wraps: false },
];

/**
 * The job number, under the address. It is not in `STRIP_FIELD_ORDER`: that
 * list is what every strip prints, and this line prints only when the job has
 * a number (decision 7). In Title block mode it is a field like the others,
 * and Tab reaches it after the address, where it sits.
 */
export const JOB_NUMBER_FIELD: TitleBlockFieldSpec = { name: "jobNumber", label: "Job Number", kind: "text", wraps: false };

export function fieldSpec(name: string): TitleBlockFieldSpec | null {
  if (name === JOB_NUMBER_FIELD.name) return JOB_NUMBER_FIELD;
  return STRIP_FIELD_ORDER.find((spec) => spec.name === name) ?? null;
}
