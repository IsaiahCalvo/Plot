import { previewAction, type PlotAction, type PlotDocument } from "./model.ts";
import type { Shape } from "./shapes.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import type { MarkSent } from "./walk-record.ts";
import { inkPieceOf } from "./walk-mark-look.ts";
import type { WalkChange } from "./walk-resend.ts";

/**
 * The marks drawn on a walk that comes again (KAL-1055). One the walker moved, recolored or wrote other words in since
 * changes here too, by a tick, as a device's changes do (walk-resend.ts). It starts ticked when the mark still stands
 * here as the walk left it. One the walker deleted stays, and the review names it.
 */

const shortPrint = (value: unknown): string => {
  const text = JSON.stringify(value, (_key, one: unknown) => {
    if (typeof one === "number") return Math.round(one * 1e5) / 1e5;
    return one && typeof one === "object" && !Array.isArray(one) ? Object.fromEntries(Object.entries(one).sort(([a], [b]) => (a < b ? -1 : 1))) : one;
  });
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619) >>> 0;
  return `${text.length.toString(36)}.${hash.toString(36)}`;
};

/** What the walk says of a mark: where it is and how it looks, not its page's name, its Layer or its place in the pile. */
function sentPrint(mark: object): string {
  const { id: _id, pageId: _page, layer: _layer, groupId: _group, author: _author, createdAt: _made, updatedAt: _changed, style, ...rest } = mark as Record<string, unknown>;
  const { stackOrder: _order, ...look } = (style ?? {}) as Record<string, unknown>;
  return shortPrint([rest, look]);
}

/** A mark is one Shape here, or several: words marked on two lines, a length and its reading. A pen line the eraser cut comes as a mark for each part (`:run:1`). */
const shapesOf = (sheet: Sheet | undefined, id: string): Shape[] => sheet?.shapes.filter((shape) => shape.id === id || (shape.id.startsWith(`${id}:`) && !/^:run:\d+/.test(shape.id.slice(id.length)))) ?? [];
const herePrint = (shapes: readonly Shape[]): string => shortPrint(shapes.map(({ layerId: _layer, ...shape }) => shape));

type Came = { readonly markId: string; readonly id: string; readonly sheetId: string; readonly sent: string; readonly shapes: readonly Shape[] };
type Row = { readonly change: Omit<WalkChange, "ticked">; readonly came: Came[] };

export class WalkMarks {
  readonly #was: ReadonlyMap<string, MarkSent>;
  readonly #older: boolean;
  readonly #came: Came[] = [];
  readonly #changed = new Map<string, { sheet: Sheet; why: string; came: Came[] }>();
  readonly #taken = new Set<Came>();
  readonly #cutAway: Came[] = [];

  constructor(input: { readonly was: ReadonlyMap<string, MarkSent>; readonly older: boolean }) {
    this.#was = input.was;
    this.#older = input.older;
  }

  /** One of the walk's marks, with the Shapes it makes on this Sheet. */
  add(sheet: Sheet, mark: { readonly id?: string }, id: string, shapes: readonly Shape[]): void {
    const markId = typeof mark.id === "string" ? mark.id.trim() : "";
    if (!markId) return;
    const came: Came = { markId, id, sheetId: sheet.id, sent: sentPrint(mark), shapes };
    this.#came.push(came);
    const [was, here] = [this.#was.get(markId), shapesOf(sheet, id)];
    if (!was || !here.length || was.sent === came.sent) return;
    this.#change(sheet, came, was.here, here);
  }

  #change(sheet: Sheet, came: Came, wasHere: string, here: readonly Shape[]): void {
    const why = this.#older ? "This file is older than the last one." : !wasHere ? "Plot can't tell if you changed this here." : herePrint(here) === wasHere ? "" : "You changed this here.";
    const key = `marks-changed:${sheet.id}${why ? ":kept" : ""}`;
    const row = this.#changed.get(key) ?? { sheet, why, came: [] };
    row.came.push(came);
    this.#changed.set(key, row);
  }

  /** A line of a cut pen (`:run:1`) that is no longer in the walk, though its pen is: erased there, or the cut undone. It goes with the change. */
  cutAway(sheets: Iterable<Sheet>): void {
    const [byId, came] = [new Map([...sheets].map((sheet) => [sheet.id, sheet])), new Map(this.#came.map((one) => [one.markId, one]))];
    for (const [markId, was] of this.#was) {
      const pen = came.has(markId) ? undefined : came.get(markId.replace(/:run:\d+$/, ""));
      const sheet = pen && byId.get(pen.sheetId);
      const here = shapesOf(sheet, `field-mark-${markId}`);
      if (!sheet || !here.length) continue;
      const cut: Came = { markId, id: `field-mark-${markId}`, sheetId: sheet.id, sent: "", shapes: [] };
      this.#cutAway.push(cut);
      this.#change(sheet, cut, was.here, here);
    }
  }

  /** Whether this very mark came before and is off the Sheet now: deleted here, or by the crew and taken here (KAL-1055). */
  goneSince(sheet: Sheet, mark: { readonly id?: string }, id: string): boolean {
    const was = this.#was.get(typeof mark.id === "string" ? mark.id.trim() : "");
    return was !== undefined && was.sent === sentPrint(mark) && !shapesOf(sheet, id).length;
  }

  /** The rows to tick, and the steps of the ticked ones. */
  changes(document: PlotDocument, ticks: Readonly<Record<string, boolean>>): { readonly changes: WalkChange[]; readonly actions: PlotAction[] } {
    const actions: PlotAction[] = [];
    const rows = [...this.#changed].map(([id, { sheet, why, came }]): Row => ({
      came,
      change: { id, kind: "marks", tag: drawingNumber(sheet.id), words: `${came.length} drawn ${came.length === 1 ? "mark" : "marks"} changed on ${drawingNumber(sheet.id)}`, ...(why ? { why } : {}) },
    }));
    const changes = rows.map(({ change, came }): WalkChange => {
      if (!(ticks[change.id] ?? !change.why)) return { ...change, ticked: false };
      const steps = came.flatMap((one) => stepsOf(document, one));
      try {
        steps.reduce((now, action) => previewAction({ document: now, action }), document);
      } catch {
        return { ...change, ticked: false, blocked: true, why: "Its Layer is locked here." };
      }
      actions.push(...steps);
      for (const one of came) this.#taken.add(one);
      return { ...change, ticked: true };
    });
    return { changes, actions };
  }

  /** What to keep of them for the next time, from the job as the import leaves it. `added` has the ids of the Shapes it put on. */
  record(document: PlotDocument, added: ReadonlySet<string>): Readonly<Record<string, MarkSent>> {
    const sheets = new Map(allSheets(document).map((sheet) => [sheet.id, sheet]));
    const had = new Set([...this.#changed.values()].flatMap(({ came }) => came));
    const left = this.#cutAway.filter((one) => !this.#taken.has(one)).map((one): [string, MarkSent] => [one.markId, this.#was.get(one.markId)!]);
    return Object.fromEntries([...left, ...this.#came.flatMap((one): [string, MarkSent][] => {
      const was = this.#was.get(one.markId);
      if (was && (this.#older || was.sent === one.sent)) return [];
      if (was && had.has(one) && !this.#taken.has(one)) return [[one.markId, { sent: one.sent, here: was.here }]];
      const here = shapesOf(sheets.get(one.sheetId), one.id);
      return [[one.markId, { sent: one.sent, here: was || one.shapes.some((shape) => added.has(shape.id)) ? herePrint(here) : "" }]];
    })]);
  }

  /** "2 drawn marks on B02": the ones this walk brought, that are here and no longer in it. */
  gone(sheets: Iterable<Sheet>, sentBefore: Readonly<Record<string, MarkSent>> | undefined): string[] {
    const still = new Set([...this.#came, ...this.#cutAway].map((one) => one.markId));
    const ids = Object.keys(sentBefore ?? {}).filter((id) => !still.has(id) && !still.has(inkPieceOf(id) ?? id)).map((id) => `field-mark-${id}`);
    return [...new Map([...sheets].map((sheet) => [sheet.id, sheet])).values()].flatMap((sheet) => {
      const count = ids.filter((id) => shapesOf(sheet, id).length > 0).length;
      return count ? [`${count} drawn ${count === 1 ? "mark" : "marks"} on ${drawingNumber(sheet.id)}`] : [];
    });
  }
}

function stepsOf(document: PlotDocument, { sheetId, id, shapes }: Came): PlotAction[] {
  const here = new Map(shapesOf(allSheets(document).find((sheet) => sheet.id === sheetId), id).map((shape) => [shape.id, shape]));
  const extra = [...here.keys()].filter((one) => !shapes.some((shape) => shape.id === one));
  const more = shapes.filter((shape) => !here.has(shape.id));
  return [
    ...shapes.filter((shape) => here.has(shape.id)).map((shape): PlotAction => ({ type: "updateFieldMark", sheetId, shape: { ...shape, layerId: here.get(shape.id)!.layerId } })),
    ...(extra.length ? [{ type: "deleteShapes", sheetId, shapeIds: extra, byField: true } as const] : []),
    ...(more.length ? [{ type: "addFieldMarks", sheetId, shapes: more } as const] : []),
  ];
}
