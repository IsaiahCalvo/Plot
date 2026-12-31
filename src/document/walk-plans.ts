import { decodePDFRawStream, PDFArray, PDFDict, PDFHexString, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFStream, PDFString, type PDFDocument, type PDFObject } from "pdf-lib";
import type { PlotAction, PlotDocument } from "./model.ts";
import { loadBroughtPdf } from "./pdf-unlock.ts";
import { sameDrawingSource } from "./plan-space.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import { turnedPdfBytes, turnLikeOld } from "./turn-plan.ts";
import { sameUnderlayShape } from "./underlay-carry.ts";
import { decodeUnderlayBytes, type PlaceUnderlayInput, type Underlay } from "./underlay.ts";
import type { PlanSent } from "./walk-record.ts";
import type { WalkChange } from "./walk-resend.ts";
import { quarterTurn } from "./walk-page.ts";

/**
 * A walk whose plan got a new version (Walkthru's "Upload new version") and comes again (KAL-1055). Plot kept the old
 * plan and said there was nothing to add. Now the new one goes on the Sheet by a tick, in the old one's place, so every
 * Block stays on its spot. It starts ticked when the plan here is still the one the walk brought.
 */

/** A short print of these bytes or letters. */
function printOf(length: number, at: (i: number) => number): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < length; i += 1) {
    const one = at(i);
    a = Math.imul(a ^ one, 2654435761);
    b = Math.imul(b ^ one, 1597334677);
  }
  return `${length.toString(36)}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}
const bytesPrint = (bytes: Uint8Array): string => printOf(bytes.length, (i) => bytes[i]!);
const wordsPrint = (words: string): string => printOf(words.length, (i) => words.charCodeAt(i));

/** The plan as it stands on the Sheet: its file, its page, and the turn the designer gave it. */
const herePrint = ({ source }: Underlay): string => `${wordsPrint(source.bytesBase64)}.${source.page}`;

/** Whether the plan here draws what the walk last sent. Rotate plan writes the file anew and draws nothing else, and the new version is turned the same. */
const sentPlan = async ({ source }: Underlay, sent: string): Promise<boolean> =>
  source.kind === "pdf" && !source.levelled && await planPrint(decodeUnderlayBytes(source.bytesBase64), source.page - 1) === sent;

/** What says nothing of the drawing: who holds it, notes about it, and how its bytes are packed. */
const NOT_DRAWN = new Set(["/Parent", "/P", "/Metadata", "/PieceInfo", "/LastModified", "/StructParent", "/StructParents", "/Length", "/Filter", "/DecodeParms"]);

/** A walk's pages are often pages of one file: it is opened, and each picture or font in it read, once. */
const opened = new WeakMap<Uint8Array, Promise<PDFDocument | undefined>>();
const streams = new WeakMap<PDFStream, string>();

/** What a page draws, in a few letters, however its file was saved and however the page is turned. Its comments and form answers don't count. */
export async function planPrint(bytes: Uint8Array, index: number): Promise<string | undefined> {
  if (!opened.has(bytes)) opened.set(bytes, loadBroughtPdf(bytes).catch(() => undefined));
  const doc = await opened.get(bytes);
  if (!doc || index < 0 || index >= doc.getPageCount()) return undefined;
  const known = new Map<PDFRef, string>();
  const unpacked = (stream: PDFStream): Uint8Array => {
    if (stream instanceof PDFRawStream && stream.dict.lookup(PDFName.of("Subtype")) !== PDFName.of("Image")) {
      try { return decodePDFRawStream(stream).decode(); } catch { /* Packed in a way pdf-lib can't open: as it is. */ }
    }
    return stream.getContents();
  };
  const drawn = (stream: PDFStream): string => {
    if (!streams.has(stream)) streams.set(stream, bytesPrint(unpacked(stream)));
    return streams.get(stream)!;
  };
  const say = (object: PDFObject | undefined): string => {
    if (!object) return "";
    if (object instanceof PDFRef) {
      const had = known.get(object);
      if (had !== undefined) return had;
      known.set(object, "loop");
      const words = say(doc.context.lookup(object));
      const short = words.length > 200 ? wordsPrint(words) : words;
      known.set(object, short);
      return short;
    }
    if (object instanceof PDFStream) return `stream(${say(object.dict)}${drawn(object)})`;
    if (object instanceof PDFDict) return `<${object.entries().map(([key, value]) => [key.toString(), value] as const).filter(([key]) => !NOT_DRAWN.has(key)).sort(([one], [two]) => (one < two ? -1 : 1)).map(([key, value]) => `${key} ${say(value)}`).join(" ")}>`;
    if (object instanceof PDFArray) return `[${object.asArray().map(say).join(" ")}]`;
    if (object instanceof PDFNumber) return String(Math.round(object.asNumber() * 1e4) / 1e4);
    return object.toString();
  };
  const page = doc.getPage(index);
  const contents = page.node.Contents();
  const parts = contents instanceof PDFArray ? contents.asArray().map((one) => doc.context.lookup(one)) : [contents];
  const box = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => [x, y, width, height].map((n) => Math.round(n * 100) / 100).join(",");
  return wordsPrint([
    box(page.getMediaBox()), box(page.getCropBox()), say(page.node.Resources()),
    ...parts.flatMap((one) => (one instanceof PDFStream ? [drawn(one)] : [])),
  ].join("|"));
}

/** What was typed or ticked in the page's form boxes (a title block), in a few letters; blank when nothing was. */
export async function typedPrint(bytes: Uint8Array, index: number): Promise<string | undefined> {
  if (!opened.has(bytes)) opened.set(bytes, loadBroughtPdf(bytes).catch(() => undefined));
  const doc = await opened.get(bytes);
  if (!doc || index < 0 || index >= doc.getPageCount()) return undefined;
  const words = (value: PDFObject | undefined): string => {
    if (value instanceof PDFString || value instanceof PDFHexString) return value.decodeText();
    if (value instanceof PDFArray) return value.asArray().map((one) => words(doc.context.lookup(one))).join(", ");
    return value instanceof PDFName ? value.toString() : "";
  };
  const answers = (doc.getPage(index).node.Annots()?.asArray() ?? []).flatMap((ref) => {
    const box = doc.context.lookup(ref);
    if (!(box instanceof PDFDict) || box.lookup(PDFName.of("Subtype")) !== PDFName.of("Widget")) return [];
    // A box's name, its kind and its words can sit on the field it is part of.
    let name = "", kind = "", typed = "";
    for (let node: PDFDict | undefined = box, up = 0; node && up < 32; up += 1) {
      const own = words(node.lookup(PDFName.of("T")));
      if (own) name = name ? `${own}.${name}` : own;
      kind ||= words(node.lookup(PDFName.of("FT")));
      typed ||= words(node.lookup(PDFName.of("V")));
      const parent: PDFObject | undefined = node.lookup(PDFName.of("Parent"));
      node = parent instanceof PDFDict ? parent : undefined;
    }
    if (kind === "/Btn") typed = words(box.lookup(PDFName.of("AS")));
    return typed && typed !== "/Off" ? [`${name}=${typed}`] : [];
  });
  return answers.length ? wordsPrint(answers.sort().join("\n")) : "";
}

const sayRotate = (rotate: number | undefined): { rotate?: number } => (rotate === undefined ? {} : { rotate });

type Seen = { readonly key: string; readonly sent: string; readonly typed: string; readonly was: PlanSent | undefined; readonly changed: boolean; taken: boolean; rotate?: number | undefined };

const rotateIn = async (bytes: Uint8Array, index: number): Promise<number> => {
  if (!opened.has(bytes)) opened.set(bytes, loadBroughtPdf(bytes).catch(() => undefined));
  const doc = await opened.get(bytes);
  return doc && index >= 0 && index < doc.getPageCount() ? quarterTurn(doc.getPage(index).getRotation().angle) : 0;
};

/** The /Rotate the plan on a Sheet came with, before Rotate plan. Turn plan draws a new page, so then nobody can tell. */
const rotateOf = async ({ kind, bytesBase64, page, turned = 0, levelled }: { readonly kind: string; readonly bytesBase64: string; readonly page?: number; readonly turned?: number; readonly levelled?: unknown }): Promise<number | undefined> =>
  kind === "pdf" && !levelled ? quarterTurn(await rotateIn(decodeUnderlayBytes(bytesBase64), (page ?? 1) - 1) - turned) : undefined;

/**
 * Someone turned the page in Walkthru, and then it got a new version. The Sheet keeps the way up the page first came
 * (KAL-1005), so the new version is turned back to it, or it lies across the old one and every Block stands off its
 * room. An architect may save the same way up with another /Rotate: one that fits as it comes is left alone.
 */
async function wayItCame(here: Underlay, came: number | undefined, next: PlaceUnderlayInput): Promise<PlaceUnderlayInput> {
  if (came === undefined || next.mimeType !== "application/pdf") return next;
  const back = quarterTurn(came - (await rotateIn(decodeUnderlayBytes(next.bytesBase64), (next.page ?? 1) - 1)));
  const size = { width: next.sourceWidth, height: next.sourceHeight };
  const turned = back % 180 ? { width: size.height, height: size.width } : size;
  // The shape before the designer turned the plan here.
  const old = (here.source.turned ?? 0) % 180 ? { width: here.source.height, height: here.source.width } : here.source;
  if (!back || !sameUnderlayShape(old, turned)) return next;
  return { ...next, bytesBase64: await turnedPdfBytes({ source: next }, back), sourceWidth: turned.width, sourceHeight: turned.height };
}

export class WalkPlans {
  readonly changes: WalkChange[] = [];
  readonly #seen: Seen[] = [];
  readonly #was: ReadonlyMap<string, PlanSent>;
  readonly #older: boolean;
  readonly #ticks: Readonly<Record<string, boolean>>;

  constructor(input: { readonly was: ReadonlyMap<string, PlanSent>; readonly older: boolean; readonly ticks: Readonly<Record<string, boolean>> }) {
    this.#was = input.was;
    this.#older = input.older;
    this.#ticks = input.ticks;
  }

  /** A page of the walk that is new here, or comes back. */
  async added(key: string, file: Uint8Array, index: number): Promise<void> {
    const sent = await planPrint(file, index);
    if (sent) this.#seen.push({ key, sent, typed: await typedPrint(file, index) ?? "", was: undefined, changed: false, taken: true, rotate: await rotateIn(file, index) });
  }

  /**
   * A page this job has on `sheet`: the steps that put its new version there, when it has one and it is ticked. `read`
   * is the page as Plot places one.
   */
  async again(document: PlotDocument, sheet: Sheet, key: string, file: Uint8Array, index: number, read: () => Promise<PlaceUnderlayInput | undefined>): Promise<PlotAction[]> {
    const here = sheet.viewport.underlay;
    const sent = here && await planPrint(file, index);
    if (!here || !sent) return [];
    const was = this.#was.get(key);
    // A job from before Plot kept this: the plan here is the walk's own, or it is not.
    const last = was?.sent ?? (here.source.kind === "pdf" ? await planPrint(decodeUnderlayBytes(here.source.bytesBase64), here.source.page - 1) : undefined);
    const typed = await typedPrint(file, index) ?? "";
    // The same drawing with other words in its boxes. A job from before Plot kept them has the last ones on its plan.
    const lastTyped = was?.typed ?? (here.source.kind === "pdf" ? await typedPrint(decodeUnderlayBytes(here.source.bytesBase64), here.source.page - 1) : undefined) ?? typed;
    const filled = last === sent && typed !== lastTyped;
    const seen: Seen = { key, sent, typed, was, changed: last !== sent || filled, taken: !was && last === sent && !filled };
    if (seen.taken) seen.rotate = await rotateOf(here.source);
    this.#seen.push(seen);
    if (!seen.changed) return [];
    const next = await read();
    if (!next) return [];
    const placed = await turnLikeOld(here, await wayItCame(here, was?.rotate, next));
    const size = { width: placed.sourceWidth, height: placed.sourceHeight };
    const fits = sameUnderlayShape(here.source, size);
    const why = this.#older ? "This file is older than the last one."
      : !was?.here ? "Plot can't tell if you changed this here."
      : herePrint(here) !== was.here && !(await sentPlan(here, was.sent)) ? "You changed this plan here."
      : !fits ? "The new page has another shape, so check where the Blocks sit after."
      : undefined;
    const id = `plan:${key}`;
    const ticked = this.#ticks[id] ?? !why;
    this.changes.push({ id, kind: "plan", tag: drawingNumber(sheet.id), words: `${filled ? "New words typed into the plan" : "New version of the plan"} on ${drawingNumber(sheet.id)}`, ticked, ...(why ? { why } : {}) });
    if (!ticked) return [];
    seen.taken = true;
    seen.rotate = await rotateOf({ kind: "pdf", bytesBase64: placed.bytesBase64, ...(placed.page ? { page: placed.page } : {}), ...(placed.turned ? { turned: placed.turned } : {}) });
    // The other half of a floor shown on two Sheets is the same page: it gets the new version too.
    return allSheets(document).filter((one) => one.id === sheet.id || (!one.suitePage && one.viewport.underlay && sameDrawingSource(one.viewport.underlay.source, here.source)))
      .map((one): PlotAction => ({ type: "placeUnderlay", sheetId: one.id, ...placed, ...(fits ? { keepBox: true } : { keepScale: true }) }));
  }

  /** What to keep of the plans for the next time, from the job as the import leaves it. */
  record(sheetOf: (key: string) => Sheet | undefined): Readonly<Record<string, PlanSent>> {
    return Object.fromEntries(this.#seen.flatMap(({ key, sent, typed, was, changed, taken, rotate }): [string, PlanSent][] => {
      if (was && (this.#older || !changed)) return [];
      const plan = sheetOf(key)?.viewport.underlay;
      return [[key, { sent, ...(typed || was ? { typed } : {}), here: taken && plan ? herePrint(plan) : was?.here ?? "", ...sayRotate(taken ? rotate : was?.rotate) }]];
    }));
  }
}
