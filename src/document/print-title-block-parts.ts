import { REVISION_WIDTH_IN, STRIP_HEIGHT_IN } from "../sheet/title-block-layout.ts";
import { PX, TB_CSS, baselineIn, block, lineIn, widthIn, wrapLines, type TbRect, type TbText } from "./print-title-block-css.ts";
import { EDC_LOGO_ASPECT } from "./print-logo.ts";
import { revisionCellFit } from "./revision-cell-fit.ts";
import { fitPicture } from "./company-logo.ts";
import type { TypicalImage } from "./typicals.ts";
import { companyContactLine, DEFAULT_COMPANY_NAME, isEdcCompany } from "./sheet.ts";

type Values = {
  readonly forRecord: boolean;
  /** The status word the stamp prints; blank prints "For Record". */
  readonly stamp?: string;
  readonly revisions: readonly { readonly number: string; readonly date: string; readonly description: string; readonly by: string }[];
  /** The firm on the first contact line; absent is Eastern DataComm's. */
  readonly companyName?: string;
  readonly companyAddress: string;
  readonly companyPhone: string;
  readonly companySite: string;
  readonly legalLine: string;
  readonly companyLogo?: Pick<TypicalImage, "widthPx" | "heightPx">;
};

const HEADERS = ["#", "DATE", "DESCRIPTION", "BY"] as const;
const KEYS = ["number", "date", "description", "by"] as const;

/**
 * `.tb-rev`: the REVISION head with the For Record stamp beside it on a shared
 * baseline, then a grid of six equal rows, the first the column heads, so the
 * line over the third revision is the strip's second line across
 * (title-block-layout.ts). Each row's line is its top. Columns are the CSS
 * grid's 8/20/60/12 percent; text is centered except the description, which
 * reads from the left.
 */
export function layoutRevision(
  values: Values,
  rules: TbRect[],
  texts: TbText[],
  at: { readonly x: number; readonly headH: number },
): void {
  const H = STRIP_HEIGHT_IN;
  const x0 = at.x;
  const w = REVISION_WIDTH_IN - PX;
  rules.push({ x: x0, y: PX, w: PX, h: H - 2 * PX });
  rules.push({ x: x0 + PX, y: at.headH, w, h: PX });

  // `align-items: baseline`: the taller stamp sets the line's baseline. An
  // empty stamp has no text, so its baseline is its top and REVISION leads.
  const headTop = PX + TB_CSS.revHeadPad.top;
  const revBase = baselineIn(TB_CSS.revision);
  const stamp = values.forRecord ? values.stamp?.trim() || "For Record" : "";
  const recBase = stamp ? baselineIn(TB_CSS.record) : 0;
  const baseline = headTop + Math.max(revBase, recBase);
  const revX = x0 + PX + TB_CSS.revHeadPad.x;
  texts.push({ x: revX, baseline, text: "REVISION", sizePt: TB_CSS.revision.sizePt, bold: false, color: TB_CSS.ink });
  if (stamp) {
    const stampX = revX + widthIn("REVISION", TB_CSS.revision) + TB_CSS.revHeadGap;
    // A long mark (a draft print's "DRAFT — NOT FOR CONSTRUCTION") shrinks to stay inside the box.
    const room = x0 + w - TB_CSS.revHeadPad.x - stampX;
    const full = widthIn(stamp, TB_CSS.record);
    texts.push({
      x: stampX,
      baseline,
      text: stamp,
      sizePt: full > room ? TB_CSS.record.sizePt * (room / full) : TB_CSS.record.sizePt,
      bold: false,
      color: TB_CSS.recordColor,
    });
  }

  const top = PX + at.headH;
  const pad = TB_CSS.tablePad;
  const rowH = (H - PX - top) / 6;
  const widths = TB_CSS.tableCols.map((pct) => pct * w);
  const lefts = widths.map((_, i) => x0 + PX + widths.slice(0, i).reduce((sum, v) => sum + v, 0));
  for (let i = 0; i < 3; i += 1) {
    rules.push({ x: lefts[i]! + widths[i]! - PX, y: top, w: PX, h: H - PX - top });
  }
  for (let row = 1; row < 6; row += 1) {
    rules.push({ x: x0 + PX, y: top + row * rowH, w, h: PX });
  }
  const rows = values.revisions.slice(0, 5);
  const cell = (text: string, col: number, cellTop: number): void => {
    const box = { x: lefts[col]! + pad.x, w: widths[col]! - 2 * pad.x - (col < 3 ? PX : 0) };
    block(texts, text, TB_CSS.table, box, cellTop + pad.y, col === 2 ? "left" : "center");
  };
  HEADERS.forEach((label, col) => cell(label, col, top));
  rows.forEach((row, index) => {
    KEYS.forEach((key, col) => {
      // One line a row: long words shrink, then are cut, so they never print over the row below.
      const fit = revisionCellFit(row[key], col);
      const box = { x: lefts[col]! + pad.x, w: widths[col]! - 2 * pad.x - (col < 3 ? PX : 0) };
      block(texts, fit.text, fit.style, box, top + (index + 1) * rowH + PX + pad.y, col === 2 ? "left" : "center");
    });
  });
}

/** Another firm's name where Eastern DataComm's logo goes: `.tb-brand .firm`. */
const FIRM_STYLE = { sizePt: 17.2, line: 1.08, bold: true } as const;

/**
 * `.tb-brand`: the logo, the contact lines and the legal line stacked in a
 * column, `gap: 0.07in`, centered both ways in the rounded box.
 * A firm with no logo prints its name where the logo goes.
 */
export function layoutBrand(values: Values, texts: TbText[], box: TbRect): TbRect {
  const pad = TB_CSS.brandPad;
  const innerW = box.w - 2 * PX - 2 * pad.x;
  const cx = box.x + box.w / 2;
  const edc = isEdcCompany(values.companyName);
  const firm = edc ? values.companyName?.trim() || DEFAULT_COMPANY_NAME : (values.companyName ?? "").trim();
  const image = edc ? undefined : values.companyLogo;
  const contactParts = [...(edc || image ? [firm] : []), values.companyAddress, companyContactLine(values.companyPhone, values.companySite)];
  // A `<br>` line with nothing on it still takes a line.
  const contactLines = contactParts.flatMap((part) => {
    const lines = wrapLines(part, innerW, TB_CSS.contact);
    return lines.length > 0 ? lines : [""];
  });
  const legalLines = wrapLines(values.legalLine, TB_CSS.legalW, TB_CSS.legal);
  const contactH = contactLines.length * lineIn(TB_CSS.contact);
  const legalH = legalLines.length * lineIn(TB_CSS.legal);
  const total = TB_CSS.logoH + TB_CSS.brandGap + contactH + TB_CSS.brandGap + legalH;
  const content = box.h - 2 * PX - 2 * pad.top;
  const start = box.y + PX + pad.top + (content - total) / 2;
  const size = edc ? { w: TB_CSS.logoH * EDC_LOGO_ASPECT, h: TB_CSS.logoH } : image ? fitPicture(image, innerW, TB_CSS.logoH) : { w: 0, h: 0 };
  const logo = { x: cx - size.w / 2, y: start + (size.h > 0 ? (TB_CSS.logoH - size.h) / 2 : 0), ...size };
  if (!edc && !image) {
    const nameLines = wrapLines(firm, innerW, FIRM_STYLE).slice(0, 2);
    const nameH = nameLines.length * lineIn(FIRM_STYLE);
    let nameY = start + (TB_CSS.logoH - nameH) / 2;
    for (const line of nameLines) nameY += block(texts, line, FIRM_STYLE, { x: cx - innerW / 2, w: innerW }, nameY, "center");
  }

  let y = start + TB_CSS.logoH + TB_CSS.brandGap;
  for (const line of contactLines) {
    y += block(texts, line, TB_CSS.contact, { x: cx - innerW / 2, w: innerW }, y, "center");
    if (line === "") {
      y += lineIn(TB_CSS.contact);
    }
  }
  y = start + TB_CSS.logoH + TB_CSS.brandGap + contactH + TB_CSS.brandGap;
  block(texts, values.legalLine, TB_CSS.legal, { x: cx - TB_CSS.legalW / 2, w: TB_CSS.legalW }, y, "center");
  return logo;
}
