import { type Part, PARTS, partPrints, sameKinds, shortPrint, withParts } from "./mark-parts.ts";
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

/** What the walk says of a mark: where it is and how it looks, not its page's name, its Layer or its place in the pile. */
function sentPrint(mark: object): string {
  const { id: _id, pageId: _page, layer: _layer, groupId: _group, author: _author, createdAt: _made, updatedAt: _changed, cameFrom: _from, untouched: _same, changedParts: _parts, changedFacts: _facts, factsSeen: _seen, style, ...rest } = mark as Record<string, unknown>;
  const { stackOrder: _order, ...look } = (style ?? {}) as Record<string, unknown>;
  return shortPrint([rest, look]);
}

/**
 * A walk's mark on its way through Survey (walk-own-pages.ts) says what the crew changed of it. Survey draws it again in
 * its own numbers, so the rest is not compared. Survey counts the size of a box with its place, and Plot with its words.
 */
type ThroughSurvey = { readonly cameFrom?: object; readonly untouched?: boolean; readonly changedParts?: readonly string[]; readonly changedFacts?: readonly string[] };
const crewChanged = ({ cameFrom, untouched, changedParts, changedFacts }: ThroughSurvey): ReadonlySet<Part> | undefined => {
  if (!cameFrom || !(untouched || changedParts)) return undefined;
  const said = [...(changedParts ?? []), ...(changedFacts ?? [])];
  return new Set(PARTS.filter((part) => said.includes(part) || (part === "words" && said.includes("spot"))));
};

/** A mark is one Shape here, or several: words marked on two lines, a length and its reading. A pen line the eraser cut comes as a mark for each part (`:run:1`). */
const shapesOf = (sheet: Sheet | undefined, id: string): Shape[] => sheet?.shapes.filter((shape) => shape.id === id || (shape.id.startsWith(`${id}:`) && !/^:run:\d+/.test(shape.id.slice(id.length)))) ?? [];
const herePrint = (shapes: readonly Shape[]): string => shortPrint(shapes.map(({ layerId: _layer, ...shape }) => shape));

/** `parts`: the ones to take, when not the whole mark. `crew`: the ones a crew in Survey changed; the rest is as the walk sent it. `said`: those of them it still has. */
type Came = { readonly markId: string; readonly id: string; readonly sheetId: string; readonly sent: string; readonly shapes: readonly Shape[]; readonly parts?: ReadonlySet<Part>; readonly crew?: ReadonlySet<Part>; readonly said?: readonly Part[] };
type Row = { readonly change: Omit<WalkChange, "ticked">; readonly came: Came[] };

const YOURS = "You changed this here.";

export class WalkMarks {
  readonly #was: ReadonlyMap<string, MarkSent>;
  readonly #older: boolean;
  readonly #came: Came[] = [];
  readonly #changed = new Map<string, { sheet: Sheet; why: string; came: Came[] }>();
  readonly #taken = new Set<Came>();
  readonly #cutAway: Came[] = [];
  /** The marks that hold a change made here. */
  readonly #mine = new Set<string>();
  readonly #yours = new Set<Came>();

  constructor(input: { readonly was: ReadonlyMap<string, MarkSent>; readonly older: boolean }) {
    this.#was = input.was;
    this.#older = input.older;
  }

  /** One of the walk's marks, with the Shapes it makes on this Sheet. */
  add(sheet: Sheet, mark: { readonly id?: string } & ThroughSurvey, id: string, shapes: readonly Shape[]): void {
    const markId = typeof mark.id === "string" ? mark.id.trim() : "";
    if (!markId) return;
    const [was, here, now] = [this.#was.get(markId), shapesOf(sheet, id), crewChanged(mark)];
    const crew = now && new Set([...now, ...PARTS.filter((part) => was?.crew?.includes(part))]);
    const came: Came = { markId, id, sheetId: sheet.id, sent: was && crew?.size === 0 ? was.sent : sentPrint(mark), shapes, ...(was && crew ? { crew } : {}), ...(now?.size ? { said: [...now] } : {}) };
    this.#came.push(came);
    if (!was || !here.length || was.sent === came.sent) return;
    if (!this.#older && was.parts?.length === PARTS.length && sameKinds(here, shapes)) this.#mix(sheet, came, was.parts, here);
    else this.#change(sheet, came, this.#older ? "This file is older than the last one." : !was.here ? "Plot can't tell if you changed this here." : herePrint(here) === was.here ? "" : YOURS);
  }

  /** Each part the walker changed comes in on its own. One changed here too is asked about, and one that is the same here already is no news. */
  #mix(sheet: Sheet, came: Came, sent: readonly string[], here: readonly Shape[]): void {
    const [now, own] = [partPrints(came.shapes), partPrints(here)];
    const news = PARTS.filter((part, at) => now[at] !== sent[at] && now[at] !== own[at] && (came.crew?.has(part) ?? true));
    const yours = new Set(PARTS.filter((_, at) => own[at] !== sent[at] && own[at] !== now[at]));
    if (yours.size) this.#mine.add(came.markId);
    if (!yours.size) { if (news.length) this.#change(sheet, came.crew ? { ...came, parts: new Set(news) } : came, ""); return; }
    const [free, both] = [news.filter((part) => !yours.has(part)), news.filter((part) => yours.has(part))];
    if (free.length) this.#change(sheet, { ...came, parts: new Set(free) }, "");
    if (!both.length) return;
    const asked = { ...came, parts: new Set(both) };
    this.#yours.add(asked);
    this.#change(sheet, asked, YOURS);
  }

  #change(sheet: Sheet, came: Came, why: string): void {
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
      this.#change(sheet, cut, this.#older ? "This file is older than the last one." : !was.here ? "Plot can't tell if you changed this here." : herePrint(here) === was.here ? "" : YOURS);
    }
  }

  /** Whether this very mark came before and is off the Sheet now: deleted here, or by the crew and taken here (KAL-1055). */
  goneSince(sheet: Sheet, mark: { readonly id?: string } & ThroughSurvey, id: string): boolean {
    const was = this.#was.get(typeof mark.id === "string" ? mark.id.trim() : "");
    return was !== undefined && (crewChanged(mark)?.size === 0 || was.sent === sentPrint(mark)) && !shapesOf(sheet, id).length;
  }

  /** The rows to tick, and the steps of the ticked ones. */
  changes(document: PlotDocument, ticks: Readonly<Record<string, boolean>>): { readonly changes: WalkChange[]; readonly actions: PlotAction[] } {
    const actions: PlotAction[] = [];
    const rows = [...this.#changed].map(([id, { sheet, why, came }]): Row => ({
      came,
      change: { id, kind: "marks", tag: drawingNumber(sheet.id), words: `${came.length} drawn ${came.length === 1 ? "mark" : "marks"} changed on ${drawingNumber(sheet.id)}`, ...(why ? { why } : {}) },
    }));
    // One mark can be in two rows: what is free to come in, and what was changed here too.
    let now = document;
    const changes = rows.map(({ change, came }): WalkChange => {
      if (!(ticks[change.id] ?? !change.why)) return { ...change, ticked: false };
      const steps = came.flatMap((one) => stepsOf(now, one));
      try {
        now = steps.reduce((doc, action) => previewAction({ document: doc, action }), now);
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
    const rows = new Map<string, Came[]>();
    for (const { came } of this.#changed.values()) for (const one of came) rows.set(one.markId, [...rows.get(one.markId) ?? [], one]);
    const left = this.#cutAway.filter((one) => !this.#taken.has(one)).map((one): [string, MarkSent] => [one.markId, this.#was.get(one.markId)!]);
    return Object.fromEntries([...left, ...this.#came.flatMap((one): [string, MarkSent][] => {
      const was = this.#was.get(one.markId);
      if (was && (this.#older || was.sent === one.sent)) return [];
      const now = partPrints(one.shapes);
      const crew = one.said ? { crew: one.said } : {};
      const refused = (rows.get(one.markId) ?? []).filter((row) => !this.#taken.has(row));
      if (was && (refused.length || this.#mine.has(one.markId))) {
        // A part left out though nobody changed it here comes with the walk's next change.
        const later = (at: number): boolean => refused.some((row) => !this.#yours.has(row) && (row.parts?.has(PARTS[at]!) ?? true));
        return [[one.markId, { sent: one.sent, here: was.here, ...(was.parts ? { parts: now.map((print, at) => (later(at) ? was.parts![at] ?? print : print)) } : {}), ...crew }]];
      }
      const here = shapesOf(sheets.get(one.sheetId), one.id);
      const known = was !== undefined || one.shapes.some((shape) => added.has(shape.id));
      return [[one.markId, { sent: one.sent, here: known ? herePrint(here) : "", ...(known ? { parts: now } : {}), ...crew }]];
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

function stepsOf(document: PlotDocument, { sheetId, id, shapes, parts }: Came): PlotAction[] {
  const here = new Map(shapesOf(allSheets(document).find((sheet) => sheet.id === sheetId), id).map((shape) => [shape.id, shape]));
  // What was changed here stays, and the job file still says so: `drawn` is the mark as the walk has it.
  if (parts) return shapes.flatMap((shape): PlotAction[] => (here.has(shape.id) ? [{ type: "updateFieldMark", sheetId, shape: withParts(here.get(shape.id)!, shape, parts), drawn: shape }] : []));
  const extra = [...here.keys()].filter((one) => !shapes.some((shape) => shape.id === one));
  const more = shapes.filter((shape) => !here.has(shape.id));
  return [
    ...shapes.filter((shape) => here.has(shape.id)).map((shape): PlotAction => ({ type: "updateFieldMark", sheetId, shape: { ...shape, layerId: here.get(shape.id)!.layerId } })),
    ...(extra.length ? [{ type: "deleteShapes", sheetId, shapeIds: extra, byField: true } as const] : []),
    ...(more.length ? [{ type: "addFieldMarks", sheetId, shapes: more } as const] : []),
  ];
}
