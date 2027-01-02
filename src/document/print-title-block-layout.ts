import {
  BRAND_WIDTH_IN,
  MAIN_WIDTH_IN,
  META_WIDTH_IN,
  PROJECT_TITLE_HEIGHT_IN,
  PROJECT_WIDTH_IN,
  REVISION_HEAD_HEIGHT_IN,
  REVISION_WIDTH_IN,
  STRIP_HEIGHT_IN,
  SYSTEMS_HEIGHT_IN,
  TITLE_STRIP_BOXES,
} from "../sheet/title-block-layout.ts";
import { PX, TB_CSS, block, blockHeight, type TbRect, type TbText } from "./print-title-block-css.ts";

export type { TbRect, TbText };
import { layoutBrand, layoutRevision } from "./print-title-block-parts.ts";
import type { TypicalImage } from "./typicals.ts";
import { clampedDrawingTitle, fittedStyle } from "./title-block-fit.ts";

/**
 * The title block as the screen lays it out, in strip inches: x runs along the
 * strip from its start, y runs down from its top, before the -90deg turn that
 * stands it up the right edge of the paper. Boxes come from title-block-layout.ts,
 * the same source the screen's widths come from; padding and type from TB_CSS.
 */
export type TitleBlockPrintLayout = {
  /** Filled 1 px rules, as Chrome paints each cell border. */
  readonly rules: readonly TbRect[];
  /** The two rounded boxes: a 1 px ring inside each rect with radius `r`. */
  readonly rings: readonly (TbRect & { readonly r: number })[];
  readonly texts: readonly TbText[];
  readonly logo: TbRect;
};

export type TitleBlockPrintValues = {
  readonly systemsDescription: string;
  readonly sheetInSet: string;
  readonly drawingSize: string;
  readonly drawingNumber: string;
  readonly drawingScale: string;
  readonly projectName: string;
  readonly site: string;
  readonly address: string;
  readonly drawingTitle: string;
  readonly forRecord: boolean;
  readonly stamp?: string;
  readonly revisions: readonly { readonly number: string; readonly date: string; readonly description: string; readonly by: string }[];
  readonly companyName?: string;
  readonly companyAddress: string;
  readonly companyPhone: string;
  readonly companySite: string;
  readonly legalLine: string;
  /** The firm's own logo; Eastern DataComm's needs none (print-logo.ts). */
  readonly companyLogo?: TypicalImage;
  /** "Job Number: 24-117" under the address; absent or "" prints nothing (decision 7). */
  readonly jobNumber?: string;
};

function layoutMeta(values: TitleBlockPrintValues, rules: TbRect[], texts: TbText[]): void {
  const H = STRIP_HEIGHT_IN;
  const metaW = META_WIDTH_IN - PX;
  rules.push({ x: META_WIDTH_IN, y: PX, w: PX, h: H - 2 * PX });
  rules.push({ x: PX, y: SYSTEMS_HEIGHT_IN, w: metaW, h: PX });
  const pad = TB_CSS.systemsPad;
  const sysBox = { x: PX + pad.x, w: metaW - 2 * pad.x };
  const labTop = PX + pad.top;
  const labH = block(texts, "Systems Description", TB_CSS.lab, sysBox, labTop, "center");
  block(texts, values.systemsDescription, fittedStyle("systemsDescription", values.systemsDescription), sysBox, labTop + labH + TB_CSS.systemsGap, "center");

  const lowerTop = PX + SYSTEMS_HEIGHT_IN;
  const colW = metaW / 2;
  const cellH = (H - 2 * PX - SYSTEMS_HEIGHT_IN) / 2;
  rules.push({ x: colW, y: lowerTop, w: PX, h: 2 * cellH });
  rules.push({ x: PX, y: lowerTop + cellH, w: metaW, h: PX });
  const cells = [
    { col: 0, row: 0, label: "Page in Set", value: values.sheetInSet },
    { col: 0, row: 1, label: "Drawing Number", value: values.drawingNumber },
    { col: 1, row: 0, label: "Drawing Size", value: values.drawingSize },
    { col: 1, row: 1, label: "Drawing Scale", value: values.drawingScale },
  ];
  const cp = TB_CSS.cellPad;
  for (const cell of cells) {
    const x = PX + cell.col * colW;
    const w = colW - (cell.col === 0 ? PX : 0);
    const top = lowerTop + cell.row * cellH + (cell.row === 1 ? PX : 0) + cp.top;
    const box = { x: x + cp.x, w: w - 2 * cp.x };
    const labH = block(texts, cell.label, TB_CSS.lab, box, top, "center");
    const style = cell.label === "Drawing Scale" ? fittedStyle("drawingScale", cell.value) : TB_CSS.val;
    block(texts, cell.value, style, box, top + labH + TB_CSS.valGap, "center");
  }
}

function layoutProject(values: TitleBlockPrintValues, rules: TbRect[], texts: TbText[]): void {
  const H = STRIP_HEIGHT_IN;
  const x0 = PX + META_WIDTH_IN;
  const innerW = PROJECT_WIDTH_IN - PX;
  rules.push({ x: x0 + innerW, y: PX, w: PX, h: H - 2 * PX });
  const titleTop = H - PX - PROJECT_TITLE_HEIGHT_IN;
  rules.push({ x: x0, y: titleTop, w: innerW, h: PX });

  const pad = TB_CSS.projPad;
  const box = { x: x0 + pad.x, w: innerW - 2 * pad.x };
  const gap = TB_CSS.projGap;
  const job = values.jobNumber?.trim() ?? "";
  const heights = [
    blockHeight(values.projectName, fittedStyle("projectName", values.projectName), box.w),
    blockHeight(values.site, fittedStyle("site", values.site), box.w),
    blockHeight(values.address, fittedStyle("address", values.address), box.w),
  ];
  if (job) heights.push(blockHeight(job, TB_CSS.projJob, box.w));
  const total = heights.reduce((sum, h) => sum + h, 0) + (heights.length - 1) * gap;
  const content = titleTop - PX - pad.top - pad.bottom;
  let y = PX + pad.top + (content - total) / 2;
  y += block(texts, values.projectName, fittedStyle("projectName", values.projectName), box, y, "left") + gap;
  y += block(texts, values.site, fittedStyle("site", values.site), box, y, "left") + gap;
  y += block(texts, values.address, fittedStyle("address", values.address), box, y, "left") + gap;
  if (job) block(texts, job, TB_CSS.projJob, box, y, "left");

  const tp = TB_CSS.titlePad;
  const title = clampedDrawingTitle(values.drawingTitle);
  const titleStyle = fittedStyle("drawingTitle", values.drawingTitle);
  const titleBox = { x: x0 + tp.x, w: innerW - 2 * tp.x };
  // `align-content: center`: one line or two, it stands in the middle of its box.
  const spare = PROJECT_TITLE_HEIGHT_IN - PX - 2 * tp.top - blockHeight(title, titleStyle, titleBox.w);
  block(texts, title, titleStyle, titleBox, titleTop + PX + tp.top + Math.max(0, spare) / 2, "left");
}

export function titleBlockPrintLayout(values: TitleBlockPrintValues): TitleBlockPrintLayout {
  const rules: TbRect[] = [];
  const texts: TbText[] = [];
  layoutMeta(values, rules, texts);
  layoutProject(values, rules, texts);
  layoutRevision(values, rules, texts, { x: MAIN_WIDTH_IN - PX - REVISION_WIDTH_IN, headH: REVISION_HEAD_HEIGHT_IN });
  const brand = TITLE_STRIP_BOXES.company;
  const logo = layoutBrand(values, texts, brand);
  const r = TB_CSS.radius;
  return {
    rules,
    rings: [
      { x: 0, y: 0, w: MAIN_WIDTH_IN, h: STRIP_HEIGHT_IN, r },
      { x: brand.x, y: 0, w: BRAND_WIDTH_IN, h: STRIP_HEIGHT_IN, r },
    ],
    texts,
    logo,
  };
}
