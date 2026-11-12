/**
 * The words on a scanned plan, found as ink: a picture plan (PNG or JPEG) has no text layer, so nothing told a tag
 * bubble or a Zone tag where "12 Criscitello, Grade 3" was, and bubbles landed on room names (Hazlet B02, tidy round
 * Nov 12). This reads the picture's dark marks, keeps the ones the size of a letter, and joins letters that sit in a
 * row into one box per word or line. Walls, door swings and long lines are too big or too thin to pass for letters.
 *
 * It finds where words are, not what they say: each box has no text. A photo (an aerial) is mostly dark marks of
 * every size, so it gives no boxes at all.
 */

export type InkPicture = { readonly width: number; readonly height: number; readonly rgb: ArrayLike<number> };

/** A box in fractions of the picture: 0,0 its top left, 1,1 its bottom right. */
export type InkBox = { readonly u0: number; readonly v0: number; readonly u1: number; readonly v1: number };

/** Cells per Sheet inch the picture is read at: a 0.08 in letter is still five cells tall. */
const CELLS_PER_IN = 64;
/** A pixel this dark or darker is ink (0 black, 255 white). */
const INK_LUMA = 150;
/** More ink than this over the whole picture: a photo, not a line drawing. */
const PHOTO_INK_SHARE = 0.22;
/** A letter's size on the Sheet, inches. */
const LETTER_MIN_H_IN = 0.045;
const LETTER_MAX_H_IN = 0.5;
const LETTER_MAX_W_IN = 0.6;
/** A lone mark this tall is a room number's digit; shorter lone marks are specks and door hardware. */
const LONE_MIN_H_IN = 0.12;
/** A row of letters longer than this is a dashed line or a hatch, not words. */
const WORD_MAX_W_IN = 7;

type Mark = { x0: number; y0: number; x1: number; y1: number };

export function inkWordBoxes(picture: InkPicture, widthIn: number, heightIn: number): InkBox[] {
  const { width, height, rgb } = picture;
  if (!(width > 0 && height > 0 && widthIn > 0 && heightIn > 0) || rgb.length < width * height * 3) return [];
  const step = Math.max(1, Math.floor(width / widthIn / CELLS_PER_IN));
  const gw = Math.ceil(width / step);
  const gh = Math.ceil(height / step);
  const cellIn = widthIn / gw;
  // A cell is ink when its darkest pixel is: a thin stroke survives the shrink.
  const ink = new Uint8Array(gw * gh);
  let inked = 0;
  for (let gy = 0; gy < gh; gy += 1) {
    for (let gx = 0; gx < gw; gx += 1) {
      let dark = false;
      for (let y = gy * step; y < Math.min(height, (gy + 1) * step) && !dark; y += 1) {
        for (let x = gx * step; x < Math.min(width, (gx + 1) * step); x += 1) {
          const i = (y * width + x) * 3;
          if (rgb[i]! * 0.299 + rgb[i + 1]! * 0.587 + rgb[i + 2]! * 0.114 < INK_LUMA) {
            dark = true;
            break;
          }
        }
      }
      if (dark) {
        ink[gy * gw + gx] = 1;
        inked += 1;
      }
    }
  }
  if (inked === 0 || inked > gw * gh * PHOTO_INK_SHARE) return [];

  // Every joined patch of ink, as its box. Cells are marked 2 once counted.
  const letters: Mark[] = [];
  const stack: number[] = [];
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
    if (h < LETTER_MIN_H_IN || h > LETTER_MAX_H_IN || w > LETTER_MAX_W_IN) continue;
    // A sliver (a short piece of a line) has almost no body for its box.
    if (count < (x1 - x0 + 1) * (y1 - y0 + 1) * 0.12) continue;
    letters.push({ x0: x0 * cellIn, y0: y0 * cellIn, x1: (x1 + 1) * cellIn, y1: (y1 + 1) * cellIn });
  }

  // Letters in a row join into a word, words into a line: near in height, on one line, a letter's height apart at most.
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
      if (b.x0 - a.x1 > reach) continue;
      if (Math.max(ha, hb) > Math.min(ha, hb) * 2.6) continue;
      const overlap = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (overlap < Math.min(ha, hb) * 0.4) continue;
      parent[find(j)] = find(i);
    }
  }
  const groups = new Map<number, { box: Mark; count: number }>();
  letters.forEach((letter, index) => {
    const root = find(index);
    const group = groups.get(root);
    if (!group) {
      groups.set(root, { box: { ...letter }, count: 1 });
      return;
    }
    group.count += 1;
    group.box.x0 = Math.min(group.box.x0, letter.x0);
    group.box.y0 = Math.min(group.box.y0, letter.y0);
    group.box.x1 = Math.max(group.box.x1, letter.x1);
    group.box.y1 = Math.max(group.box.y1, letter.y1);
  });
  const out: InkBox[] = [];
  for (const { box, count } of groups.values()) {
    const h = box.y1 - box.y0;
    if (box.x1 - box.x0 > WORD_MAX_W_IN) continue;
    if (count < 2 && h < LONE_MIN_H_IN) continue;
    out.push({ u0: box.x0 / widthIn, v0: box.y0 / (gh * cellIn), u1: box.x1 / widthIn, v1: box.y1 / (gh * cellIn) });
  }
  return out;
}
