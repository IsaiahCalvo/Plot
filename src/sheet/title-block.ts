import type { PlotDocument, Sheet } from "../document/model.ts";
import {
  drawingScaleLabel,
  drawingSizeLabel,
  formatSheetInSet,
  viewportBoxInches,
  type TitleBlockTextField,
} from "../document/sheet.ts";
import {
  COMPANY_FIELDS,
  METADATA_FIELDS,
  PROJECT_TITLE_HEIGHT_IN,
  REVISION_COLUMNS,
  REVISION_HEAD_HEIGHT_IN,
  STRIP_HEIGHT_IN,
  STRIP_WIDTH_IN,
  SYSTEMS_HEIGHT_IN,
  TITLE_STRIP_BOXES,
} from "./title-block-layout.ts";

const EDC_LOGO_SRC = new URL("../assets/edc-logo.svg", import.meta.url).href;

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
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

function revisionRows(sheet: Sheet): string {
  const rows = sheet.titleBlock.revisions.slice(0, 5);
  while (rows.length < 5) {
    rows.push({ number: "", date: "", description: "", by: "" });
  }
  return rows
    .map(
      (row) =>
        `<tr><td>${esc(row.number)}</td><td>${esc(row.date)}</td><td>${esc(row.description)}</td><td>${esc(row.by)}</td></tr>`,
    )
    .join("");
}

export function titleStripHtml(input: { sheet: Sheet; document: PlotDocument }): string {
  const { sheet, document } = input;
  const tb = sheet.titleBlock;
  return `
    <div class="tb-inner">
      <div class="tb-main">
        <div class="tb-meta">
          <div class="systems">
            <div class="lab">Systems Description</div>
            <div class="val">${esc(tb.systemsDescription)}</div>
          </div>
          <div class="meta-lower">
            <div class="meta-col">
              <div class="meta-cell">
                <div class="lab">Sheet in Set</div>
                <div class="val">${esc(formatSheetInSet(document, sheet.id))}</div>
              </div>
              <div class="meta-cell">
                <div class="lab">Drawing Number</div>
                <div class="val">${esc(sheet.id)}</div>
              </div>
            </div>
            <div class="meta-col">
              <div class="meta-cell">
                <div class="lab">Drawing Size</div>
                <div class="val">${esc(drawingSizeLabel(sheet))}</div>
              </div>
              <div class="meta-cell">
                <div class="lab">Drawing Scale</div>
                <div class="val">${esc(drawingScaleLabel(sheet))}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="tb-project">
          <div class="proj-info">
            <div class="proj-name">${esc(tb.projectName)}</div>
            <div class="proj-site">${esc(tb.site)}</div>
            <div class="proj-addr">${esc(tb.address)}</div>
          </div>
          <div class="proj-title">${esc(tb.drawingTitle || sheet.name)}</div>
        </div>
        <div class="tb-blank"></div>
        <div class="tb-rev">
          <div class="rev-head">
            <span class="revision">REVISION</span>
            ${tb.forRecord ? `<span class="record">For Record</span>` : ""}
          </div>
          <table>
            <thead>
              <tr><th>#</th><th>DATE</th><th>DESCRIPTION</th><th>BY</th></tr>
            </thead>
            <tbody>${revisionRows(sheet)}</tbody>
          </table>
        </div>
      </div>
      <div class="tb-brand">
        <img src="${esc(EDC_LOGO_SRC)}" alt="Eastern DataComm" />
        <div class="contact">EASTERN DATACOMM, LLC<br>${esc(tb.companyAddress)}<br>${esc(tb.companyPhone)} · ${esc(tb.companySite)}</div>
        <div class="legal">${esc(tb.legalLine)}</div>
      </div>
    </div>`;
}

/** @deprecated Use titleStripHtml. Kept for print-era call sites. */
export const titleStripSvg = titleStripHtml;

export type DeskFocus = "sheet" | "viewport" | "titleBlock";

export function paperSvg(input: { sheet: Sheet; document: PlotDocument; focus: DeskFocus }): string {
  const paper = input.sheet.template.paper;
  const viewport = viewportBoxInches(input.sheet);
  const focusStroke = input.focus === "viewport" ? "#2b7bb9" : "#111";
  const focusWidth = input.focus === "viewport" ? "0.045" : "0.012";
  const emptyLabel = input.sheet.viewport.underlay
    ? ""
    : `<text x="${viewport.x + 0.35}" y="${viewport.y + 0.55}" font-size="0.32" font-family="Arial, Helvetica, sans-serif" fill="#8a8f96">Viewport</text>`;
  return `
    <svg class="paper-svg" viewBox="0 0 ${paper.widthIn} ${paper.heightIn}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-label="Sheet ${esc(input.sheet.id)}">
      <rect x="0" y="0" width="${paper.widthIn}" height="${paper.heightIn}" fill="#fff"/>
      <rect class="viewport-frame" x="${viewport.x}" y="${viewport.y}" width="${viewport.w}" height="${viewport.h}" rx="0.42" ry="0.42" fill="#fff" stroke="${focusStroke}" stroke-width="${focusWidth}"/>
      ${emptyLabel}
    </svg>`;
}

export type FieldHit =
  | { kind: "text"; field: TitleBlockTextField }
  | { kind: "forRecord" }
  | { kind: "revision"; row: number; column: "number" | "date" | "description" | "by" };

function fieldBox(style: string, label: string, body: string): string {
  return `<label class="tb-field" style="${style}"><span>${esc(label)}</span>${body}</label>`;
}

export function titleBlockEditFields(input: { sheet: Sheet; document: PlotDocument }): string {
  const { sheet, document } = input;
  const tb = sheet.titleBlock;
  const meta = TITLE_STRIP_BOXES.metadata;
  const titles = TITLE_STRIP_BOXES.titles;
  const rev = TITLE_STRIP_BOXES.revision;
  const company = TITLE_STRIP_BOXES.company;
  const cellW = meta.w / 2 - 0.1;
  const cellH = (STRIP_HEIGHT_IN - SYSTEMS_HEIGHT_IN) / 2 - 0.08;

  const systems = fieldBox(
    `left:${meta.x + 0.08}in;top:0.08in;width:${meta.w - 0.16}in;height:0.56in`,
    "Systems Description",
    `<input data-tb-field="systemsDescription" value="${esc(tb.systemsDescription)}" autocomplete="off" />`,
  );
  const sheetInSet = fieldBox(
    `left:${meta.x + 0.06}in;top:${SYSTEMS_HEIGHT_IN + 0.06}in;width:${cellW}in;height:${cellH}in`,
    "Sheet in Set",
    `<input value="${esc(metadataValue(sheet, document, "sheetInSet"))}" disabled />`,
  );
  const drawingNumber = fieldBox(
    `left:${meta.x + 0.06}in;top:${SYSTEMS_HEIGHT_IN + cellH + 0.14}in;width:${cellW}in;height:${cellH}in`,
    "Drawing Number",
    `<input value="${esc(sheet.id)}" disabled />`,
  );
  const drawingSize = fieldBox(
    `left:${meta.x + meta.w / 2 + 0.04}in;top:${SYSTEMS_HEIGHT_IN + 0.06}in;width:${cellW}in;height:${cellH}in`,
    "Drawing Size",
    `<input value="${esc(drawingSizeLabel(sheet))}" disabled />`,
  );
  const drawingScale = fieldBox(
    `left:${meta.x + meta.w / 2 + 0.04}in;top:${SYSTEMS_HEIGHT_IN + cellH + 0.14}in;width:${cellW}in;height:${cellH}in`,
    "Drawing Scale",
    `<input value="${esc(drawingScaleLabel(sheet))}" disabled />`,
  );

  const titleY = STRIP_HEIGHT_IN - PROJECT_TITLE_HEIGHT_IN;
  const projectName = fieldBox(
    `left:${titles.x + 0.16}in;top:0.12in;width:${titles.w - 0.32}in;height:0.42in`,
    "Project",
    `<input data-tb-field="projectName" value="${esc(tb.projectName)}" autocomplete="off" />`,
  );
  const site = fieldBox(
    `left:${titles.x + 0.16}in;top:0.56in;width:${titles.w - 0.32}in;height:0.38in`,
    "Site",
    `<input data-tb-field="site" value="${esc(tb.site)}" autocomplete="off" />`,
  );
  const address = fieldBox(
    `left:${titles.x + 0.16}in;top:0.96in;width:${titles.w - 0.32}in;height:0.42in`,
    "Address",
    `<input data-tb-field="address" value="${esc(tb.address)}" autocomplete="off" />`,
  );
  const drawingTitle = fieldBox(
    `left:${titles.x + 0.12}in;top:${titleY + 0.08}in;width:${titles.w - 0.24}in;height:0.54in`,
    "Drawing Title",
    `<input data-tb-field="drawingTitle" value="${esc(tb.drawingTitle)}" autocomplete="off" />`,
  );

  let colX = rev.x;
  const xs = REVISION_COLUMNS.map((col) => {
    const x = colX;
    colX += col.width;
    return x;
  });
  const revToggle = `<button type="button" class="tb-for-record ${tb.forRecord ? "is-on" : ""}" data-tb-for-record="true" style="left:${rev.x + 1.55}in;top:0.08in">For Record</button>
    <span class="tb-rev-label" style="left:${rev.x + 0.1}in;top:0.12in">REVISION</span>`;
  const revInputs = tb.revisions
    .slice(0, 5)
    .flatMap((row, rowIndex) => {
      const y = REVISION_HEAD_HEIGHT_IN + 0.28 + rowIndex * 0.3;
      const values = [row.number, row.date, row.description, row.by] as const;
      return REVISION_COLUMNS.map((col, colIndex) => {
        return `<input class="tb-rev-input" data-tb-rev-row="${rowIndex}" data-tb-rev-col="${col.key}" value="${esc(values[colIndex] ?? "")}" autocomplete="off" aria-label="Revision ${rowIndex + 1} ${col.label}" style="left:${xs[colIndex] ?? 0}in;top:${y}in;width:${col.width - 0.04}in" />`;
      });
    })
    .join("");

  const companyInputs = COMPANY_FIELDS.map((field, index) => {
    const y = field.key === "legalLine" ? 1.62 : 0.78 + index * 0.28;
    const height = field.key === "legalLine" ? 0.58 : 0.26;
    return fieldBox(
      `left:${company.x + 0.12}in;top:${y}in;width:${company.w - 0.24}in;height:${height}in`,
      field.label,
      `<input data-tb-field="${field.key}" value="${esc(tb[field.key])}" autocomplete="off" />`,
    );
  }).join("");

  return `${systems}${sheetInSet}${drawingNumber}${drawingSize}${drawingScale}${projectName}${site}${address}${drawingTitle}${revToggle}${revInputs}${companyInputs}`;
}

export { viewportBoxInches } from "../document/sheet.ts";
export { STRIP_HEIGHT_IN, STRIP_WIDTH_IN };
