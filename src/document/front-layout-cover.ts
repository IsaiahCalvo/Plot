import type { CoverFacts } from "./front-data.ts";
import { fitPicture } from "./company-logo.ts";
import { lineIn, text, widthOf, wrap, type FrontItem } from "./front-layout-kit.ts";
import { EDC_LOGO_ASPECT } from "./print-logo.ts";
import { isEdcCompany } from "./sheet.ts";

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
/** The tallest a firm's own logo prints on the cover. */
const LOGO_H = 1.8;
/** SE-011 packs Submittal, Systems and date closer than its other lines. */
const TIGHT = 0.89;
/** SE-011's line pitch: 1.65 times the type size. */
const PITCH = 1.65;
const SHEET_W = 36;
/** The field name a double-click on the picture's place opens (page-go.ts). */
export const COVER_PICTURE_FIELD = "front-coverPicture";
/** The name's baseline to the next line's: SE-011's blank line under the project name. */
const NAME_GAP = 2.3;

/** `fitOne`: a line that drops to body type when it would not fit on one line (the revision's basis). */
/** `tight`: a line of the Submittal, Systems and date group, whose wrapped half sets tight whatever its own pitch. */
type Line = { readonly value: string; readonly sizePt: number; readonly pitchIn?: number; readonly fitOne?: true; readonly tight?: true };

/** "05/06/25" prints "05/06/2025", as every Schneider cover does. */
export function longDate(value: string): string {
  const short = /^(\d{1,2})\/(\d{1,2})\/(\d{2})$/.exec(value.trim());
  return short ? `${short[1]}/${short[2]}/20${short[3]}` : value.trim();
}

const sameWords = (a: string, b: string): boolean => a.trim().toLowerCase().replace(/\s+/g, " ") === b.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * The address as the cover prints it: street on one line, town with state on
 * the next, as every Schneider cover sets it ("32 West 48th Street" over
 * "New York, NY 10036", guide `cover.md`). An address that does not end in a
 * state stays on one line.
 */
export function addressLines(address: string): string[] {
  const parts = address.split(/,\s*/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 3 || !/^[A-Za-z]{2}(\s+\d{5}(-\d{4})?)?$/.test(parts.at(-1)!)) return address.trim() ? [address.trim()] : [];
  return [parts.slice(0, -2).join(", "), `${parts.at(-2)}, ${parts.at(-1)}`];
}

export function coverLines(facts: CoverFacts): Line[] {
  const address = addressLines(facts.address);
  // The site line says the project name again on most jobs (Varisco), or the street (River Edge): print it once (S21-10).
  const siteRepeats = sameWords(facts.site, facts.projectName) || sameWords(facts.site, facts.address) || sameWords(facts.site, address[0] ?? "");
  const lines: Line[] = [
    { value: facts.projectName, sizePt: BIG },
    { value: siteRepeats ? "" : facts.site, sizePt: BODY, pitchIn: NAME_GAP },
    // Several sites: each name sits over its own address, set tight as one group.
    ...address.map((value) => (facts.moreSites?.length ? { value, sizePt: BODY, pitchIn: TIGHT } : { value, sizePt: BODY })),
    // A campus: every building's address under the first, each its own line.
    ...(facts.moreAddresses ?? []).map((value) => ({ value, sizePt: BODY, pitchIn: TIGHT })),
    // A set of several sites: each other school's name over its own address, as the first prints (KAL-699 gap 7).
    ...(facts.moreSites ?? []).flatMap((one) => [{ value: one.site, sizePt: BODY }, ...addressLines(one.address).map((value) => ({ value, sizePt: BODY, pitchIn: TIGHT }))]),
    // Submittal, Systems and date set tight as one group; the group's first line keeps the body pitch under the address.
    ...[facts.submittal ? `Submittal Number: ${facts.submittal}` : "", facts.systems, longDate(facts.date)]
      .filter((value) => value.trim())
      .map((value, at): Line => (at === 0 ? { value, sizePt: BODY, tight: true } : { value, sizePt: BODY, pitchIn: TIGHT, tight: true })),
    { value: facts.jobNumber ? `Project Number: ${facts.jobNumber}` : "", sizePt: BIG, pitchIn: 1.5 },
    { value: facts.revision ? `Revision ${facts.revision}` : "", sizePt: BIG, pitchIn: 2.6 },
    // SE-011's short basis ("(Up to Bulletin 8)") prints in title type; a long one ran three title lines (Camden gap 13).
    { value: facts.basis ? (/[()]/.test(facts.basis) ? facts.basis : `(${facts.basis})`) : "", sizePt: BIG, pitchIn: 1.1, fitOne: true },
  ];
  return lines.filter((line) => line.value.trim());
}

/** The size of the cover's screen-only hints, and their line pitch in inches. */
const HINT = 26;
const HINT_PITCH = 0.44;

/**
 * What the cover still lacks, each a screen-only line that a double-click
 * opens: the paper never prints a hint, and a cover with everything shows none.
 */
function missingHints(facts: CoverFacts): { text: string; field?: string }[] {
  const out: { text: string; field?: string }[] = [];
  if (!facts.address.trim()) out.push({ text: "No site address yet. Double-click here to type it.", field: "tb:address" });
  if (!facts.systems.trim()) out.push({ text: "No Systems yet. Double-click here to type them.", field: "tb:systemsDescription" });
  if (!facts.date.trim() && !facts.revision.trim()) out.push({ text: "The date and revision print here after you issue the set." });
  return out;
}

/**
 * The company block: the firm's logo over its name, or its name alone (as the title block,
 * print-title-block-parts.ts layoutBrand; Eastern DataComm's logo says the name), then the address split at its commas, phone and website.
 */
function companyItems(facts: CoverFacts, x: number, y: number, w: number): FrontItem[] {
  const out: FrontItem[] = [];
  let line: number;
  if (isEdcCompany(facts.company.name)) {
    const logoH = w / EDC_LOGO_ASPECT;
    out.push({ kind: "logo", x, y, w, h: logoH });
    line = y + logoH + 0.55;
  } else {
    // A set with no firm yet (a Blank document) prints no one's name or mark.
    line = y + COMPANY / 72;
    const { logo } = facts.company;
    if (logo) {
      const size = fitPicture(logo, w, LOGO_H);
      out.push({ kind: "picture", mark: true, x: x + 0.1, y, ...size, image: logo });
      line += size.h + 0.25;
    }
    for (const piece of wrap((facts.company.name ?? "").trim(), w, COMPANY, true)) {
      out.push(text(x + 0.1, line, piece, COMPANY, true));
      line += lineIn(COMPANY, 1.25);
    }
  }
  const parts = facts.company.address.split(/,\s*/).filter(Boolean);
  // "1 Main St, Suite 2, Town, NJ 07000": street lines, then town with state.
  const address = parts.length > 2 ? [...parts.slice(0, -2), `${parts.at(-2)}, ${parts.at(-1)}`] : parts;
  const words = [...address, facts.company.phone, facts.company.site].filter((item) => item.trim());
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
      const next = index === 1 && at === 0 ? NAME_GAP : at === 0 && line.pitchIn ? line.pitchIn : line.pitchIn === TIGHT || (line.tight && at > 0) ? TIGHT : pitch;
      if (index > 0 || at > 0) y += next;
      out.push(text(cx, y, piece, size, true, "middle"));
    });
  });
  // Screen only: what is missing, under the stack, then the picture's place.
  let under = y;
  for (const hint of missingHints(facts)) {
    under += under === y ? 0.55 : HINT_PITCH;
    out.push({ kind: "hint", x: cx, y: under, text: hint.text, sizePt: HINT, anchor: "middle", ...(hint.field ? { field: hint.field } : {}) });
  }
  // Under the title stack, as Calvary's original set its aerial key: centered on the stack, clear of the
  // company block on the right and of the bottom of the frame, where the cover's Notes go.
  // The hints sit in the gap above it, so the picture never moves when a hint goes.
  const top = y + 1.2;
  const box = { w: 2 * Math.max(0, Math.min(cx - 0.6, companyX - 0.5 - cx)), h: h - 3 - top };
  if (facts.picture) {
    const image = facts.picture;
    const scale = Math.min(box.w / image.widthPx, box.h / image.heightPx);
    if (scale > 0) {
      const pw = image.widthPx * scale;
      const ph = image.heightPx * scale;
      out.push({ kind: "picture", x: cx - pw / 2, y: top, w: pw, h: ph, image });
    }
  } else if (box.h >= 3 && box.w >= 4) {
    // The picture's place, at an aerial's usual 4:3, so he sees where it goes before he adds one.
    // The place itself is screen only too: it starts under the last hint.
    const slotTop = Math.max(top, under + 0.3);
    const ph = Math.min(box.h - (slotTop - top), 7.5);
    const pw = Math.min(box.w, (ph * 4) / 3);
    out.push({ kind: "slot", x: cx - pw / 2, y: slotTop, w: pw, h: ph, field: COVER_PICTURE_FIELD, tip: "Add a site picture" });
    out.push({ kind: "hint", x: cx, y: slotTop + ph / 2 - 0.05, text: "Site picture or aerial", sizePt: HINT, anchor: "middle", field: COVER_PICTURE_FIELD });
    out.push({ kind: "hint", x: cx, y: slotTop + ph / 2 + HINT_PITCH - 0.05, text: "Double-click to add one. It prints here.", sizePt: HINT * 0.8, anchor: "middle", field: COVER_PICTURE_FIELD });
  }
  out.push(...companyItems(facts, companyX, 0.9, companyW));
  return out;
}
