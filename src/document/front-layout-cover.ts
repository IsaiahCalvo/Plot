import type { CoverFacts } from "./front-data.ts";
import { lineIn, text, widthOf, wrap, type FrontItem } from "./front-layout-kit.ts";
import { EDC_LOGO_ASPECT } from "./print-logo.ts";

/**
 * The cover, after SE-011's Title Page (SEC-A01) scaled from ANSI B to Arch D
 * (x 2.18): a centered title stack at 42 percent of the sheet's width running
 * down about half its height, and the company block top right. Each line
 * prints only when the job has its value, so a job with no submittal or job
 * number never shows an empty label. The bottom of the frame is left for the
 * cover's own Notes (decision 9). Pitches are baseline to baseline, in inches.
 */

const BIG = 78;
const BODY = 52;
/** The company block's type: SE-011's, scaled. */
const COMPANY = 26;
/** SE-011 packs Submittal, Systems and date closer than its other lines. */
const TIGHT = 0.89;
/** SE-011's line pitch: 1.65 times the type size. */
const PITCH = 1.65;
const SHEET_W = 36;
/** The name's baseline to the next line's: SE-011's blank line under the project name. */
const NAME_GAP = 2.3;

/** `fitOne`: a line that drops to body type when it would not fit on one line (the revision's basis). */
type Line = { readonly value: string; readonly sizePt: number; readonly pitchIn?: number; readonly fitOne?: true };

/** "05/06/25" prints "05/06/2025", as every Schneider cover does. */
export function longDate(value: string): string {
  const short = /^(\d{1,2})\/(\d{1,2})\/(\d{2})$/.exec(value.trim());
  return short ? `${short[1]}/${short[2]}/20${short[3]}` : value.trim();
}

const sameWords = (a: string, b: string): boolean => a.trim().toLowerCase().replace(/\s+/g, " ") === b.trim().toLowerCase().replace(/\s+/g, " ");

export function coverLines(facts: CoverFacts): Line[] {
  const lines: Line[] = [
    { value: facts.projectName, sizePt: BIG },
    // The site line says the project name again on most jobs (Varisco): print it once (S21-10).
    { value: sameWords(facts.site, facts.projectName) ? "" : facts.site, sizePt: BODY, pitchIn: NAME_GAP },
    { value: facts.address, sizePt: BODY },
    // A campus: every building's address under the first, each its own line.
    ...(facts.moreAddresses ?? []).map((value) => ({ value, sizePt: BODY, pitchIn: TIGHT })),
    { value: facts.submittal ? `Submittal Number: ${facts.submittal}` : "", sizePt: BODY },
    { value: facts.systems, sizePt: BODY, pitchIn: TIGHT },
    { value: longDate(facts.date), sizePt: BODY, pitchIn: TIGHT },
    { value: facts.jobNumber ? `Project Number: ${facts.jobNumber}` : "", sizePt: BIG, pitchIn: 1.5 },
    { value: facts.revision ? `Revision ${facts.revision}` : "", sizePt: BIG, pitchIn: 2.6 },
    // SE-011's short basis ("(Up to Bulletin 8)") prints in title type; a long one ran three title lines (Camden gap 13).
    { value: facts.basis ? `(${facts.basis})` : "", sizePt: BIG, pitchIn: 1.1, fitOne: true },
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
    out.push(text(x + 0.1, line, word, COMPANY));
    line += lineIn(COMPANY, 1.25);
  }
  return out;
}

/** The cover in a Viewport `w` by `h` whose left edge sits `left` inches in from the paper's. */
export function coverItems(facts: CoverFacts, w: number, h: number, left = 0.28): FrontItem[] {
  const out: FrontItem[] = [];
  const companyW = Math.min(8.2, w * 0.25);
  const companyX = w - companyW - 0.9;
  const cx = SHEET_W * 0.42 - left;
  const stackW = 2 * Math.max(4, Math.min(cx - 0.6, companyX - cx - 0.4));
  // The title's caps top out where SE-011's do, 6.8 percent down the sheet.
  let y = 2.13;
  const lines = coverLines(facts);
  lines.forEach((line, index) => {
    // A long line wraps; a word too wide for the stack shrinks the line.
    const size = line.fitOne && widthOf(line.value, line.sizePt, true) > stackW ? BODY : widthOf(line.value, line.sizePt, true) > stackW * 2 ? Math.max(24, line.sizePt * 0.7) : line.sizePt;
    const pitch = (size / 72) * PITCH * (size === BIG ? 0.8 : 1);
    wrap(line.value, stackW, size, true).forEach((piece, at) => {
      // The first line under the name keeps the blank line SE-011 leaves there, whatever line it is;
      // a tight line's second half stays as tight as its first (bughunt 25).
      const next = index === 1 && at === 0 ? NAME_GAP : at === 0 && line.pitchIn ? line.pitchIn : line.pitchIn === TIGHT ? TIGHT : pitch;
      if (index > 0 || at > 0) y += next;
      out.push(text(cx, y, piece, size, true, "middle"));
    });
  });
  if (facts.picture) {
    // Under the title stack, as Calvary's original set its aerial key: centered on the stack, clear of the
    // bottom of the frame where the cover's Notes go.
    const top = y + 1.2;
    // Centered on the stack and clear of the company block on the right.
    const box = { w: 2 * Math.max(0, Math.min(cx - 0.6, companyX - 0.5 - cx)), h: h - 3 - top };
    const image = facts.picture;
    const scale = Math.min(box.w / image.widthPx, box.h / image.heightPx);
    if (scale > 0) {
      const pw = image.widthPx * scale;
      const ph = image.heightPx * scale;
      out.push({ kind: "picture", x: cx - pw / 2, y: top, w: pw, h: ph, image });
    }
  }
  if (lines.length <= 1) {
    out.push({ kind: "hint", x: cx - stackW / 2, y: y + 1.6, text: "Type the site, address and Systems in any title block. The cover fills in from there.", sizePt: 20 });
  }
  out.push(...companyItems(facts, companyX, 0.9, companyW));
  void h;
  return out;
}
