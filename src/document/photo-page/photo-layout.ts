import { FRONT_PAD_IN, text, wrap, type FrontItem, type PhotoTurn } from "../front-layout-kit.ts";
import type { TypicalImage } from "../typicals.ts";

/**
 * A photo page as plain items in Viewport inches, the front Sheets' kind
 * (front-layout-kit.ts), so the desk and the Issue draw it with the code that
 * draws the cover's picture. Eight photos to a page, four across: each in a
 * box, fitted whole, with its Device's tag, what it is, where it is and his
 * note under it. A job with fewer than eight photos cuts the page into fewer,
 * larger boxes, so two photos do not sit small in a corner of a bare Sheet
 * (polish plan item 10).
 */

export const PHOTO_COLUMNS = 4;
export const PHOTO_ROWS = 2;
export const PHOTOS_PER_PAGE = PHOTO_COLUMNS * PHOTO_ROWS;

/** Sizes on Arch D; the set prints at half on 11x17, so 9 pt and 7 pt on paper. */
const TAG_PT = 18;
const BODY_PT = 14;
const GAP = 0.3;
const CAPTION_LINES = 4;
const LINE = (BODY_PT / 72) * 1.35;
const CAPTION_H = (TAG_PT / 72) * 1.5 + LINE * (CAPTION_LINES - 1) + 0.1;

export type PhotoCard = {
  readonly deviceId: string;
  readonly tag: string;
  /** "Verkada CD63" or the Typical's words. */
  readonly what: string;
  /** "B01 · Floor 1 · Main entry". */
  readonly where: string;
  readonly note: string;
  readonly image: TypicalImage;
  readonly turn?: PhotoTurn;
};

/** Where one card's photo box sits, for the desk's hit areas (photo-sheet-view.ts). */
export type PhotoCell = { readonly deviceId: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** The page's grid for a job of `total` photos: every page of one job is cut the same way. */
export function photoGrid(total: number): { columns: number; rows: number } {
  if (total <= 1) return { columns: 1, rows: 1 };
  if (total <= 3) return { columns: total, rows: 1 };
  if (total === 4) return { columns: 2, rows: 2 };
  if (total <= 6) return { columns: 3, rows: 2 };
  return { columns: PHOTO_COLUMNS, rows: PHOTO_ROWS };
}

export function photoCells(cards: readonly PhotoCard[], w: number, h: number, total = cards.length): PhotoCell[] {
  const pad = FRONT_PAD_IN;
  const { columns, rows } = photoGrid(total);
  const cellW = (w - pad * 2 - GAP * (columns - 1)) / columns;
  const cellH = (h - pad * 2 - GAP * (rows - 1)) / rows;
  return cards.slice(0, PHOTOS_PER_PAGE).map((card, index) => ({
    deviceId: card.deviceId,
    x: pad + (index % columns) * (cellW + GAP),
    y: pad + Math.floor(index / columns) * (cellH + GAP),
    w: cellW,
    h: cellH,
  }));
}

export function photoPageItems(cards: readonly PhotoCard[], w: number, h: number, total = cards.length): FrontItem[] {
  const out: FrontItem[] = [];
  const cells = photoCells(cards, w, h, total);
  cells.forEach((cell, index) => {
    const card = cards[index]!;
    const boxH = cell.h - CAPTION_H;
    out.push({ kind: "box", x: cell.x, y: cell.y, w: cell.w, h: boxH });
    // The whole photo, never cropped: a cropped photo can hide the very thing it was taken to show.
    const inset = 0.06;
    const side = card.turn === 90 || card.turn === 270;
    const wide = side ? card.image.heightPx : card.image.widthPx;
    const tall = side ? card.image.widthPx : card.image.heightPx;
    const scale = Math.min((cell.w - inset * 2) / wide, (boxH - inset * 2) / tall);
    const pw = wide * scale;
    const ph = tall * scale;
    out.push({ kind: "picture", x: cell.x + (cell.w - pw) / 2, y: cell.y + (boxH - ph) / 2, w: pw, h: ph, image: card.image, ...(card.turn ? { turn: card.turn } : {}) });
    let y = cell.y + boxH + (TAG_PT / 72) * 1.25;
    out.push(text(cell.x, y, card.tag, TAG_PT, true));
    const lines = [...wrap(card.what, cell.w, BODY_PT).slice(0, 1), ...wrap(card.where, cell.w, BODY_PT).slice(0, 1), ...wrap(card.note, cell.w, BODY_PT)].filter(Boolean).slice(0, CAPTION_LINES - 1);
    for (const line of lines) {
      y += LINE;
      out.push(text(cell.x, y, line, BODY_PT));
    }
  });
  return out;
}
