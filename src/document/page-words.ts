import { contentOps } from "./pdf-content-ops.ts";
import type { PlanTextBox } from "./plan-text.ts";
import { pagePrintsOps, type PrintDocument } from "./print.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";
import { artReady } from "./typical-gen/art.ts";
import { allSheets } from "./sheet.ts";
import { ARCH_D_HEIGHT_IN, PT_PER_IN } from "./pdf-write.ts";

/**
 * The words Plot itself prints on every page, each with its box in paper inches: the title block, the Legend, the
 * schedules, the riser, the plan's own legend. Search finds them as Survey finds any word printed on a page. The
 * architect's words are plan-text.ts's, and Annotations, keynotes and Devices are found as what they are.
 */

type Matrix = readonly [number, number, number, number, number, number];
const LEVEL: Matrix = [1, 0, 0, 1, 0, 0];

/** `inner` first, then `outer`, as a PDF joins matrices. */
function join(inner: Matrix, outer: Matrix): Matrix {
  const [a, b, c, d, e, f] = inner;
  const [A, B, C, D, E, F] = outer;
  return [a * A + b * C, a * B + b * D, c * A + d * C, c * B + d * D, e * A + f * C + E, e * B + f * D + F];
}

const WIN_ANSI = new TextDecoder("windows-1252");

/** The strings an operator shows, unescaped (`\225` is a bullet in the page fonts). */
function shown(source: string): string {
  let out = "";
  for (const match of source.matchAll(/\(((?:\\[\s\S]|[^\\)])*)\)/g)) {
    out += match[1]!.replace(/\\([0-7]{1,3}|[\s\S])/g, (_, code: string) => (/^[0-7]/.test(code) ? WIN_ANSI.decode(Uint8Array.of(parseInt(code, 8) & 255)) : code));
  }
  return out;
}

const isBold = (font: string): boolean => font === "F2" || /bold/i.test(font);

/** Each run of words the operators show, with its box in paper inches. */
export function wordsInOps(operators: string): PlanTextBox[] {
  const out: PlanTextBox[] = [];
  const kept: Matrix[] = [];
  let page = LEVEL;
  let line = LEVEL;
  let font = "F1";
  let size = 10;
  let stretch = 1;
  let words = "";
  let from = LEVEL;
  for (const op of contentOps(operators)) {
    const nums = op.args.flatMap((arg) => (arg.kind === "num" ? [arg.value] : []));
    if (op.op === "q") kept.push(page);
    else if (op.op === "Q") page = kept.pop() ?? page;
    else if (op.op === "cm" && nums.length === 6) page = join(nums as unknown as Matrix, page);
    else if (op.op === "BT") { line = LEVEL; words = ""; }
    else if (op.op === "Tf") {
      const name = op.args.find((arg) => arg.kind === "name");
      if (name?.kind === "name") font = name.value;
      size = nums[0] ?? size;
    } else if (op.op === "Tz") stretch = (nums[0] ?? 100) / 100;
    else if (op.op === "Td" || op.op === "Tm") {
      flush();
      line = op.op === "Tm" ? (nums as unknown as Matrix) : join([1, 0, 0, 1, nums[0] ?? 0, nums[1] ?? 0], line);
    } else if (op.op === "Tj" || op.op === "TJ") {
      if (!words) from = join(line, page);
      words += shown(operators.slice(op.start, op.end));
    } else if (op.op === "ET") flush();
  }
  return out;

  function flush(): void {
    const text = words.trim();
    words = "";
    if (!text) return;
    const width = (isBold(font) ? boldWidthIn(text, size) : regularWidthIn(text, size)) * PT_PER_IN * stretch;
    const corners = [[0, -0.22 * size], [width, -0.22 * size], [0, 0.75 * size], [width, 0.75 * size]] as const;
    const xs = corners.map(([x, y]) => (from[0] * x + from[2] * y + from[4]) / PT_PER_IN);
    const ys = corners.map(([x, y]) => ARCH_D_HEIGHT_IN - (from[1] * x + from[3] * y + from[5]) / PT_PER_IN);
    const box: PlanTextBox = { text, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    const last = out.at(-1);
    // Words with a white edge are drawn twice in one spot: they are one word to find.
    if (last && last.text === text && Math.abs(last.x0 - box.x0) < 0.01 && Math.abs(last.y0 - box.y0) < 0.01) return;
    out.push(box);
  }
}

/** Read for a job once: a job never changes in place, so an edit is a new one (find-ui.ts asks again as Search opens). */
const read = new WeakMap<object, Promise<ReadonlyMap<string, readonly PlanTextBox[]>>>();

/** Every page's printed words by Sheet id, a page at a time with a breath between, so typing stays smooth. */
export function pageWordsOf(document: PrintDocument): Promise<ReadonlyMap<string, readonly PlanTextBox[]>> {
  if (!artReady()) return Promise.resolve(new Map());
  let going = read.get(document);
  if (!going) read.set(document, (going = readPages(document)));
  return going;
}

async function readPages(document: PrintDocument): Promise<ReadonlyMap<string, readonly PlanTextBox[]>> {
  const out = new Map<string, readonly PlanTextBox[]>();
  for (const sheet of allSheets(document as never)) {
    try {
      out.set(sheet.id, wordsInOps(pagePrintsOps(document, sheet)));
    } catch {
      // One page that can't draw keeps its words out of Search; the others still show.
    }
    await new Promise((next) => setTimeout(next, 0));
  }
  return out;
}
