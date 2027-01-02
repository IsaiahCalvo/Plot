import { logoForFirm } from "../document/company-logo.ts";
import type { TypicalImage } from "../document/typicals.ts";
import { drawingTitleClipIn, drawingTitleIsCut, drawingTitleLineLimit, fittedFontCss, type FitField } from "../document/title-block-fit.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import { revisionCellCss } from "../document/revision-cell-fit.ts";
import {
  titleBlockScaleLabel,
  drawingSizeLabel,
  formatSheetInSet,
  viewportBoxInches,
  type TitleBlockTextField,
} from "../document/sheet.ts";
import { DEFAULT_COMPANY_NAME, drawingNumber, isEdcCompany, stampWord, TITLE_BLOCK_TEXT_FIELDS } from "../document/sheet.ts";
import { REVISION_COLUMNS, STRIP_HEIGHT_IN, STRIP_WIDTH_IN, revisionFieldName } from "./title-block-layout.ts";
import { ensureTitleBlockEditing } from "./title-block-fields.ts";
import { frontOf, jobNumberLine } from "../document/front-matter.ts";
import { JOB_LINE_LEAD } from "./title-block-job-line.ts";
import { VIEWPORT_RADIUS_IN } from "../document/viewport-frame.ts";
import { sheetRevisionRows } from "../document/revisions.ts";
import { titleBlockDrawingTitleText, titleBlockSiteText } from "../document/title-block-place.ts";
import { stripNorthSvg } from "../document/plan-furniture.ts";
import { titleBlockLinesSvg } from "./title-block-lines.ts";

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

/** Shrink to fit (critique 4, finding 3): the size the PDF prints the field at. */
function fit(name: FitField, text: string): string {
  const css = fittedFontCss(name, text);
  return css ? ` style="${css}"` : "";
}

/**
 * The Drawing Title keeps its box (BUGHUNT-3, finding 6): it shrinks like the
 * other fields, then stops at the lines its box holds and ends in "…", as the
 * PDF does. The full text stays in the field for editing.
 */
function titleFit(text: string): string {
  if (!drawingTitleIsCut(text)) return fit("drawingTitle", text);
  // The clamp puts the "…"; the clip hides the lines after it, which Chrome still paints in the box's bottom pad.
  const clip = `--tb-title-clip:${drawingTitleClipIn(text).toFixed(4)}in`;
  const css = [fittedFontCss("drawingTitle", text), `-webkit-line-clamp:${drawingTitleLineLimit(text)}`, clip].filter(Boolean).join(";");
  return ` style="${css}"`;
}

/** The strip's rows: read from the set's issues (slice 14), as the PDF prints them. */
/** A long revision cell shrinks to its one line, as the PDF prints it. */
function revFit(text: string, col: number): string {
  const css = revisionCellCss(text, col);
  return css ? ` style="${css}"` : "";
}

function revisionRows(sheet: Sheet, document: PlotDocument): string {
  return sheetRevisionRows(sheet, document.issues)
    .map((row, index) => {
      const cells = REVISION_COLUMNS.map(
        (column, col) => `<td${field(revisionFieldName(index, column.key))}${revFit(row[column.key], col)}>${esc(row[column.key])}</td>`,
      ).join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");
}

/**
 * The job number under the address, only when one is typed (decision 7): no
 * empty label otherwise. The number is a field (Isaiah, 2026-11-10); the
 * words before it are the line's own. Title block mode adds the empty line
 * itself, to type a first number in (title-block-job-line.ts).
 */
function jobLine(document: PlotDocument): string {
  const line = jobNumberLine(document);
  if (!line) return "";
  return `\n            <div class="proj-job">${JOB_LINE_LEAD}<span${field("jobNumber")}>${esc(line.slice(JOB_LINE_LEAD.length))}</span></div>`;
}

export function titleStripHtml(input: { sheet: Sheet; document: PlotDocument }): string {
  const { sheet, document } = input;
  const tb = sheet.titleBlock;
  return `
    <div class="tb-inner has-lines">
      <div class="tb-main">
        <div class="tb-meta">
          <div class="systems">
            <div class="lab">Systems Description</div>
            <div class="val"${field("systemsDescription")}${fit("systemsDescription", tb.systemsDescription)}>${esc(tb.systemsDescription)}</div>
          </div>
          <div class="meta-lower">
            <div class="meta-col">
              <div class="meta-cell">
                <div class="lab">Page in Set</div>
                <div class="val"${field("sheetInSet", { readOnly: true })}>${esc(formatSheetInSet(document, sheet.id))}</div>
              </div>
              <div class="meta-cell">
                <div class="lab">Drawing Number</div>
                <div class="val"${field("drawingNumber", { readOnly: true })}>${esc(drawingNumber(sheet.id))}</div>
              </div>
            </div>
            <div class="meta-col">
              <div class="meta-cell">
                <div class="lab">Drawing Size</div>
                <div class="val"${field("drawingSize", { readOnly: true })}>${esc(drawingSizeLabel(sheet, document.printPaper))}</div>
              </div>
              <div class="meta-cell">
                <div class="lab">Drawing Scale</div>
                <div class="val"${field("drawingScale", { readOnly: true })}${fit("drawingScale", titleBlockScaleLabel(sheet, document.printPaper === "ansiB" ? "half" : "arch-d"))}>${esc(titleBlockScaleLabel(sheet, document.printPaper === "ansiB" ? "half" : "arch-d"))}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="tb-project">
          <div class="proj-info">
            <div class="proj-name"${field("projectName")}${fit("projectName", tb.projectName)}>${esc(tb.projectName)}</div>
            <div class="proj-site"${field("site")}${fit("site", titleBlockSiteText(sheet))}>${esc(titleBlockSiteText(sheet))}</div>
            <div class="proj-addr"${field("address")}${fit("address", tb.address)}>${esc(tb.address)}</div>${jobLine(document)}
          </div>
          <div class="proj-title${drawingTitleIsCut(titleBlockDrawingTitleText(sheet)) ? " is-cut" : ""}"${field("drawingTitle")}${titleFit(titleBlockDrawingTitleText(sheet))}>${esc(titleBlockDrawingTitleText(sheet))}</div>
        </div>
        <div class="tb-blank"></div>
        <div class="tb-rev">
          <div class="rev-head">
            <span class="revision">REVISION</span>
            <span class="record"${field("forRecord")}>${esc(stampWord(tb))}</span>
          </div>
          <table>
            <thead>
              <tr><th>#</th><th>DATE</th><th>DESCRIPTION</th><th>BY</th></tr>
            </thead>
            <tbody>${revisionRows(sheet, document)}</tbody>
          </table>
        </div>
      </div>
      <div class="tb-brand">
        ${brandHead(tb.companyName, field("companyName"), logoForFirm(frontOf(document).companyLogo, tb.companyName))}<span${field("companyAddress")}>${esc(tb.companyAddress)}</span><br><span${field("companyPhone")}>${esc(tb.companyPhone)}</span>${tb.companyPhone.trim() && tb.companySite.trim() ? " · " : ""}<span${field("companySite")}>${esc(tb.companySite)}</span></div>
        <div class="legal"${field("legalLine")}>${esc(tb.legalLine)}</div>
      </div>
      ${titleBlockLinesSvg()}
      ${stripNorthSvg(sheet)}
    </div>`;
}

/**
 * The firm's logo with its name under it, or its name where the logo goes when it has none
 * (print-title-block-parts.ts layoutBrand prints the same), so a set for any contractor carries its own name.
 */
function brandHead(name: string | undefined, attrs: string, logo: TypicalImage | undefined): string {
  const edc = isEdcCompany(name);
  const firm = edc ? name?.trim() || DEFAULT_COMPANY_NAME : (name ?? "").trim();
  if (edc) return `<img src="${esc(EDC_LOGO_SRC)}" alt="Eastern DataComm" />
        <div class="contact"><span${attrs}>${esc(firm)}</span><br>`;
  if (logo) return `<img class="is-firm" src="data:${logo.mimeType};base64,${logo.bytesBase64}" alt="" />
        <div class="contact"><span${attrs}>${esc(firm)}</span><br>`;
  return `<div class="firm"${attrs}>${esc(firm)}</div>
        <div class="contact">`;
}

/** @deprecated Use titleStripHtml. Kept for print-era call sites. */
export const titleStripSvg = titleStripHtml;

export type DeskFocus = "sheet" | "viewport" | "titleBlock";

export function paperSvg(input: { sheet: Sheet; document: PlotDocument; focus: DeskFocus }): string {
  const paper = input.sheet.template.paper;
  const viewport = viewportBoxInches(input.sheet);
  const emptyLabel = "";
  return `
    <svg class="paper-svg" viewBox="0 0 ${paper.widthIn} ${paper.heightIn}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-label="Page ${esc(input.sheet.id)}">
      <rect x="0" y="0" width="${paper.widthIn}" height="${paper.heightIn}" fill="#fff"/>
      <rect class="viewport-frame" x="${viewport.x}" y="${viewport.y}" width="${viewport.w}" height="${viewport.h}" rx="${VIEWPORT_RADIUS_IN}" ry="${VIEWPORT_RADIUS_IN}" fill="#fff" stroke="none"/>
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
  const revisions = sheetRevisionRows(input.sheet, input.document.issues)
    .flatMap((row, rowIndex) =>
      REVISION_COLUMNS.map(
        (column) =>
          `<input class="tb-commit" data-tb-rev-row="${rowIndex}" data-tb-rev-col="${column.key}" value="${esc(row[column.key])}" tabindex="-1" aria-hidden="true" autocomplete="off" />`,
      ),
    )
    .join("");
  // The job number is the set's, not the Sheet's: one more commit input, always there so a first number can be typed.
  const job = `<input class="tb-commit" data-tb-field="jobNumber" value="${esc(frontOf(input.document).jobNumber)}" tabindex="-1" aria-hidden="true" autocomplete="off" />`;
  const forRecord = `<button type="button" class="tb-commit" data-tb-for-record="true" tabindex="-1" aria-hidden="true"></button>`;
  return `${values}${job}${revisions}${forRecord}`;
}

export { viewportBoxInches } from "../document/sheet.ts";
export { STRIP_HEIGHT_IN, STRIP_WIDTH_IN };
