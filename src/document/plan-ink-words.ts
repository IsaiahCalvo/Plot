/**
 * The words on a scanned plan, found as ink: a picture plan (PNG or JPEG) has no text layer, so nothing told a tag
 * bubble or a Zone tag where "12 Criscitello, Grade 3" was, and bubbles landed on room names (Hazlet B02, tidy round
 * Nov 12). This reads the picture's dark marks, keeps the ones the size of a letter, and joins letters that sit in a
 * row into one box per word or line. Walls, door swings and long lines are too big or too thin to pass for letters.
 *
 * It finds where words are, not what they say: each box has no text. A photo (an aerial) is mostly dark marks of
 * every size, so it gives no boxes at all.
 */

export type InkPicture = {
  readonly width: number;
  readonly height: number;
  readonly rgb: ArrayLike<number>;
};

/** A box in fractions of the picture: 0,0 its top left, 1,1 its bottom right. */
export type InkBox = {
  readonly u0: number;
  readonly v0: number;
  readonly u1: number;
  readonly v1: number;
};

/** Cells per Sheet inch the picture is read at: a 0.08 in letter is still five cells tall. */
const CELLS_PER_IN = 64;
/** A pixel this dark or darker is ink (0 black, 255 white). */
const INK_LUMA = 150;
/** A pixel this dark is a stroke's black core, not its soft gray edge. */
const CORE_LUMA = 80;
/** More ink than this over the whole picture: a photo, not a line drawing. */
const PHOTO_INK_SHARE = 0.22;
/** A letter's size on the Sheet, inches. */
const LETTER_MIN_H_IN = 0.045;
const LETTER_MAX_H_IN = 0.5;
const LETTER_MAX_W_IN = 0.6;
/**
 * A whole word run into one blot: a small soft picture set large (Manchester Phase 3, 122 pixels an inch) joins a
 * word's letters, and the framed room number under it is one mark too. Such a mark is letter high, wider than
 * it is tall, and part ink, part paper. A wall that long is all ink; a slanted line is nearly none.
 */
const BLOT_MAX_H_IN = 0.36;
const BLOT_MAX_W_IN = 3;
const BLOT_MIN_ASPECT = 1.8;
const BLOT_MIN_FILL = 0.2;
const BLOT_MAX_FILL = 0.82;
/** A straight run of ink this long is a rule (an underline, a frame, a wall), not part of a letter. */
const RULE_MIN_IN = 0.22;
/** A word found only with the rules wiped is one row of letters no taller than this. */
const WEAK_MAX_H_IN = 0.3;
/** A lone mark this tall is a room number's digit; shorter lone marks are specks and door hardware. */
const LONE_MIN_H_IN = 0.12;
/** A row of letters longer than this is a dashed line or a hatch, not words. */
const WORD_MAX_W_IN = 7;
/** A lone digit is part paper and not a thin stroke. */
const LONE_MAX_FILL = 0.85;
const LONE_MIN_ASPECT = 0.4;

type Mark = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** The share of its box that is ink. */
  fill: number;
  blot?: boolean;
  weak?: boolean;
};

export function inkWordBoxes(picture: InkPicture, widthIn: number, heightIn: number): InkBox[] {
  const { width, height, rgb } = picture;
  if (!(width > 0 && height > 0 && widthIn > 0 && heightIn > 0) || rgb.length < width * height * 3) return [];
  const step = Math.max(1, Math.floor(width / widthIn / CELLS_PER_IN));
  const gw = Math.ceil(width / step);
  const gh = Math.ceil(height / step);
  const cellIn = widthIn / gw;
  // A cell is as dark as its darkest pixel: a thin stroke survives the shrink.
  const luma = new Uint8Array(gw * gh);
  let inked = 0;
  for (let gy = 0; gy < gh; gy += 1) {
    for (let gx = 0; gx < gw; gx += 1) {
      let darkest = 255;
      for (let y = gy * step; y < Math.min(height, (gy + 1) * step); y += 1) {
        for (let x = gx * step; x < Math.min(width, (gx + 1) * step); x += 1) {
          const i = (y * width + x) * 3;
          const l = rgb[i]! * 0.299 + rgb[i + 1]! * 0.587 + rgb[i + 2]! * 0.114;
          if (l < darkest) darkest = l;
        }
      }
      luma[gy * gw + gx] = darkest;
      if (darkest < INK_LUMA) inked += 1;
    }
  }
  if (inked === 0 || inked > gw * gh * PHOTO_INK_SHARE) return [];

  // Every joined patch of ink at one darkness, as its box, when it is the size of a letter or a blot.
  const ink = new Uint8Array(gw * gh);
  const stack: number[] = [];
  const marksAt = (limit: number, noRules = false): Mark[] => {
    const found: Mark[] = [];
    for (let i = 0; i < ink.length; i += 1) ink[i] = luma[i]! < limit ? 1 : 0;
    if (noRules) {
      // Wipe every straight run of ink longer than a letter is wide: across, then down.
      const long = Math.max(4, Math.round(RULE_MIN_IN / cellIn));
      const wipe = new Uint8Array(gw * gh);
      for (let y = 0; y < gh; y += 1) {
        for (let x = 0, from = 0; x <= gw; x += 1) {
          if (x < gw && ink[y * gw + x]) continue;
          if (x - from >= long) wipe.fill(1, y * gw + from, y * gw + x);
          from = x + 1;
        }
      }
      for (let x = 0; x < gw; x += 1) {
        for (let y = 0, from = 0; y <= gh; y += 1) {
          if (y < gh && ink[y * gw + x]) continue;
          if (y - from >= long) for (let k = from; k < y; k += 1) wipe[k * gw + x] = 1;
          from = y + 1;
        }
      }
      for (let i = 0; i < ink.length; i += 1) if (wipe[i]) ink[i] = 0;
    }
    for (let start = 0; start < ink.length; start += 1) {
      if (ink[start] !== 1) continue;
      let x0 = gw;
      let y0 = gh;
      let x1 = 0;
      let y1 = 0;
      let count = 0;
      stack.push(start);
      ink[start] = 2;
      while (stack.length > 0) {
        const at = stack.pop()!;
        const x = at % gw;
        const y = (at - x) / gw;
        count += 1;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy += 1) {
          const ny = y + dy;
          if (ny < 0 || ny >= gh) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = x + dx;
            if (nx < 0 || nx >= gw) continue;
            const next = ny * gw + nx;
            if (ink[next] === 1) {
              ink[next] = 2;
              stack.push(next);
            }
          }
        }
      }
      const w = (x1 - x0 + 1) * cellIn;
      const h = (y1 - y0 + 1) * cellIn;
      const fill = count / ((x1 - x0 + 1) * (y1 - y0 + 1));
      const blot = h >= LETTER_MIN_H_IN && h <= BLOT_MAX_H_IN && w <= BLOT_MAX_W_IN && w >= h * BLOT_MIN_ASPECT && fill >= BLOT_MIN_FILL && fill <= BLOT_MAX_FILL;
      if (!blot && (h < LETTER_MIN_H_IN || h > LETTER_MAX_H_IN || w > LETTER_MAX_W_IN)) continue;
      // A sliver (a short piece of a line) has almost no body for its box.
      if (fill < 0.12) continue;
      found.push({
        x0: x0 * cellIn,
        y0: y0 * cellIn,
        x1: (x1 + 1) * cellIn,
        y1: (y1 + 1) * cellIn,
        fill,
        ...(blot && w > LETTER_MAX_W_IN ? { blot } : {}),
      });
    }
    return found;
  };
  const letters = marksAt(INK_LUMA);
  // A soft picture's gray edges tie a room name to the wall or the leader beside it. Its black core stands free:
  // a second look at black only adds the words the first one lost in the walls.
  const add = (marks: readonly Mark[]): void => {
    const have = letters.slice();
    for (const mark of marks) {
      if (!have.some((other) => other.x0 < mark.x1 && mark.x0 < other.x1 && other.y0 < mark.y1 && mark.y0 < other.y1)) letters.push(mark);
    }
  };
  add(marksAt(CORE_LUMA));
  // A drafted plan underlines a room name, frames its number and runs a leader from the frame to the wall, so the
  // whole label is one mark with the building (Alpine B01). With the straight rules wiped, its letters stand free.
  // What is left of a wiped wall or door swing can pass for one letter, so these count only three or more in a row.
  add(
    marksAt(INK_LUMA, true)
      .filter((mark) => !mark.blot)
      .map((mark) => ({ ...mark, weak: true })),
  );

  // Letters in a row join into a word, words into a line: near in height, on one line, a letter's height apart at most.
  const rows = (letters: Mark[]): { box: Mark; count: number; weak: boolean }[] => {
    letters.sort((a, b) => a.x0 - b.x0);
    const parent = letters.map((_, index) => index);
    const find = (i: number): number => {
      let root = i;
      while (parent[root] !== root) root = parent[root]!;
      while (parent[i] !== root) {
        const next = parent[i]!;
        parent[i] = root;
        i = next;
      }
      return root;
    };
    for (let i = 0; i < letters.length; i += 1) {
      const a = letters[i]!;
      const ha = a.y1 - a.y0;
      for (let j = i + 1; j < letters.length; j += 1) {
        const b = letters[j]!;
        const hb = b.y1 - b.y0;
        const reach = Math.max(ha, hb) * 0.9;
        if (b.x0 - a.x1 > LETTER_MAX_H_IN) break;
        // A blot is a word already: a row of wall marks beside it must not take it into a line too long to be words.
        if (a.blot || b.blot) continue;
        if (b.x0 - a.x1 > reach) continue;
        if (Math.max(ha, hb) > Math.min(ha, hb) * 2.6) continue;
        const overlap = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
        if (overlap < Math.min(ha, hb) * 0.4) continue;
        parent[find(j)] = find(i);
      }
    }
    const groups = new Map<number, { box: Mark; count: number; weak: boolean }>();
    // A blot counts as two letters, so it stands alone.
    letters.forEach((letter, index) => {
      const root = find(index);
      const group = groups.get(root);
      if (!group) {
        groups.set(root, {
          box: { ...letter },
          count: letter.blot ? 2 : 1,
          weak: letter.weak === true,
        });
        return;
      }
      group.count += letter.blot ? 2 : 1;
      group.weak ||= letter.weak === true;
      group.box.x0 = Math.min(group.box.x0, letter.x0);
      group.box.y0 = Math.min(group.box.y0, letter.y0);
      group.box.x1 = Math.max(group.box.x1, letter.x1);
      group.box.y1 = Math.max(group.box.y1, letter.y1);
    });
    return [...groups.values()];
  };
  const out: InkBox[] = [];
  const push = (box: Mark): void => {
    out.push({
      u0: box.x0 / widthIn,
      v0: box.y0 / (gh * cellIn),
      u1: box.x1 / widthIn,
      v1: box.y1 / (gh * cellIn),
    });
  };
  for (const { box, count } of rows(letters.filter((mark) => !mark.weak))) {
    const h = box.y1 - box.y0;
    if (box.x1 - box.x0 > WORD_MAX_W_IN) continue;
    if (count < 2) {
      // A lone mark is a room number's digit only if it looks like one: a dash of a dashed line is a thin
      // stroke, and a column is a solid square (Alpine B01, where bubbles stepped off both).
      const w = box.x1 - box.x0;
      if (h < LONE_MIN_H_IN || box.fill > LONE_MAX_FILL || Math.min(w, h) < Math.max(w, h) * LONE_MIN_ASPECT) continue;
    }
    push(box);
  }
  // A word that needed the wiped look for some of its letters: one row, three letters or more.
  for (const { box, count, weak } of rows(letters.filter((mark) => !mark.blot))) {
    const h = box.y1 - box.y0;
    if (weak && count >= 3 && h <= WEAK_MAX_H_IN && box.x1 - box.x0 >= h * 2 && box.x1 - box.x0 <= WORD_MAX_W_IN) push(box);
  }
  return out;
}
