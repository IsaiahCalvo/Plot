import { printColumnsOf, type TableView } from "./schedule-placement.ts";
import type { PatchingLine, PatchingRowView } from "./patching.ts";
import { closetWords } from "./set-schedules/table.ts";
import { wrapCell } from "./set-schedules/layout.ts";

/**
 * What the Patching Schedule prints (slice 12 leftover): the same Print
 * control as the other schedules, its columns, their order and the rows'
 * sort saved per job in `tableViews.patching`. With no view it prints every
 * column in Schneider's order, as before. Tag always prints: rows are known
 * by it, and the installer reads it on the Device.
 */

export type PatchingPrintKey = "tag" | "description" | "location" | "switch" | "switchPort" | "patchPanelPort" | "vlan" | "ip" | "subnetMask" | "gateway" | "mac";

/** A column on the paper: one he can turn on and off, or one of the two reference columns that always close the row. */
export type PatchingPaperKey = PatchingPrintKey | "typical" | "sheet";

export type PatchingPrintColumn = { readonly key: PatchingPaperKey; readonly header: string; readonly weight: number };

/**
 * Every printed row ends with its detail and its plan Sheet, as the Cable Schedule's rows do (beat
 * Schneider, VA 28 05 00 1.6.F; look pass six, Nov 10: Patching named neither). They are Plot's own
 * words, read off the Device: not in the Print control, not typed, and Excel keeps its own Sheet column.
 */
export const PATCHING_REFERENCE_COLUMNS: readonly PatchingPrintColumn[] = [
  { key: "typical", header: "Typical", weight: 0.6 },
  { key: "sheet", header: "Sheet", weight: 0.6 },
];

/** The printed columns in Schneider's order, each with its share of the width. */
export const PATCHING_PRINT_COLUMNS: readonly (PatchingPrintColumn & { readonly key: PatchingPrintKey })[] = [
  { key: "tag", header: "Tag", weight: 1.15 },
  { key: "description", header: "Description", weight: 1.7 },
  { key: "location", header: "Location", weight: 0.95 },
  { key: "switch", header: "Switch", weight: 1.05 },
  { key: "switchPort", header: "Switch port", weight: 0.9 },
  { key: "patchPanelPort", header: "Patch-panel port", weight: 1.15 },
  { key: "vlan", header: "VLAN", weight: 0.7 },
  { key: "ip", header: "IP", weight: 1.15 },
  { key: "subnetMask", header: "Subnet mask", weight: 1.15 },
  { key: "gateway", header: "Gateway", weight: 1.15 },
  { key: "mac", header: "MAC", weight: 1.25 },
];

const KEYS = PATCHING_PRINT_COLUMNS.map((column) => column.key);

type ViewHost = { readonly tableViews?: Readonly<Record<string, TableView>> };

export function patchingViewOf(host: object): TableView | undefined {
  return (host as ViewHost).tableViews?.patching;
}

/** The columns the job prints, in its order; Tag always among them. */
export function patchingPrintedColumns(host: object): PatchingPrintColumn[] {
  const view = patchingViewOf(host);
  return [
    ...printColumnsOf(KEYS, view)
      .filter((item) => item.printed || item.key === "tag")
      .map((item) => PATCHING_PRINT_COLUMNS.find((column) => column.key === item.key)!),
    ...PATCHING_REFERENCE_COLUMNS,
  ];
}

/**
 * Excel's order: the printed columns in print order, then the ones that do
 * not print, in Plot's order (ruling 2026-10-06). Every column stays, so an
 * import still finds each one by its header.
 */
export function patchingExcelKeys(host: object): PatchingPrintKey[] {
  const view = patchingViewOf(host);
  const items = printColumnsOf(KEYS, view ? { ...(view.order ? { order: view.order } : {}), ...(view.printColumns ? { printColumns: view.printColumns } : {}) } : undefined);
  const printed = (item: { key: string; printed: boolean }) => item.printed || item.key === "tag";
  return [...items.filter(printed), ...items.filter((item) => !printed(item))].map((item) => item.key as PatchingPrintKey);
}

/**
 * A row's printed cell. Location on paper is the room, "Unplaced", or blank (bughunt 13).
 * A blank Description prints the Device's Block name ("Fixed Camera"). The Excel file shows the
 * same name and reads it back as blank (patching.ts xlsxCell), so a round trip changes nothing; the
 * grid keeps what was typed (UI audit 15).
 */
export function patchingPrintCell(row: PatchingRowView, key: PatchingPaperKey, host?: object): string {
  if (key === "typical") return row.typical ?? "";
  if (key === "sheet") return row.sheet;
  if (key === "description") {
    const words = row.description.trim() ? row.description : row.blockName ?? "";
    // A two-jack outlet's second cable has its own row and port; the words say which jack it is.
    return row.jack === undefined ? words : `${words ? `${words}, ` : ""}jack ${row.jack}`;
  }
  // A typed "MDF 120" prints as its closet heading does, "MDF (120)" (UI audit 28).
  if (key === "location" && host) return closetWords(row.location, host);
  return row[key];
}

/**
 * The line a Patching Sheet prints beside its title when a printed column is blank on every row of
 * the page (Kent Place printed six blank columns over five pages, Nov 9 comparison S5). The sheet
 * is the installer's worksheet (critique 3, finding 9: a blank cell is big enough to write in on
 * site), and Schneider's sets carry no blank column without a reason, so the page says what the
 * blanks are for. A column he does not want on paper comes off in Print. Null when every column has words.
 */
/**
 * The note's type. One size whatever the table's own type: at 9 pt it printed 4.33 pt on an 11x17 half-size set,
 * under the 4.5 pt the look passes hold every line of text to (look pass six, Nov 10: Kent Place, Mountainside).
 */
export const PATCHING_FILL_IN_PT = 10;

export const PATCHING_FILL_IN_NOTE = "Blank columns are filled in on site as the network is set up.";

export function patchingFillInNote(rows: readonly PatchingRowView[], printed: readonly PatchingPrintColumn[], host?: object): string | null {
  if (rows.length === 0) return null;
  // The reference columns are Plot's own: a job whose network gear has no Typical is not asked to fill one in.
  return printed.some((column) => column.key !== "typical" && column.key !== "sheet" && rows.every((row) => !patchingPrintCell(row, column.key, host).trim())) ? PATCHING_FILL_IN_NOTE : null;
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** Empty cells sort after filled ones in either direction: a row with no port is not "port 0". */
function compareCells(a: string, b: string, sign: number): number {
  const emptyA = a.trim() === "", emptyB = b.trim() === "";
  if (emptyA || emptyB) return Number(emptyA) - Number(emptyB);
  return sign * collator.compare(a, b);
}

/**
 * The order with no sort picked: each switch in turn, its ports 1, 2 … 20 (numbers read as numbers),
 * rows with no switch or no port last, ties in tag order (UI audit 11, Left 2). Schneider lists each
 * switch in port order; tag order put port 20 before port 1.
 */
function byPort(a: PatchingRowView, b: PatchingRowView): number {
  return compareCells(a.switch, b.switch, 1) || compareCells(a.switchPort, b.switchPort, 1);
}

/** "Print in this order": rows sorted by a column inside each closet, headings kept in place; with no pick, switch then port. */
export function sortPatchingLines(lines: readonly PatchingLine[], host: object): PatchingLine[] {
  const sort = patchingViewOf(host)?.sort;
  const key = KEYS.find((one) => one === sort?.col);
  const sign = sort?.dir === "desc" ? -1 : 1;
  const compare = key ? (a: PatchingRowView, b: PatchingRowView) => compareCells(a[key], b[key], sign) : byPort;
  const out: PatchingLine[] = [];
  let run: Extract<PatchingLine, { kind: "row" }>[] = [];
  const flush = () => {
    out.push(...run.sort((a, b) => compare(a.row, b.row)));
    run = [];
  };
  for (const line of lines) {
    if (line.kind === "row") run.push(line);
    else {
      flush();
      out.push(line);
    }
  }
  flush();
  return out;
}

/** Line pitch of a wrapped cell, as the set schedules space theirs. */
const CELL_LINE_PITCH = 1.15;
/** A wrapped cell's words keep this far from the row's rules, in Viewport inches. */
const CELL_WRAP_PAD_IN = 0.02;
/** The smallest type a long cell shrinks to before it is cut short. */
const CELL_FLOOR_PT = 6;

export type PatchingCellText = { readonly sizePt: number; readonly lines: readonly { readonly text: string; readonly yIn: number }[] };

/**
 * A cell's words as the page prints them (bughunt 38): on one line when they fit, as before; a long
 * Description or Location wraps inside its cell, then shrinks, so the next cell's fill never covers
 * the end of it ("exterior pendant mount" was lost under Location). Past the floor the last line ends in "…".
 * The desk and Issue both draw from this.
 */
export function patchingCellText(value: string, cell: { readonly top: number; readonly w: number; readonly h: number }, typePt: number, paddingIn: number): PatchingCellText {
  const room = Math.max(0.01, cell.w - paddingIn * 2);
  const baseline = (size: number, n: number, i: number): number => {
    const pitch = (size / 72) * CELL_LINE_PITCH;
    return cell.top + cell.h / 2 - ((n - 1) * pitch) / 2 + i * pitch + (size / 72) * 0.35;
  };
  const one = value ? wrapCell(value, room, typePt) : [""];
  if (one.length <= 1) return { sizePt: typePt, lines: [{ text: value, yIn: baseline(typePt, 1, 0) }] };
  const fits = (size: number, n: number): boolean => n * (size / 72) * CELL_LINE_PITCH <= cell.h - CELL_WRAP_PAD_IN * 2;
  for (let size = typePt; size >= CELL_FLOOR_PT; size -= 0.5) {
    const lines = size === typePt ? one : wrapCell(value, room, size);
    if (fits(size, lines.length)) return { sizePt: size, lines: lines.map((text, i) => ({ text, yIn: baseline(size, lines.length, i) })) };
  }
  const size = CELL_FLOOR_PT;
  const max = Math.max(1, Math.floor((cell.h - CELL_WRAP_PAD_IN * 2) / ((size / 72) * CELL_LINE_PITCH)));
  const all = wrapCell(value, room, size);
  const kept = all.slice(0, max);
  if (all.length > max) {
    let last = kept[max - 1]!.trimEnd();
    while (last && wrapCell(`${last}…`, room, size).length > 1) last = last.slice(0, -1).trimEnd();
    kept[max - 1] = `${last}…`;
  }
  return { sizePt: size, lines: kept.map((text, i) => ({ text, yIn: baseline(size, kept.length, i) })) };
}
