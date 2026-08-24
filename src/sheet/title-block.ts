import type { PlotDocument, Sheet } from "../document/model.ts";
import {
  drawingScaleLabel,
  drawingSizeLabel,
  formatSheetInSet,
  type TitleBlockTextField,
} from "../document/sheet.ts";
import {
  COMPANY_FIELDS,
  METADATA_FIELDS,
  REVISION_COLUMNS,
  STRIP_HEIGHT_IN,
  STRIP_WIDTH_IN,
  TITLE_FIELDS,
  TITLE_STRIP_BOXES,
} from "./title-block-layout.ts";

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function clip(value: string, max: number): string {
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, Math.max(0, max - 1))}…`;
}

function rounded(box: { x: number; y: number; w: number; h: number }, extra = ""): string {
  return `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="0.08" ry="0.08" fill="#fff" stroke="#111" stroke-width="0.015" ${extra}/>`;
}

function labelText(x: number, y: number, text: string, extra = ""): string {
  return `<text x="${x}" y="${y}" font-size="0.11" font-family="Arial, Helvetica, sans-serif" fill="#444" ${extra}>${esc(text)}</text>`;
}

function valueText(x: number, y: number, text: string, extra = ""): string {
  return `<text x="${x}" y="${y}" font-size="0.2" font-family="Arial, Helvetica, sans-serif" fill="#111" ${extra}>${esc(text)}</text>`;
}

function metadataValue(sheet: Sheet, document: PlotDocument, key: (typeof METADATA_FIELDS)[number]["key"]): string {
  switch (key) {
    case "systemsDescription":
      return sheet.titleBlock.systemsDescription;
    case "sheetInSet":
      return formatSheetInSet(document, sheet.id);
    case "drawingSize":
      return drawingSizeLabel(sheet);
    case "drawingNumber":
      return sheet.id;
    case "drawingScale":
      return drawingScaleLabel(sheet);
  }
}

function wordmark(): string {
  const box = TITLE_STRIP_BOXES.company;
  return `
    <g class="edc-wordmark">
      <text x="${box.x + 0.14}" y="${box.y + 0.42}" font-size="0.36" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="#16324f">EDC</text>
      <text x="${box.x + 1.05}" y="${box.y + 0.4}" font-size="0.16" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="#16324f">Eastern DataComm</text>
    </g>`;
}

export function titleStripSvg(input: { sheet: Sheet; document: PlotDocument }): string {
  const { sheet, document } = input;
  const tb = sheet.titleBlock;
  const meta = TITLE_STRIP_BOXES.metadata;
  const titles = TITLE_STRIP_BOXES.titles;
  const blank = TITLE_STRIP_BOXES.blank;
  const rev = TITLE_STRIP_BOXES.revision;
  const company = TITLE_STRIP_BOXES.company;

  const metaRows = METADATA_FIELDS.map((field, index) => {
    const y = meta.y + 0.16 + index * 0.52;
    const value = metadataValue(sheet, document, field.key);
    return `${labelText(meta.x + 0.1, y, field.label)}
      ${valueText(meta.x + 0.1, y + 0.26, clip(value, 42), `data-field="${field.key}"`)}`;
  }).join("");

  const titleRows = TITLE_FIELDS.map((field, index) => {
    const y = titles.y + 0.18 + index * 0.64;
    const value = tb[field.key];
    const size = field.key === "drawingTitle" || field.key === "projectName" ? "0.24" : "0.18";
    return `${labelText(titles.x + 0.1, y, field.label)}
      <text x="${titles.x + 0.1}" y="${y + 0.3}" font-size="${size}" font-family="Arial, Helvetica, sans-serif" fill="#111" data-field="${field.key}">${esc(clip(value, 48))}</text>`;
  }).join("");

  const colX = (start: number): number[] => {
    const xs: number[] = [];
    let x = start;
    for (const col of REVISION_COLUMNS) {
      xs.push(x);
      x += col.width;
    }
    return xs;
  };
  const xs = colX(rev.x + 0.12);
  const headerY = rev.y + 0.55;
  const rowH = 0.36;
  const revHeader = `
    ${labelText(rev.x + 0.1, rev.y + 0.22, "REVISION")}
    <text x="${rev.x + rev.w - 0.12}" y="${rev.y + 0.24}" text-anchor="end" font-size="0.16" font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="${tb.forRecord ? "#b11b1b" : "#c8c8c8"}" data-field="forRecord">${tb.forRecord ? "FOR RECORD" : "FOR RECORD"}</text>
    ${REVISION_COLUMNS.map((col, i) => labelText((xs[i] ?? 0) + 0.02, headerY, col.label)).join("")}
    <line x1="${rev.x + 0.08}" y1="${headerY + 0.06}" x2="${rev.x + rev.w - 0.08}" y2="${headerY + 0.06}" stroke="#111" stroke-width="0.012"/>`;
  const revRows = tb.revisions
    .slice(0, 5)
    .map((row, rowIndex) => {
      const y = headerY + 0.28 + rowIndex * rowH;
      const values = [row.number, row.date, row.description, row.by];
      return REVISION_COLUMNS.map((col, colIndex) => {
        return `<text x="${(xs[colIndex] ?? 0) + 0.02}" y="${y}" font-size="0.14" font-family="Arial, Helvetica, sans-serif" fill="#111">${esc(clip(values[colIndex] ?? "", col.key === "description" ? 36 : 10))}</text>`;
      }).join("");
    })
    .join("");

  const companyRows = COMPANY_FIELDS.map((field, index) => {
    const y = company.y + 0.72 + index * 0.42;
    const size = field.key === "legalLine" ? "0.1" : "0.13";
    return `${labelText(company.x + 0.12, y, field.label)}
      <text x="${company.x + 0.12}" y="${y + 0.2}" font-size="${size}" font-family="Arial, Helvetica, sans-serif" fill="#111">${esc(clip(tb[field.key], field.key === "legalLine" ? 90 : 42))}</text>`;
  }).join("");

  return `
    <svg class="title-strip-svg" viewBox="0 0 ${STRIP_WIDTH_IN} ${STRIP_HEIGHT_IN}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-label="Title block">
      ${rounded(meta)}
      ${rounded(titles)}
      ${rounded(blank)}
      ${rounded(rev)}
      ${rounded(company)}
      ${metaRows}
      ${titleRows}
      ${revHeader}
      ${revRows}
      ${wordmark()}
      ${companyRows}
    </svg>`;
}

export type DeskFocus = "sheet" | "viewport" | "titleBlock";

export function paperSvg(input: { sheet: Sheet; document: PlotDocument; focus: DeskFocus }): string {
  const paper = input.sheet.template.paper;
  const stripW = STRIP_HEIGHT_IN;
  const viewport = {
    x: 0.28,
    y: 0.28,
    w: paper.widthIn - stripW - 0.4,
    h: paper.heightIn - 0.56,
  };
  const focusStroke = input.focus === "viewport" ? "#1f4e79" : "#111";
  const focusWidth = input.focus === "viewport" ? "0.05" : "0.02";
  return `
    <svg class="paper-svg" viewBox="0 0 ${paper.widthIn} ${paper.heightIn}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-label="Sheet ${esc(input.sheet.id)}">
      <rect x="0" y="0" width="${paper.widthIn}" height="${paper.heightIn}" fill="#fbfaf7"/>
      <rect class="viewport-frame" data-viewport="true" x="${viewport.x}" y="${viewport.y}" width="${viewport.w}" height="${viewport.h}" fill="#fff" stroke="${focusStroke}" stroke-width="${focusWidth}"/>
      <text x="${viewport.x + 0.35}" y="${viewport.y + 0.55}" font-size="0.32" font-family="Arial, Helvetica, sans-serif" fill="#8a8f96">Viewport</text>
    </svg>`;
}

export type FieldHit =
  | { kind: "text"; field: TitleBlockTextField }
  | { kind: "forRecord" }
  | { kind: "revision"; row: number; column: "number" | "date" | "description" | "by" };

export function titleBlockEditFields(input: { sheet: Sheet; document: PlotDocument }): string {
  const { sheet, document } = input;
  const tb = sheet.titleBlock;
  const meta = TITLE_STRIP_BOXES.metadata;
  const titles = TITLE_STRIP_BOXES.titles;
  const rev = TITLE_STRIP_BOXES.revision;
  const company = TITLE_STRIP_BOXES.company;

  const metaInputs = METADATA_FIELDS.map((field, index) => {
    const y = meta.y + 0.2 + index * 0.52;
    const value =
      field.key === "systemsDescription"
        ? tb.systemsDescription
        : metadataValue(sheet, document, field.key);
    const disabled = field.editable ? "" : "disabled";
    const data = field.editable ? `data-tb-field="${field.key}"` : "";
    return `<label class="tb-field" style="left:${meta.x + 0.08}in;top:${y}in;width:${meta.w - 0.16}in;height:0.42in">
      <span>${esc(field.label)}</span>
      <input ${data} value="${esc(value)}" ${disabled} autocomplete="off" />
    </label>`;
  }).join("");

  const titleInputs = TITLE_FIELDS.map((field, index) => {
    const y = titles.y + 0.16 + index * 0.64;
    return `<label class="tb-field" style="left:${titles.x + 0.08}in;top:${y}in;width:${titles.w - 0.16}in;height:0.52in">
      <span>${esc(field.label)}</span>
      <input data-tb-field="${field.key}" value="${esc(tb[field.key])}" autocomplete="off" />
    </label>`;
  }).join("");

  const colX = (() => {
    const xs: number[] = [];
    let x = rev.x + 0.1;
    for (const col of REVISION_COLUMNS) {
      xs.push(x);
      x += col.width;
    }
    return xs;
  })();
  const revToggle = `<button type="button" class="tb-for-record ${tb.forRecord ? "is-on" : ""}" data-tb-for-record="true" style="left:${rev.x + rev.w - 1.7}in;top:${rev.y + 0.06}in">FOR RECORD</button>
    <span class="tb-rev-label" style="left:${rev.x + 0.1}in;top:${rev.y + 0.08}in">REVISION</span>`;
  const revInputs = tb.revisions
    .slice(0, 5)
    .flatMap((row, rowIndex) => {
      const y = rev.y + 0.72 + rowIndex * 0.36;
      const values = [row.number, row.date, row.description, row.by] as const;
      return REVISION_COLUMNS.map((col, colIndex) => {
        return `<input class="tb-rev" data-tb-rev-row="${rowIndex}" data-tb-rev-col="${col.key}" value="${esc(values[colIndex] ?? "")}" autocomplete="off" aria-label="Revision ${rowIndex + 1} ${col.label}" style="left:${colX[colIndex] ?? 0}in;top:${y}in;width:${col.width - 0.04}in" />`;
      });
    })
    .join("");

  const companyInputs = COMPANY_FIELDS.map((field, index) => {
    const y = company.y + 0.68 + index * 0.42;
    return `<label class="tb-field tb-field-company" style="left:${company.x + 0.1}in;top:${y}in;width:${company.w - 0.2}in;height:${field.key === "legalLine" ? "0.5in" : "0.38in"}">
      <span>${esc(field.label)}</span>
      <input data-tb-field="${field.key}" value="${esc(tb[field.key])}" autocomplete="off" />
    </label>`;
  }).join("");

  return `${metaInputs}${titleInputs}${revToggle}${revInputs}${companyInputs}`;
}

export function viewportBoxInches(sheet: Sheet): { x: number; y: number; w: number; h: number } {
  const paper = sheet.template.paper;
  return {
    x: 0.28,
    y: 0.28,
    w: paper.widthIn - STRIP_HEIGHT_IN - 0.4,
    h: paper.heightIn - 0.56,
  };
}
