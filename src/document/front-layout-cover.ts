import type { CoverFacts } from "./front-data.ts";
import { lineIn, text, widthOf, wrap, type FrontItem } from "./front-layout-kit.ts";
import { EDC_LOGO_ASPECT } from "./print-logo.ts";

/**
 * The cover, after SE-011's Title Page (SEC-A01) scaled from ANSI B to Arch D:
 * a centered title stack left of middle filling the top of the frame, and the
 * company block top right. Each line prints only when the job has its value,
 * so a job with no submittal or job number never shows an empty label. The
 * bottom of the frame is left for the cover's own Notes (decision 9).
 */

const BIG = 72;
const MID = 48;
const SMALL = 42;

type Line = { readonly value: string; readonly sizePt: number; readonly gapBefore?: number };

export function coverLines(facts: CoverFacts): Line[] {
  const lines: Line[] = [
    { value: facts.projectName, sizePt: BIG },
    { value: facts.site, sizePt: MID, gapBefore: 0.35 },
    { value: facts.address, sizePt: MID },
    { value: facts.submittal ? `Submittal Number: ${facts.submittal}` : "", sizePt: SMALL, gapBefore: 0.2 },
    { value: facts.systems, sizePt: SMALL },
    { value: facts.date, sizePt: SMALL },
    { value: facts.jobNumber ? `Job Number: ${facts.jobNumber}` : "", sizePt: BIG, gapBefore: 0.25 },
    { value: facts.revision ? `Revision ${facts.revision}` : "", sizePt: BIG, gapBefore: 0.6 },
    { value: facts.basis ? `(${facts.basis})` : "", sizePt: BIG },
  ];
  return lines.filter((line) => line.value.trim());
}

/** The company block: logo, then the address split at its commas, phone and website. */
function companyItems(facts: CoverFacts, x: number, y: number, w: number): FrontItem[] {
  const out: FrontItem[] = [];
  const logoH = w / EDC_LOGO_ASPECT;
  out.push({ kind: "logo", x, y, w, h: logoH });
  const parts = facts.company.address.split(/,\s*/).filter(Boolean);
  // "1 Main St, Suite 2, Town, NJ 07000": street lines, then town with state.
  const address = parts.length > 2 ? [...parts.slice(0, -2), `${parts.at(-2)}, ${parts.at(-1)}`] : parts;
  const words = [...address, facts.company.phone, facts.company.site].filter((item) => item.trim());
  let line = y + logoH + 0.55;
  for (const word of words) {
    out.push(text(x + 0.1, line, word, 24));
    line += lineIn(24, 1.25);
  }
  return out;
}

export function coverItems(facts: CoverFacts, w: number, h: number): FrontItem[] {
  const out: FrontItem[] = [];
  const companyW = Math.min(8.2, w * 0.25);
  const companyX = w - companyW - 0.9;
  const stackW = companyX - 1.2;
  const cx = 0.6 + stackW / 2;
  let y = 1.1;
  const lines = coverLines(facts);
  for (const line of lines) {
    y += line.gapBefore ?? 0;
    // A long line wraps; a word too wide for the stack shrinks the line.
    const size = widthOf(line.value, line.sizePt, true) > stackW * 2 ? Math.max(20, line.sizePt * 0.7) : line.sizePt;
    for (const piece of wrap(line.value, stackW, size, true)) {
      y += lineIn(size, 1.15);
      out.push(text(cx, y, piece, size, true, "middle"));
    }
  }
  if (lines.length <= 1) {
    out.push({ kind: "hint", x: cx - stackW / 2 + 1, y: y + 1.2, text: "Type the site, address and Systems in the title block. The cover fills in from there.", sizePt: 20 });
  }
  out.push(...companyItems(facts, companyX, 0.9, companyW));
  void h;
  return out;
}
