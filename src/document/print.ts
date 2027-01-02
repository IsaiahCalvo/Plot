import { backboneRouteLabels } from "./set-schedules/cable.ts";
import { planLayersKey } from "./plan-layers.ts";
import { runsLeavingFloor } from "./pathway-floors.ts";
import { drawCustomTableSheet, drawPlacedSheetTable, drawSetScheduleSheet } from "./print-set-schedule.ts";
import { EDC_COMPANY } from "./template.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";
import { isCustomTableSheet, type CustomHost } from "./tables/custom.ts";
import { BAND_FILL } from "./set-schedules/layout.ts";
import { isSetScheduleSheet } from "./set-schedules/sheets.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import { decodeUnderlayBytes } from "./underlay.ts";
import { shownPlacement } from "./underlay-clip.ts";
import {
  drawingNumber,
  titleBlockScaleLabel,
  drawingSizeLabel,
  formatSheetInSet,
  viewportBoxInches,
  setSheets,
  allSheets,
  type Sheet,
} from "./sheet.ts";
import { LAYER_CUSTOMER_MARKS, LAYER_PLAN_LEGEND, LAYER_SCHEDULE_TABLE, defaultLayers, isLayerHidden } from "./layers.ts";
import type { PlotDocument } from "./model.ts";
import { sheetBookmarkTitle } from "./pdf-layers.ts";
import { sheetAsPrinted } from "./layer-print.ts";
import { fadeOf, layerFades } from "./layer-fade.ts";
import { underlayPrints } from "./trace.ts";
import type { Device, Stencil } from "./device.ts";
import {
  DEFAULT_PATCHING_TABLE_STYLE,
  PATCHING_TITLE,
  isPatchingSheet,
  patchingLayoutFor,
  patchingBaselineIn,
  patchingRowHeights,
  patchingPageIndex,
  linesOnPatchingSheet,
  type PatchingTableStyle,
} from "./patching.ts";
import { PATCHING_FILL_IN_PT, patchingCellText, patchingFillInNote, patchingPrintCell, patchingPrintedColumns } from "./patching-print.ts";
import { drawTitleBlockStrip } from "./print-title-block.ts";
import { titleBlockDrawingTitleText, titleBlockSiteText } from "./title-block-place.ts";
import { sheetRevisionRows } from "./revisions.ts";
import { drawMarkers } from "./print-markers.ts";
import { drawNotesFrame, notesNeedBacking } from "./print-notes.ts";
import { noteText, type NoteRefHost } from "./note-refs.ts";
import {
  ARCH_D_HEIGHT_IN,
  ARCH_D_WIDTH_IN,
  imageFromBytes,
  inspectIssuePdf,
  PdfPageBuilder,
  writeArchDPdf,
  n,
  type PdfPageContent,
} from "./pdf-write.ts";
import { validatePlotName } from "./names.ts";
import { pdfMarksOf } from "./pdf-mark-annots.ts";
import { clipToViewport, drawShapes, drawViewportEdge, drawWipeouts } from "./print-shapes.ts";
import type { PlanTextBox } from "./plan-text.ts";
import { loadPlanText } from "./plan-text-read.ts";
import { UNDERLAY_PHOTO_LIFT, UNDERLAY_PHOTO_MUTE, underlayDisplayOf, underlayWashAlpha, type UnderlayDisplay } from "./underlay-display.ts";
import { drawDevices } from "./print-devices.ts";
import { drawPartSpots } from "./print-part-spots.ts";
import { drawEnlargedPlans, drawKeyView, type DrawPlanContent } from "./print-enlarged.ts";
import { drawViewCones } from "./print-view-cones.ts";
import { drawRanges } from "./print-ranges.ts";
import { drawPathways } from "./print-pathways.ts";
import { drawMatchLineLabels } from "./print-match-lines.ts";
import type { Layer } from "./layers.ts";
import { drawDetailSheet } from "./print-details.ts";
import { drawHandLayoutSheet } from "./print-hand-gear.ts";
import { isHandLayoutSheet } from "./hand-gear.ts";
import { planFurniture, titleBlockNorth } from "./plan-furniture.ts";
import { primsColumn } from "./view-callout.ts";
import { planLegend } from "./plan-legend.ts";
import { planBoxes } from "./plan-boxes.ts";
import { planMarksKey, shownUnderlay } from "./plan-marks.ts";
import { drawFrontItems } from "./print-front.ts";
import { drawGeneratedColumn } from "./print-typical-gen.ts";
import { drawRiserSheet } from "./riser/print-riser.ts";
import { isRiserSheet } from "./riser/riser-sheets.ts";
import { isSystemDiagramSheet } from "./system-page/diagram-sheets.ts";
import { isPhotoSheet, type PhotoHost } from "./photo-page/photo-sheets.ts";
import { drawPhotoSheet } from "./photo-page/print-photos.ts";
import { drawDiagramSheet } from "./system-page/print-diagram.ts";
import type { DiagramHost } from "./system-page/diagram-model.ts";
import { drawSource } from "./recipes/page-state.ts";
import type { ClosetSource } from "./closets.ts";
import { isDetailSheet, typicalSheetOf, typicalsInSet } from "./detail-sheets.ts";
import { drawFrontSheet } from "./print-front.ts";
import { isFrontSheet } from "./front-sheets.ts";
import type { FrontHost } from "./front-data.ts";
import { logoForFirm } from "./company-logo.ts";
import { frontOf, jobNumberLine, type FrontMatter, type SetIssue } from "./front-matter.ts";
import type { CableType } from "./cable-types.ts";
import { typicalCode, type Typical } from "./typicals.ts";
import type { TagStyle } from "./typical-actions.ts";
import {
  attachPdfUnderlays,
  drawPdfUnderlay,
  loadPdfUnderlay,
  underlayBurnGray,
  UNDERLAY_SCREEN_RGB,
  type PdfUnderlaySource,
  type PdfUnderlayUse,
  underlayKeepBox,
  drawPdfMarks,
} from "./print-underlay-pdf.ts";
import { onPaper, type PrintPaper } from "./print-paper.ts";
import { printedUnderlayName } from "./map-sources.ts";
import { appendAttachments, emptyPdf } from "./print-attachments.ts";

export type PrintScope =
  | { readonly kind: "all" }
  | { readonly kind: "range"; readonly from: number; readonly to: number }
  /** Any pages of the whole set's PDF, 1 is the first; the attached PDFs' pages count on after the last Sheet. */
  | { readonly kind: "pages"; readonly pages: readonly number[] };

export type PrintDocument = {
  readonly project: { readonly name: string };
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly patchingTableStyle: PatchingTableStyle;
  readonly tagSizePt?: number;
  /** The set's one paper size (Project panel); Arch D when absent. An Issue with no paper of its own prints on it. */
  readonly printPaper?: "archD" | "ansiB";
  /** For the split bubbles and the detail Sheets; a document from before Typicals has none. */
  readonly typicals?: readonly Typical[];
  readonly cableTypes?: readonly CableType[];
  readonly tagStyle?: TagStyle;
  /** For the riser Sheets (riser/print-riser.ts): model-linking's closets and rules, and the riser's own data. */
  readonly closets?: ClosetSource["closets"];
  readonly closetFloorRules?: ClosetSource["closetFloorRules"];
  readonly riser?: ClosetSource["riser"];
  /** For the View cones Layer's color; the built-in color when absent. */
  readonly layers?: readonly Layer[];
  /** The cover's facts and the set's issue record, for the front Sheets. */
  readonly front?: FrontMatter;
  readonly issues?: readonly SetIssue[];
};

export class IssueError extends Error {
  readonly name = "IssueError";
}


export function issuedSheets(document: PrintDocument): Sheet[] {
  // A draft (Sheet.inSet false) stays in the job but never goes out.
  return setSheets(document);
}

export function parsePrintScope(input: PrintScope | undefined, total: number): PrintScope {
  if (!input || input.kind === "all") {
    return { kind: "all" };
  }
  if (input.kind === "pages") {
    if (input.pages.length === 0 || input.pages.some((page) => !Number.isInteger(page) || page < 1)) throw new IssueError("Type whole page numbers");
    return { kind: "pages", pages: [...new Set(input.pages)].sort((a, b) => a - b) };
  }
  const from = input.from;
  const to = input.to;
  if (!Number.isInteger(from) || !Number.isInteger(to)) {
    throw new IssueError("Type whole page numbers");
  }
  if (from < 1 || to < 1) {
    throw new IssueError("Page range starts at 1");
  }
  if (from > to) {
    throw new IssueError("Type the page range from low to high");
  }
  if (total === 0) {
    throw new IssueError("This Project has no Pages to Issue");
  }
  if (from > total || to > total) {
    throw new IssueError("That page range is past the last Page");
  }
  return { kind: "range", from, to };
}

export function sheetsForIssue(document: PrintDocument, scope?: PrintScope): Sheet[] {
  const sheets = issuedSheets(document);
  // Every Sheet a draft (slice 19): say why there is nothing to print.
  if (sheets.length === 0 && allSheets(document).some((sheet) => sheet.inSet === false)) throw new IssueError("Every Page is a draft. Put one in the set to issue");
  const parsed = parsePrintScope(scope, sheets.length);
  if (sheets.length === 0) {
    throw new IssueError("This Project has no Pages to Issue");
  }
  if (parsed.kind === "all") {
    return sheets;
  }
  if (parsed.kind === "pages") return parsed.pages.flatMap((page) => sheets[page - 1] ?? []);
  return sheets.slice(parsed.from - 1, parsed.to);
}

export function issueFileName(projectName: string): string {
  return `${validatePlotName(projectName, "File name")}.pdf`;
}

/**
 * The issued PDF's name, by revision: "Lincoln MS Rev B.pdf". Each revision
 * gets its own file, so older issues stay in the job folder. An issue he does
 * not record is a check print and has its own name, which a later one replaces.
 */
export function issuedPdfName(base: string, revision: string | null): string {
  const stem = validatePlotName(base.replace(/\.(plt|pdf)$/i, ""), "File name");
  const rev = (revision ?? "").trim().replace(/[<>:"/\\|?*]/g, "-");
  return `${stem} ${rev ? `Rev ${rev}` : "Check Print"}.pdf`;
}

function clip(value: string, max: number): string {
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, Math.max(0, max - 1))}…`;
}

/** The red words a one-off draft print carries in its title block, where the status word goes. */
export const DRAFT_MARK = "DRAFT — NOT FOR CONSTRUCTION";

function drawTitleBlock(page: PdfPageBuilder, document: PrintDocument, sheet: Sheet, draft = false): void {
  const tb = sheet.titleBlock;
  const logo = logoForFirm(frontOf(document).companyLogo, tb.companyName);
  page.fillRgb("#ffffff").rectIn(0, 0, ARCH_D_WIDTH_IN, ARCH_D_HEIGHT_IN, "f");
  page.strokeRgb("#111111").lineWidthIn(0.012);
  // The Viewport's border prints after its content (drawViewportEdge), so
  // nothing inside the Viewport can print over it.
  drawTitleBlockStrip(page, {
    systemsDescription: tb.systemsDescription,
    sheetInSet: formatSheetInSet(document, sheet.id),
    drawingSize: drawingSizeLabel(sheet, document.printPaper),
    drawingNumber: drawingNumber(sheet.id),
    drawingScale: titleBlockScaleLabel(sheet, setPaper(document)),
    projectName: tb.projectName,
    site: titleBlockSiteText(sheet),
    address: tb.address,
    drawingTitle: titleBlockDrawingTitleText(sheet),
    // A draft print says so in red beside REVISION, in place of the set's status word.
    forRecord: draft || tb.forRecord,
    stamp: draft ? DRAFT_MARK : tb.stamp,
    revisions: sheetRevisionRows(sheet, document.issues),
    companyName: tb.companyName,
    companyAddress: tb.companyAddress,
    companyPhone: tb.companyPhone,
    companySite: tb.companySite,
    legalLine: tb.legalLine,
    ...(logo ? { companyLogo: logo } : {}),
    jobNumber: jobNumberLine(document),
  });
  const north = titleBlockNorth(sheet);
  if (north) drawGeneratedColumn(page, primsColumn(north.prims, sheet.template.paper.widthIn, sheet.template.paper.heightIn), { x: 0, y: 0 });
}

/**
 * The printed Underlay in Underlay Gray, as the screen draws it: black lands on
 * #7B8290 at 55% over the paper and white stays white. Per channel that is
 * `1 - 0.55 * (1 - gray) * (1 - sample)`, a straight line from sample 0 to 1,
 * which a PDF `/Decode` array draws with no pixel work.
 */
const UNDERLAY_GRAY = [0x7b, 0x82, 0x90].map((value) => value / 255);
export const UNDERLAY_GRAY_DECODE: readonly number[] = UNDERLAY_GRAY.flatMap((gray) => [1 - 0.55 * (1 - gray), 1]);

/**
 * Opacity below 100%: a white wash over the Underlay at 1 - opacity, which is
 * exactly what CSS opacity over the white paper paints on the desk.
 */
function washUnderlay(page: PdfPageBuilder, box: { x: number; y: number; w: number; h: number }, display: UnderlayDisplay, layerId: string): void {
  // The Underlay's Layer opacity multiplies its own, in the same wash: a vector plan resets alpha inside its
  // form, so the Layer's fade can't ride on it the way it rides on the Shapes and Devices (layer-fade.ts).
  const fade = fadeOf(page.layerFades, layerId);
  const alpha = fade < 1 ? Math.round((1 - display.opacity * fade) * 1000) / 1000 : underlayWashAlpha(display);
  if (alpha <= 0) {
    return;
  }
  page.save().fillAlpha(alpha).fillRgb("#ffffff").rectIn(box.x, box.y, box.w, box.h, "f").restore();
}

/** The overlap of two boxes; a zero-size box when they miss each other. */
function intersectRect(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) };
}

/** Under this many pixels to the paper inch a picture's pixels show as squares on a plotter unless the viewer smooths them. */
const SMOOTH_UNDER_PX_PER_IN = 200;

/**
 * The customer's marks on the plan's PDF (pdf-marks.ts), over the plan and cut as the plan is cut. They print
 * while the plan prints and the Customer marks Layer is on. True when it drew any.
 */
function drawCustomerMarks(page: PdfPageBuilder, sheet: Sheet, pdfSource: PdfUnderlaySource | null): boolean {
  const underlay = sheet.viewport.underlay;
  if (!underlay || !pdfSource?.marks || underlay.source.kind !== "pdf" || !underlayPrints(sheet) || isLayerHidden(sheet.layerStates, LAYER_CUSTOMER_MARKS)) return false;
  const view = viewportBoxInches(sheet);
  const place = underlay.placement;
  const shown = shownPlacement(underlay);
  const cut = { x: view.x + shown.xIn, y: view.y + shown.yIn, w: shown.widthIn, h: shown.heightIn };
  let drew = false;
  page.inLayer(LAYER_CUSTOMER_MARKS, () => {
    drew = drawPdfMarks(page, pdfSource, underlay.clip ? intersectRect(view, cut) : view, { x: view.x + place.xIn, y: view.y + place.yIn, w: place.widthIn, h: place.heightIn });
  });
  return drew;
}

function drawUnderlay(page: PdfPageBuilder, sheet: Sheet, pdfSource: PdfUnderlaySource | null): PdfUnderlayUse | null {
  const underlay = sheet.viewport.underlay;
  // An empty Viewport prints blank paper: the word "Viewport" is a screen hint only.
  // A photo he traced and hid for print (trace.ts) leaves only his black lines.
  if (!underlay || !underlayPrints(sheet)) {
    return null;
  }
  const place = underlay.placement;
  const view = viewportBoxInches(sheet);
  const xIn = view.x + place.xIn;
  const yIn = view.y + place.yIn;
  const display = underlayDisplayOf(underlay);
  const box = { x: xIn, y: yIn, w: place.widthIn, h: place.heightIn };
  // Crop plan (underlay-clip.ts): only the part inside the boundary prints, as the desk shows it.
  const shown = shownPlacement(underlay);
  const cut = { x: view.x + shown.xIn, y: view.y + shown.yIn, w: shown.widthIn, h: shown.heightIn };
  const seen = underlay.clip ? intersectRect(view, cut) : view;
  if (underlay.source.kind === "pdf" && pdfSource) {
    const use = drawPdfUnderlay(page, pdfSource, seen, box, display);
    washUnderlay(page, underlay.clip ? cut : box, display, underlay.layerId);
    // A cropped plan's hidden words leave the text layer, so Find lands only on what prints (Rahway Franklin gap 11).
    const keep = underlay.clip ? underlayKeepBox(pdfSource, box, seen) : null;
    return keep ? { ...use, keep } : use;
  }
  if (underlay.source.kind === "image") {
    try {
      const raw = decodeUnderlayBytes(underlay.source.bytesBase64);
      const image = imageFromBytes({ mimeType: underlay.source.mimeType, bytes: raw });
      if (image) {
        const burn = display.tone === "faded" ? underlayBurnGray(display) : null;
        if (underlay.clip) page.save().rectIn(cut.x, cut.y, cut.w, cut.h, "W n");
        page.imageIn({
          xIn,
          yIn,
          wIn: place.widthIn,
          hIn: place.heightIn,
          widthPx: image.width,
          heightPx: image.height,
          bytes: image.bytes,
          filter: image.filter,
          colorSpace: image.colorSpace,
          ...(image.alpha ? { alpha: image.alpha } : {}),
          // A picture with few pixels to the inch (a plan pasted into Visio, set large) prints with soft edges, not square pixels (Manchester Phase 3).
          smooth: image.width / Math.max(place.widthIn, 1e-9) < SMOOTH_UNDER_PX_PER_IN,
          // With levels, the tone is three blend fills over the picture instead (below).
          ...(display.tone === "faded" && burn === null ? { decode: UNDERLAY_GRAY_DECODE } : {}),
        });
        if (display.tone === "photo") {
          // Photo, as the vector plan's fills: mute the color, lift black to mid gray.
          page.save();
          page.rectIn(seen.x, seen.y, seen.w, seen.h, "W n");
          page.blend("Saturation", UNDERLAY_PHOTO_MUTE).raw("0.5 g").rectIn(xIn, yIn, place.widthIn, place.heightIn, "f");
          page.blend("Screen").raw(`${n(UNDERLAY_PHOTO_LIFT)} g`).rectIn(xIn, yIn, place.widthIn, place.heightIn, "f");
          page.restore();
        }
        if (burn !== null) {
          // The vector plan's fills (print-underlay-pdf.ts): drop color, stretch the levels, lift black to Underlay Gray.
          const [r, g, b] = UNDERLAY_SCREEN_RGB.map((value) => n(value));
          page.save();
          page.rectIn(seen.x, seen.y, seen.w, seen.h, "W n");
          page.blend("Saturation").raw("0.5 g").rectIn(xIn, yIn, place.widthIn, place.heightIn, "f");
          page.blend("ColorBurn").raw(`${n(burn)} g`).rectIn(xIn, yIn, place.widthIn, place.heightIn, "f");
          page.blend("Screen").raw(`${r} ${g} ${b} rg`).rectIn(xIn, yIn, place.widthIn, place.heightIn, "f");
          page.restore();
        }
        if (underlay.clip) page.restore();
        washUnderlay(page, underlay.clip ? cut : box, display, underlay.layerId);
        return null;
      }
    } catch {
      // Fall through to the labeled Underlay box.
    }
  }
  page.fillRgb("#dbe6f0").strokeRgb("#1f4e79").lineWidthIn(0.02).rectIn(xIn, yIn, place.widthIn, place.heightIn, "b");
  page.textIn({
    xIn: xIn + 0.12,
    yIn: yIn + 0.32,
    text: "Underlay",
    sizePt: 14,
    font: "F2",
    color: "#16324f",
  });
  page.textIn({
    xIn: xIn + 0.12,
    yIn: yIn + 0.58,
    text: clip(printedUnderlayName(underlay.source.fileName), 48),
    sizePt: 11,
    color: "#16324f",
  });
  return null;
}

function drawPatchingTable(page: PdfPageBuilder, document: PrintDocument, sheet: Sheet, style: PatchingTableStyle): void {
  const index = patchingPageIndex(sheet);
  const lines = linesOnPatchingSheet(document, index);
  const box = viewportBoxInches(sheet);
  const layout = patchingLayoutFor(sheet, lines.length, style);
  const pad = layout.marginIn;
  const titleH = layout.headerIn;
  const x = box.x + pad;
  const y = box.y + pad + titleH;
  const width = box.w - pad * 2;
  // The columns the job prints, in its order (the Print control); every column when it chose none.
  const printed = patchingPrintedColumns(document);
  const weightSum = printed.reduce((sum, column) => sum + column.weight, 0);
  const widths = printed.map((column) => (column.weight / weightSum) * width);
  const { headerH, dataH } = patchingRowHeights(layout, lines.length, box.h);

  page.fillRgb("#fff").rectIn(box.x, box.y, box.w, box.h, "f");
  // The heading speaks the title block's language: black Arial bold, not navy.
  page.textIn({
    xIn: x,
    yIn: box.y + pad + 0.3,
    text: sheet.titleBlock.drawingTitle || PATCHING_TITLE,
    sizePt: 18,
    font: "F2",
    color: "#111111",
  });

  // What the blank columns are for, at the table's right edge on the title's line (patching-print.ts).
  const fillIn = patchingFillInNote(lines.flatMap((line) => (line.kind === "row" ? [line.row] : [])), printed, document);
  if (fillIn) {
    const sizePt = PATCHING_FILL_IN_PT;
    page.textIn({ xIn: x + width - regularWidthIn(fillIn, sizePt) * 0.82, yIn: box.y + pad + 0.3, text: fillIn, sizePt, font: "ArialNarrow", color: "#111111" });
  }

  printed.map((column) => column.header).forEach((header, col) => {
    const left = x + widths.slice(0, col).reduce((sum, item) => sum + item, 0);
    page.fillRgb("#e8eef4").strokeRgb("#111").lineWidthIn(0.012).rectIn(left, y, widths[col] ?? 0, headerH, "b");
    // Bold and centered, as Schneider's schedule headers (UI audit 11, Left 2); narrow like the rows.
    page.textIn({
      xIn: left + Math.max(layout.cellPaddingIn, ((widths[col] ?? 0) - boldWidthIn(header, layout.typePt) * 0.82) / 2),
      yIn: patchingBaselineIn(y, headerH, layout.typePt),
      text: header,
      sizePt: layout.typePt,
      font: "F2",
      widthScale: 82,
      color: "#111111",
    });
  });

  if (lines.length === 0) {
    page.fillRgb("#fff").strokeRgb("#111").rectIn(x, y + headerH, width, dataH, "b");
    page.textIn({
      xIn: x + layout.cellPaddingIn,
      yIn: patchingBaselineIn(y + headerH, dataH, layout.typePt),
      text: "No IP Blocks",
      sizePt: layout.typePt,
      font: "ArialNarrow",
      color: "#444444",
    });
  } else {
    let rowIndex = -1;
    lines.forEach((line, lineIndex) => {
      const top = y + headerH + lineIndex * dataH;
      if (line.kind === "band") {
        // A closet heading across the whole table, as the set schedules band a group.
        page.fillRgb(BAND_FILL).strokeRgb("#111").lineWidthIn(0.01).rectIn(x, top, width, dataH, "b");
        page.textIn({ xIn: x + layout.cellPaddingIn, yIn: patchingBaselineIn(top, dataH, layout.typePt), text: line.heading, sizePt: layout.typePt, font: "F2", color: "#111111" });
        return;
      }
      const row = line.row;
      rowIndex += 1;
      const fill = rowIndex % 2 === 0 ? "#ffffff" : "#f7f9fb";
      const values = printed.map((column) => patchingPrintCell(row, column.key, document));
      values.forEach((value, col) => {
        const left = x + widths.slice(0, col).reduce((sum, item) => sum + item, 0);
        page.fillRgb(fill).strokeRgb("#111").lineWidthIn(0.01).rectIn(left, top, widths[col] ?? 0, dataH, "b");
        // A long cell wraps inside its own box, so the next cell's fill never covers its end (bughunt 38).
        const cell = patchingCellText(value, { top, w: widths[col] ?? 0, h: dataH }, layout.typePt, layout.cellPaddingIn);
        for (const line of cell.lines) page.textIn({ xIn: left + layout.cellPaddingIn, yIn: line.yIn, text: line.text, sizePt: cell.sizePt, font: "ArialNarrow", color: "#111111" });
      });
    });
  }
  // No builder's footer ("14 IP Devices · 10 pt Arial Narrow"): the issued
  // page carries the table and the title block, nothing about how it was made.
}

type BuiltSheetPage = { readonly page: ReturnType<PdfPageBuilder["build"]>; readonly use: PdfUnderlayUse | null };

/** A note's words as they print: its live references read now (note-refs.ts). */
function notesWords(document: PrintDocument, sheet?: Sheet): (text: string) => string {
  return (text) => noteText(document as unknown as NoteRefHost, text, sheet);
}

/**
 * What a page Plot draws puts inside its frame, from the job or, for a locked
 * page, from the copy it was locked to (recipes/page-state.ts). True when it
 * drew; false for a plan or his own Sheet.
 */
function drawMadeContent(page: PdfPageBuilder, document: PrintDocument, sheet: Sheet): boolean {
  const { host, sheet: drawn } = drawSource(document, sheet);
  // A schedule page always prints its table, whatever the Schedule table Layer says: hidden, it would
  // print a blank page. In the set is how a page leaves the issue (layers.ts LAYER_SCHEDULE_TABLE).
  if (isPatchingSheet(drawn)) drawPatchingTable(page, host, drawn, document.patchingTableStyle);
  else if (isDetailSheet(drawn)) drawDetailSheet(page, host, drawn);
  else if (isRiserSheet(drawn)) drawRiserSheet(page, { ...host, typicals: host.typicals ?? [], cableTypes: host.cableTypes ?? [] }, drawn);
  else if (isPhotoSheet(drawn)) drawPhotoSheet(page, host as unknown as PhotoHost, drawn);
  else if (isSystemDiagramSheet(drawn)) drawDiagramSheet(page, { ...host, typicals: host.typicals ?? [], cableTypes: host.cableTypes ?? [] } as unknown as DiagramHost, drawn);
  else if (isSetScheduleSheet(drawn)) drawSetScheduleSheet(page, { ...host, typicals: host.typicals ?? [], cableTypes: host.cableTypes ?? [] } as unknown as SetScheduleHost, drawn);
  // The cover, Legend and Drawing List lock too (slice 13 leftovers): a locked one draws from its copy.
  else if (isFrontSheet(drawn)) drawFrontSheet(page, host as unknown as FrontHost, drawn);
  else return false;
  return true;
}

/**
 * A generated page's drawing as PDF operators, without its title block or his
 * Shapes: two drawings of one page compare by it (recipes/out-of-date.ts).
 * Null for a page Plot does not draw this way.
 */
export function madeContentOps(document: PrintDocument, sheet: Sheet): string | null {
  const page = new PdfPageBuilder();
  return drawMadeContent(page, document, sheet) ? page.build().operators : null;
}

function renderSheetPage(document: PrintDocument, sheet: Sheet, pdfSource: PdfUnderlaySource | null, planText: readonly PlanTextBox[], draft = false, marksParts = false): BuiltSheetPage {
  const page = new PdfPageBuilder();
  page.marksParts = marksParts;
  page.layerFades = layerFades(document.layers);
  let use: PdfUnderlayUse | null = null;
  drawTitleBlock(page, document, sheet, draft);
  // On every page the Viewport's frame is the only crop: what he drew or dragged past it never prints over the
  // title block (the canvas inside is endless, sheet.ts CANVAS_REACH_IN).
  const framed = (draw: () => void): void => {
    page.save();
    clipToViewport(page, sheet);
    draw();
    page.restore();
    drawViewportEdge(page, sheet);
  };
  if (isPatchingSheet(sheet)) {
    framed(() => {
      drawMadeContent(page, document, sheet);
      drawShapes(page, sheet);
    });
  } else if (isDetailSheet(sheet)) {
    framed(() => drawMadeContent(page, document, sheet));
  } else if (isFrontSheet(sheet)) {
    // The cover, Legend and Drawing List draw themselves from the job; the
    // cover's numbered Notes print over the empty bottom of its frame.
    framed(() => {
      drawMadeContent(page, document, sheet);
      drawShapes(page, sheet);
    });
    drawNotesFrame(page, sheet, false, notesWords(document, sheet));
  } else if (isRiserSheet(sheet) || isSystemDiagramSheet(sheet) || isPhotoSheet(sheet) || isSetScheduleSheet(sheet)) {
    framed(() => {
      drawMadeContent(page, document, sheet);
      drawShapes(page, sheet);
    });
  } else if (isHandLayoutSheet(sheet)) {
    framed(() => {
      drawHandLayoutSheet(page, sheet);
      drawShapes(page, sheet);
    });
  } else if (isCustomTableSheet(sheet)) {
    framed(() => {
      drawCustomTableSheet(page, document as unknown as CustomHost, sheet);
      drawShapes(page, sheet);
    });
  } else {
    // Everything in the Viewport is cut at the border's inner edge, as the
    // desk cuts it, and the border prints on top.
    page.save();
    clipToViewport(page, sheet);
    // The plan's Layer opacity goes into its white wash (washUnderlay), not round it.
    page.inLayer(sheet.viewport.underlay?.layerId, () => {
      use = page.planPicture(() => drawUnderlay(page, sheet, pdfSource));
    }, { fade: 1 });
    if (use && drawCustomerMarks(page, sheet, pdfSource)) use = { ...(use as PdfUnderlayUse), marks: true };
    // Wipeouts hide the picture, and only the picture (wipeout.ts).
    drawWipeouts(page, sheet);
    // Camera view cones sit on the plan, under walls, Shapes and Devices, as on the desk.
    drawViewCones(page, document, sheet, planText);
    // Gateway circles and radio beams, only with the Coverage Layer on.
    drawRanges(page, document, sheet);
    drawShapes(page, sheet, "strokes", planText, document.devices);
    // Cable pathways run over the plan and its walls, under the Devices they serve.
    drawPathways(page, document, sheet, runsLeavingFloor(document, sheet), planText, backboneRouteLabels(document as never, sheet.id));
    // Words go over the routes, as the desk stacks them: a room name's white halo breaks the line behind it,
    // where the line used to run through the letters (St Leos B02 "VP", "NURSE", hub Nov 12).
    drawShapes(page, sheet, "text");
    drawMatchLineLabels(page, document, sheet);
    // Devices and their tags are the top annotation layer: no arrow or callout prints over a tag.
    // A Typical's parts placed on the plan (a head end's donor antennas on the roof, part-spots.ts), under the Devices.
    drawPartSpots(page, document, sheet);
    drawDevices(page, document, sheet, planText);
    drawMarkers(page, sheet);
    page.restore();
    drawViewportEdge(page, sheet);
    // Enlarged closet plans (G14): zoomed frames of the same plan, over it.
    // Each added view draws the plan with the same code, through its own transform (docs/ui/viewports/DESIGN.md).
    const planIn = (marks: boolean): DrawPlanContent => (inner, seen) => {
      inner.inLayer(seen.viewport.underlay?.layerId, () => inner.planPicture(() => drawUnderlay(inner, seen, use ? pdfSource : null)), { fade: 1 });
      if (use && marks) drawCustomerMarks(inner, seen, pdfSource);
      drawShapes(inner, seen, "strokes", planText, document.devices);
      drawPathways(inner, document, seen, runsLeavingFloor(document, seen));
      drawShapes(inner, seen, "text");
    };
    // An enlarged view shows the customer's marks too; the small key plan leaves them out.
    drawEnlargedPlans(page, document, sheet, planIn(true));
    drawNotesFrame(page, sheet, notesNeedBacking(sheet, viewportBoxInches(sheet), underlayPrints(sheet)), notesWords(document, sheet));
    // The bar scale and key plan, in the frame's lower right corner (plan-furniture.ts).
    const furniture = planFurniture(document, sheet);
    // The key plan's view of the whole floor, under its lines (key-plan-view.ts).
    if (furniture?.keyView) drawKeyView(page, sheet, furniture.keyView.vp, planIn(false));
    if (furniture) drawGeneratedColumn(page, { ...furniture, scale: 1 }, viewportBoxInches(sheet));
    drawPlanBoxes(page, document, sheet);
  }
  // A schedule put on the Page (Put on sheet) prints where the desk shows it, over the plan and
  // its boxes, unless its Layer is off. A schedule page draws its own table (#641).
  if (sheet.sheetTable && !isSetScheduleSheet(sheet) && !isLayerHidden(sheet.layerStates, LAYER_SCHEDULE_TABLE)) {
    page.inLayer(LAYER_SCHEDULE_TABLE, () => drawPlacedSheetTable(page, document as unknown as PlotDocument, sheet));
  }
  return { page: page.build(), use };
}

/** The boxes Plot prints on a plan: its legend, the camera count and the Removed box. */
function drawPlanBoxes(page: PdfPageBuilder, document: PrintDocument, sheet: Sheet): void {
  // The plan's own legend, when its box is on in the Show row (plan-legend.ts): white under it, so the plan does not show through.
  const legend = planLegend(document as unknown as FrontHost, sheet);
  if (legend) {
    const view = viewportBoxInches(sheet);
    page.inLayer(LAYER_PLAN_LEGEND, () => {
      page.fillRgb("#ffffff").rectIn(view.x + legend.box.x, view.y + legend.box.y, legend.box.w, legend.box.h, "f");
      drawFrontItems(page, legend.items, view);
    });
  }
  // EDC's camera count box and Removed box, each on its own Layer (plan-boxes.ts): white under them too.
  for (const planBox of planBoxes(document as unknown as FrontHost, sheet)) {
    const view = viewportBoxInches(sheet);
    page.inLayer(planBox.layerId, () => {
      page.fillRgb("#ffffff").rectIn(view.x + planBox.box.x, view.y + planBox.box.y, planBox.box.w, planBox.box.h, "f");
      drawFrontItems(page, planBox.items, view);
    });
  }
}

/**
 * The page's own printed words and lines as PDF operators, for Search (page-words.ts): the title block, what Plot
 * draws, and the boxes and tables it sets on a plan. His Shapes, Devices and keynotes are left out, since Search
 * finds each of those as itself.
 */
export function pagePrintsOps(document: PrintDocument, sheet: Sheet): string {
  const page = new PdfPageBuilder();
  drawTitleBlock(page, document, sheet);
  if (isHandLayoutSheet(sheet)) drawHandLayoutSheet(page, sheet);
  else if (isCustomTableSheet(sheet)) drawCustomTableSheet(page, document as unknown as CustomHost, sheet);
  else if (!drawMadeContent(page, document, sheet)) {
    const furniture = planFurniture(document, sheet);
    if (furniture) drawGeneratedColumn(page, { ...furniture, scale: 1 }, viewportBoxInches(sheet));
    drawPlanBoxes(page, document, sheet);
  }
  if (sheet.sheetTable && !isSetScheduleSheet(sheet) && !isLayerHidden(sheet.layerStates, LAYER_SCHEDULE_TABLE)) {
    drawPlacedSheetTable(page, document as unknown as PlotDocument, sheet);
  }
  return page.build().operators;
}

/** Loads each printed PDF Underlay once; a file that will not load stays null. */
/**
 * Plans already loaded for print, by page and file. Issue read every plan again each time
 * (2.8 s on a 45 Sheet job, Nov 9); the file's bytes never change, so one load serves every Issue.
 */
const loadedUnderlays = new Map<string, Promise<PdfUnderlaySource | null>>();

async function loadPdfUnderlays(sheets: readonly Sheet[]): Promise<Map<string, PdfUnderlaySource | null>> {
  const byBytes = loadedUnderlays;
  const live = new Set<string>();
  const out = new Map<string, PdfUnderlaySource | null>();
  for (const sheet of sheets) {
    // With the Plan marks Layer off, the plan's page loses the old set's marks (plan-marks.ts).
    const underlay = shownUnderlay(sheet);
    if (!underlay || underlay.source.kind !== "pdf" || isPatchingSheet(sheet) || isDetailSheet(sheet) || isRiserSheet(sheet) || isSystemDiagramSheet(sheet) || isPhotoSheet(sheet) || isSetScheduleSheet(sheet) || isCustomTableSheet(sheet) || isHandLayoutSheet(sheet) || isLayerHidden(sheet.layerStates, underlay.layerId)) {
      continue;
    }
    const key = `${underlay.source.page}${planMarksKey(underlay)}${planLayersKey(underlay)}:${underlay.source.bytesBase64}`;
    live.add(key);
    if (!byBytes.has(key)) {
      byBytes.set(key, loadPdfUnderlay(underlay).catch((error: unknown) => {
        byBytes.delete(key);
        throw error;
      }));
    }
    out.set(sheet.id, await byBytes.get(key)!);
  }
  // Oldest out first, so a job whose plans were swapped many times does not keep them all.
  for (const key of byBytes.keys()) {
    if (byBytes.size <= 40) break;
    if (!live.has(key)) byBytes.delete(key);
  }
  return out;
}

/** True when the plan's own PDF came with marks and they print (KAL-1001: Export PDF's "Pages with marks"). */
export async function sheetHasCustomerMarks(sheet: Sheet, layers: PrintDocument["layers"]): Promise<boolean> {
  const printed = sheetAsPrinted(sheet, layers);
  if (printed.viewport.underlay?.source.kind !== "pdf" || !underlayPrints(printed) || isLayerHidden(printed.layerStates, LAYER_CUSTOMER_MARKS)) return false;
  return Boolean((await loadPdfUnderlays([printed])).get(printed.id)?.marks);
}

/**
 * Reads the plans a whole-set Issue needs while the Issue box is still open, one file at a time
 * with a breath between, so pressing Issue starts on Sheet 1 instead of on ten seconds of reading.
 */
export async function warmIssueReads(document: PrintDocument): Promise<void> {
  const sheets = sheetsForIssue(document).map((sheet) => sheetAsPrinted(sheet, document.layers));
  for (const sheet of sheets) {
    await loadPdfUnderlays([sheet]).catch(() => undefined);
    if (!(isPatchingSheet(sheet) || isDetailSheet(sheet) || isRiserSheet(sheet))) await loadPlanText(sheet).catch(() => []);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/**
 * The Issue PDF. Async because a PDF Underlay is read and copied into the page
 * by pdf-lib, which also writes the file (`writeArchDPdf`).
 */
/** The paper the whole set prints on, from the Project's Paper pick (Isaiah, 2026-10-02: one size per set). */
export function setPaper(document: Pick<PrintDocument, "printPaper">): PrintPaper {
  return document.printPaper === "ansiB" ? "half" : "arch-d";
}

/** Every page of a set prints on one paper, the Project's Paper pick: an Issue picks no paper of its own (Isaiah, 2026-10-02). */
/** Called before each Sheet is drawn, and once more with done === total before the plans go in, so a long set can say where it is and let the screen repaint. */
export type IssueProgress = (done: number, total: number) => void | Promise<void>;

export async function renderIssuePdf(document: PrintDocument, scope?: PrintScope, onProgress?: IssueProgress): Promise<Uint8Array> {
  const sheets = sheetsForIssue(document, scope);
  if (scope?.kind === "pages") {
    const last = issuedSheets(document).length;
    const attached = new Set(scope.pages.filter((page) => page > last).map((page) => page - last - 1));
    const drawn = sheets.length > 0 ? await renderSheetsPdf(document, sheets, false, onProgress) : await emptyPdf();
    return attached.size > 0 ? appendAttachments(drawn, document.front?.attachments, (index) => attached.has(index)) : drawn;
  }
  const bytes = await renderSheetsPdf(document, sheets, false, onProgress);
  // The Drawing List's Attached PDFs go at the end of the whole set, never with a page range (slice 19).
  return !scope || scope.kind === "all" ? appendAttachments(bytes, document.front?.attachments) : bytes;
}

/**
 * One Sheet printed on its own, marked "DRAFT — NOT FOR CONSTRUCTION" in its
 * title block (slice 19): a draft goes out once for a look without joining
 * the set, so nothing is recorded and no count changes.
 */
export async function renderDraftPdf(document: PrintDocument, sheetId: string): Promise<Uint8Array> {
  const sheet = allSheets(document).find((item) => item.id === sheetId);
  if (!sheet) throw new IssueError("That Page is not in this job");
  return renderSheetsPdf(document, [sheet], true);
}

/** One Page as it prints, with no DRAFT mark: Home's preview of a job or a job template (KAL-907). */
export async function renderPreviewPdf(document: PrintDocument, sheetId: string): Promise<Uint8Array> {
  const sheet = allSheets(document).find((item) => item.id === sheetId);
  if (!sheet) throw new IssueError("That Page is not in this job");
  return renderSheetsPdf(document, [sheet], false);
}

/** Every page of the set as it prints, with its Devices, pathways and floor plans marked: what the Visio file is made from (visio-export.ts). */
export type MarkedPage = { readonly sheet: Sheet; readonly page: PdfPageContent; readonly use: PdfUnderlayUse | null };

export async function markedPages(document: PrintDocument, onProgress?: IssueProgress): Promise<MarkedPage[]> {
  const { sheets, built } = await drawSheets(document, sheetsForIssue(document), false, onProgress, false, true);
  return built.map((item, index) => ({ sheet: sheets[index]!, ...item }));
}

/** Pages with nothing but the given pictures, on the drawing canvas, one page each: Visio's pictures are made from it. */
export async function picturePagesPdf(pages: readonly { readonly page: PdfPageContent; readonly use: PdfUnderlayUse | null }[]): Promise<Uint8Array> {
  const bytes = await writeArchDPdf(pages.map((item) => item.page), { pages: pages.map((_, index) => ({ label: String(index + 1), title: "Picture" })), title: "Pictures" });
  return attachPdfUnderlays(bytes, pages.map((item) => item.use));
}

/**
 * One Page for the whole set view's picture (src/sheet/set-pictures.ts). `mark` changes when what the
 * Page draws changes, so an edit elsewhere in the job never draws this Page's picture again; `write`
 * makes its PDF, the dear half, only when the picture is wanted.
 */
export async function pagePicture(document: PrintDocument, sheetId: string): Promise<{ mark: string; write(): Promise<Uint8Array> }> {
  const sheet = allSheets(document).find((item) => item.id === sheetId);
  if (!sheet) throw new IssueError("That Page is not in this job");
  const drawn = await drawSheets(document, [sheet], false, undefined, true);
  const underlay = drawn.sheets[0] ? shownUnderlay(drawn.sheets[0]) : null;
  const bytes = underlay?.source.bytesBase64 ?? "";
  const plan = underlay ? `${underlay.source.fileName}|${underlay.source.page}|${bytes.length}|${bytes.slice(-64)}${planMarksKey(underlay)}${planLayersKey(underlay)}|${JSON.stringify(underlay.placement)}|${JSON.stringify(underlayDisplayOf(underlay))}` : "";
  const page = drawn.built[0]!.page;
  const images = page.images.map((image) => `${image.name}:${image.width}x${image.height}:${image.bytes.length}`).join(",");
  const alphas = [...(page.alphas ?? [])].join(",");
  return {
    mark: `${textMark(page.operators)}-${textMark(`${plan}|${images}|${alphas}`)}`,
    write: () => writeSheets(document, drawn.sheets, drawn.built, false, true),
  };
}

/** A short mark for a long text (cyrb53): two texts that differ get different marks for our purposes. */
function textMark(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

/** The PDF file name a draft print gets: "Lincoln MS C02 Draft.pdf". */
export function draftPdfName(base: string, sheetId: string): string {
  const stem = validatePlotName(base.replace(/\.(plt|pdf)$/i, ""), "File name");
  return `${stem} ${drawingNumber(sheetId).replace(/[<>:"/\\|?*]/g, "-")} Draft.pdf`;
}

async function renderSheetsPdf(document: PrintDocument, given: readonly Sheet[], draft: boolean, onProgress?: IssueProgress): Promise<Uint8Array> {
  const { sheets, built } = await drawSheets(document, given, draft, onProgress);
  // Done with the drawing: what is left is putting the plans under the pages (done === total).
  if (onProgress) await onProgress(sheets.length, sheets.length);
  return writeSheets(document, sheets, built, draft);
}

async function drawSheets(document: PrintDocument, given: readonly Sheet[], draft: boolean, onProgress?: IssueProgress, asOnDesk = false, marksParts = false): Promise<{ sheets: readonly Sheet[]; built: BuiltSheetPage[] }> {
  // A Don't print Layer is on the desk only: every page goes out with it hidden (layer-print.ts).
  const sheets = asOnDesk ? given : given.map((sheet) => sheetAsPrinted(sheet, document.layers));
  const sources = await loadPdfUnderlays(sheets);
  // The plan's words, read as the desk reads them, so each Zone tag steps off the architect's label in the same spot.
  const words = await Promise.all(sheets.map((sheet) => (isPatchingSheet(sheet) || isDetailSheet(sheet) || isRiserSheet(sheet) || isSystemDiagramSheet(sheet) || isPhotoSheet(sheet) ? Promise.resolve([]) : loadPlanText(sheet).catch(() => []))));
  // One Sheet at a time, with a breath between: 45 Sheets drew in one frozen block of 40 seconds
  // with nothing on screen but "Issuing…" (Nov 9 walk).
  const built: BuiltSheetPage[] = [];
  for (const [index, sheet] of sheets.entries()) {
    if (onProgress) await onProgress(index, sheets.length);
    built.push(renderSheetPage(document, sheet, sources.get(sheet.id) ?? null, words[index] ?? [], draft, marksParts));
  }
  return { sheets, built };
}

async function writeSheets(document: PrintDocument, sheets: readonly Sheet[], built: readonly BuiltSheetPage[], draft: boolean, asOnDesk = false): Promise<Uint8Array> {
  const pages = sheets.map((sheet) => {
    const label = drawingNumber(sheet.id);
    return { label, title: sheetBookmarkTitle(label, sheet.titleBlock.drawingTitle || sheet.name) };
  });
  // The file's own Title, as the title blocks read: the job and the last revision recorded.
  const lastIssue = document.issues?.at(-1)?.number.trim();
  const title = `${document.project.name}${lastIssue ? ` Rev ${lastIssue}` : ""}${draft ? " (draft)" : ""}`;
  // A Typical's code in a schedule cell or a bubble opens its detail Sheet. A cable type of the same code ("A1") wins: it is left alone.
  const cableCodes = new Set((document.cableTypes ?? []).map((type) => type.code.trim()));
  const codes = new Map<string, string>();
  const detailHost = { typicals: document.typicals ?? [], devices: document.devices, sections: document.sections as never };
  for (const typical of typicalsInSet(detailHost)) {
    const code = typicalCode(typical);
    const sheetNumber = typicalSheetOf(detailHost, typical.id);
    if (sheetNumber && !cableCodes.has(code)) codes.set(code, sheetNumber);
  }
  const bytes = await writeArchDPdf(built.map((item) => item.page), { pages, layers: document.layers ?? defaultLayers(), title, author: EDC_COMPANY.name, codes, marks: pdfMarksOf(sheets) });
  const planned = await attachPdfUnderlays(bytes, built.map((item) => item.use));
  // The desk shows the drawing canvas edge to edge. Half size (11x17) is one transform per page at write time (riser decision 11).
  return asOnDesk ? planned : onPaper(planned, setPaper(document));
}

export function validateIssueSet(document: PrintDocument, scope?: PrintScope): PrintScope {
  const sheets = issuedSheets(document);
  if (sheets.length === 0) {
    throw new IssueError("This Project has no Pages to Issue");
  }
  return parsePrintScope(scope, sheets.length);
}

export { inspectIssuePdf, DEFAULT_PATCHING_TABLE_STYLE };
export type { PatchingTableStyle };
