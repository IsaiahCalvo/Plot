export const STRIP_WIDTH_IN = 22.9;
export const STRIP_HEIGHT_IN = 2.32;
export const STRIP_RIGHT_IN = 0.48;
export const STRIP_INSET_Y_IN = 0.55;
export const STRIP_GAP_IN = 0.14;
export const BRAND_WIDTH_IN = 4.05;
export const META_WIDTH_IN = 3.2;
export const PROJECT_WIDTH_IN = 4.35;
export const REVISION_WIDTH_IN = 5.7;
export const MAIN_WIDTH_IN = STRIP_WIDTH_IN - STRIP_GAP_IN - BRAND_WIDTH_IN;
export const BLANK_WIDTH_IN = MAIN_WIDTH_IN - META_WIDTH_IN - PROJECT_WIDTH_IN - REVISION_WIDTH_IN;
export const SYSTEMS_HEIGHT_IN = 0.72;
export const PROJECT_TITLE_HEIGHT_IN = 0.7;
export const REVISION_HEAD_HEIGHT_IN = 0.52;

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

export const METADATA_FIELDS = [
  { key: "systemsDescription", label: "Systems Description", editable: true },
  { key: "sheetInSet", label: "Sheet in Set", editable: false },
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
