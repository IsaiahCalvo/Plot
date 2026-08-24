export const STRIP_WIDTH_IN = 24;
export const STRIP_HEIGHT_IN = 3;

export type Box = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
};

export const TITLE_STRIP_BOXES = {
  metadata: { x: 0.1, y: 0.1, w: 4.1, h: 2.8 },
  titles: { x: 4.28, y: 0.1, w: 5.4, h: 2.8 },
  blank: { x: 9.76, y: 0.1, w: 4.2, h: 2.8 },
  revision: { x: 14.04, y: 0.1, w: 6.0, h: 2.8 },
  company: { x: 20.12, y: 0.1, w: 3.78, h: 2.8 },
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
  { key: "number", label: "#", width: 0.45 },
  { key: "date", label: "DATE", width: 1.05 },
  { key: "description", label: "DESCRIPTION", width: 3.25 },
  { key: "by", label: "BY", width: 0.65 },
] as const;
