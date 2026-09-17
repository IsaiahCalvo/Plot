import type { PlotDocument, Sheet } from "../document/model.ts";
import {
  drawingScaleLabel,
  drawingSizeLabel,
  formatSheetInSet,
  viewportBoxInches,
  type TitleBlockTextField,
} from "../document/sheet.ts";
import { TITLE_BLOCK_TEXT_FIELDS } from "../document/sheet.ts";
import { REVISION_COLUMNS, STRIP_HEIGHT_IN, STRIP_WIDTH_IN, revisionFieldName } from "./title-block-layout.ts";
import { ensureTitleBlockEditing } from "./title-block-fields.ts";

const EDC_LOGO_SRC = new URL("../assets/edc-logo.svg", import.meta.url).href;

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * The attributes that make a painted value a field. `data-field` is the only
 * handle the edit controller, the §6.3 tab order and the §6.6 pixel test use.
 * Nothing here paints, so the strip looks the same with them as without.
 */
function field(name: string, options?: { readonly readOnly?: boolean }): string {
  const readOnly = options?.readOnly ? ` data-tb-readonly="true" aria-readonly="true"` : "";
  return ` data-field="${name}"${readOnly}`;
}

function revisionRows(sheet: Sheet): string {
  const rows = sheet.titleBlock.revisions.slice(0, 5);
  while (rows.length < 5) {
    rows.push({ number: "", date: "", description: "", by: "" });
  }
  return rows
    .map((row, index) => {
      const cells = REVISION_COLUMNS.map(
        (column) => `<td${field(revisionFieldName(index, column.key))}>${esc(row[column.key])}</td>`,
      ).join("");
      return `<tr>${cells}</tr>`;
    })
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
            <div class="val"${field("systemsDescription")}>${esc(tb.systemsDescription)}</div>
          </div>
          <div class="meta-lower">
            <div class="meta-col">
              <div class="meta-cell">
                <div class="lab">Sheet in Set</div>
                <div class="val"${field("sheetInSet", { readOnly: true })}>${esc(formatSheetInSet(document, sheet.id))}</div>
              </div>
              <div class="meta-cell">
                <div class="lab">Drawing Number</div>
                <div class="val"${field("drawingNumber", { readOnly: true })}>${esc(sheet.id)}</div>
              </div>
            </div>
            <div class="meta-col">
              <div class="meta-cell">
                <div class="lab">Drawing Size</div>
                <div class="val"${field("drawingSize", { readOnly: true })}>${esc(drawingSizeLabel(sheet))}</div>
              </div>
              <div class="meta-cell">
                <div class="lab">Drawing Scale</div>
                <div class="val"${field("drawingScale", { readOnly: true })}>${esc(drawingScaleLabel(sheet))}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="tb-project">
          <div class="proj-info">
            <div class="proj-name"${field("projectName")}>${esc(tb.projectName)}</div>
            <div class="proj-site"${field("site")}>${esc(tb.site)}</div>
            <div class="proj-addr"${field("address")}>${esc(tb.address)}</div>
          </div>
          <div class="proj-title"${field("drawingTitle")}>${esc(tb.drawingTitle || sheet.name)}</div>
        </div>
        <div class="tb-blank"></div>
        <div class="tb-rev">
          <div class="rev-head">
            <span class="revision">REVISION</span>
            <span class="record"${field("forRecord")}>${tb.forRecord ? "For Record" : ""}</span>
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
        <div class="contact">EASTERN DATACOMM, LLC<br><span${field("companyAddress")}>${esc(tb.companyAddress)}</span><br><span${field("companyPhone")}>${esc(tb.companyPhone)}</span> · <span${field("companySite")}>${esc(tb.companySite)}</span></div>
        <div class="legal"${field("legalLine")}>${esc(tb.legalLine)}</div>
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

/**
 * The commit bridge, not an interface. §6.2 forbids overlaying inputs on the
 * strip, so editing happens on the painted text itself and this layer paints
 * nothing at all: one transparent input per stored value, plus one For Record
 * button. `bindDesk` in `src/sheet/desk.ts` is already listening to exactly
 * these attributes, and `title-block-fields.ts` copies text between a painted
 * field and its input in both directions. That is the whole reason it exists —
 * `main.ts` and `desk.ts` belong to the integrator and W2.
 *
 * They are 1px and transparent rather than absent because `scripts/job-walk.mjs`
 * fills `[data-tb-field="drawingTitle"]`, and Playwright will not type into a
 * zero-size target.
 */
export function titleBlockEditFields(input: { sheet: Sheet; document: PlotDocument }): string {
  ensureTitleBlockEditing();
  const tb = input.sheet.titleBlock;
  const values = TITLE_BLOCK_TEXT_FIELDS.map(
    (key) =>
      `<input class="tb-commit" data-tb-field="${key}" value="${esc(tb[key])}" tabindex="-1" aria-hidden="true" autocomplete="off" />`,
  ).join("");
  const revisions = tb.revisions
    .slice(0, 5)
    .flatMap((row, rowIndex) =>
      REVISION_COLUMNS.map(
        (column) =>
          `<input class="tb-commit" data-tb-rev-row="${rowIndex}" data-tb-rev-col="${column.key}" value="${esc(row[column.key])}" tabindex="-1" aria-hidden="true" autocomplete="off" />`,
      ),
    )
    .join("");
  const forRecord = `<button type="button" class="tb-commit" data-tb-for-record="true" tabindex="-1" aria-hidden="true"></button>`;
  return `${values}${revisions}${forRecord}`;
}

export { viewportBoxInches } from "../document/sheet.ts";
export { STRIP_HEIGHT_IN, STRIP_WIDTH_IN };
