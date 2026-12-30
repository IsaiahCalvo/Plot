import type { PlotDocument } from "../document/model.ts";
import { artToShare, loadArt, type ArtPiece } from "../document/typical-gen/art.ts";
import { vendorArtGeneration, vendorBundles } from "../document/typical-gen/symbols/products/vendor.ts";
import { PlanNumbers, jobPatch, sameDrawings, withoutPlans, type SlimDocument } from "./set-picture-job.ts";
import { keepPicture, readPictures, tidyPictures } from "./set-picture-store.ts";
import type { SetPictureAnswer, SetPictureAsk } from "./set-picture-worker.ts";

/**
 * The whole set view's pictures (docs/ui/whole-set/DESIGN.md "Pictures"): one small picture of every
 * Sheet, always ready, and a sharper one of each Sheet on screen. Workers draw them, so the window never
 * waits for a Sheet, and the small ones are kept in the browser, so a job opened again has them at once.
 */

/** Every Sheet has a picture this wide. A big set takes a smaller one, so all of them fit in memory. */
export function baseWidth(sheets: number): number {
  return sheets > 240 ? 256 : sheets > 120 ? 384 : 512;
}

/** The sharper widths. A picture is drawn at the first one that is wide enough for the screen. */
export const SHARP_WIDTHS = [1024, 1728, 2592, 3840] as const;

export function sharpWidthFor(neededPx: number, base: number): number {
  if (neededPx <= base * 1.1) return base;
  return SHARP_WIDTHS.find((width) => width * 1.1 >= neededPx) ?? SHARP_WIDTHS.at(-1)!;
}

/** Sharper pictures are let go, the longest unseen first, past this many bytes. */
const SHARP_BYTES = 180_000_000;
/** The job goes to the workers once it has not changed for this long: a drag or typing sends it once. */
const QUIET_MS = 500;
/** With the whole set off, the workers stop after this long with nothing to draw. */
const IDLE_MS = 20_000;
const HIRE_MS = 120;
/** A job just opened has its kept pictures at once; drawing the others waits this long, so the desk comes first. */
const READY_MS = 4000;
/** With the whole set off, nothing is drawn until he has left the mouse and the keys alone this long: his zoom or drag gets the whole computer. */
const REST_MS = 1500;
const HIS_MOVES = ["pointerdown", "pointermove", "wheel", "keydown"] as const;

type Picture = { readonly bitmap: ImageBitmap; readonly width: number; readonly mark: string; seen: number };
type Page = {
  base: Picture | null;
  sharp: Picture[];
  /** The job (serial) this Page's mark was last checked against; -1 before the first. */
  checked: number;
  mark: string | null;
  failed: boolean;
  worker: number;
};
type Task = { readonly sheetId: string; readonly width: number };
type Hand = { readonly worker: Worker;
  /** Has the art, so it can draw. */
  armed: boolean; readonly plans: Set<number>; document: SlimDocument | null; serial: number; art: number; busy: { id: number; task: Task } | null };

export type PictureStats = { pages: number; ready: number; fresh: number };

export class SetPictures {
  private readonly pages = new Map<string, Page>();
  private readonly numbers = new PlanNumbers();
  private hands: Hand[] = [];
  private queue: Task[] = [];
  private document: PlotDocument;
  private serial = 0;
  private slim: ReturnType<typeof withoutPlans> | null = null;
  private nextId = 1;
  private quiet = 0;
  private idle = 0;
  private hiring = 0;
  private resting = 0;
  private lastMove = 0;
  private waiting = 0;
  private paused = false;
  private wide = false;
  private kept = false;
  private onScreen: readonly Task[] = [];
  private closed = false;
  private clock = 0;
  /** False once a worker could not start or broke: the board draws live pages instead. */
  works = typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined";

  readonly key: string;
  private readonly changed: () => void;

  private readonly moved = (): void => {
    this.lastMove = performance.now();
  };

  constructor(jobPath: string, document: PlotDocument, changed: () => void) {
    this.key = `${jobPath}|${document.project.id}`;
    this.document = document;
    this.changed = changed;
    this.syncIds();
    for (const kind of HIS_MOVES) window.addEventListener(kind, this.moved, { capture: true, passive: true });
    this.waiting = window.setTimeout(() => {
      this.waiting = 0;
      this.plan();
    }, READY_MS);
    const art = loadArt();
    void readPictures(this.key).then(async (rows) => {
      await Promise.all(
        rows.map(async (row) => {
          const page = this.pages.get(row.sheetId);
          if (!page || page.base) return;
          try {
            const bitmap = await createImageBitmap(row.file);
            if (this.closed || page.base) bitmap.close();
            else page.base = { bitmap, width: bitmap.width, mark: row.mark, seen: 0 };
          } catch {
            // A broken file: the Sheet is drawn again.
          }
        }),
      );
      if (this.closed) return;
      for (const page of this.pages.values()) page.mark ??= page.base?.mark ?? null;
      this.changed();
      // The drawing art comes after the first screen on the site; the workers draw with the same copy.
      await art;
      this.kept = true;
      this.plan();
    }).catch(() => this.broke());
  }

  static keyOf(jobPath: string, document: PlotDocument): string {
    return `${jobPath}|${document.project.id}`;
  }

  private syncIds(): void {
    const ids = new Set(this.document.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id)));
    for (const [id, page] of this.pages) {
      if (ids.has(id)) continue;
      this.drop(page);
      this.pages.delete(id);
    }
    for (const id of ids) if (!this.pages.has(id)) this.pages.set(id, { base: null, sharp: [], checked: -1, mark: null, failed: false, worker: -1 });
  }

  private drop(page: Page): void {
    page.base?.bitmap.close();
    for (const picture of page.sharp) picture.bitmap.close();
    page.base = null;
    page.sharp = [];
  }

  /** The job as it is now. Pictures of Sheets that draw something else are drawn again a moment later. */
  setDocument(document: PlotDocument): void {
    if (document === this.document) return;
    const same = sameDrawings(this.document, document);
    this.document = document;
    if (same) return;
    this.serial += 1;
    this.slim = null;
    for (const page of this.pages.values()) page.failed = false;
    this.syncIds();
    window.clearTimeout(this.quiet);
    this.quiet = window.setTimeout(() => {
      this.quiet = 0;
      this.plan();
    }, QUIET_MS);
  }

  /** The whole set is on screen (all the workers) or not (one, to have the pictures ready). */
  setShown(shown: boolean): void {
    if (this.wide === shown) return;
    this.wide = shown;
    if (shown) {
      window.clearTimeout(this.waiting);
      this.waiting = 0;
    }
    if (!shown) this.onScreen = [];
    this.plan();
  }

  /** The desk is drawing a floor plan of its own: no new pictures until it has it. */
  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (!paused) this.plan();
  }

  /** The Sheets on screen and the width each one takes there, in device px, nearest the middle first. */
  want(list: readonly { sheetId: string; neededPx: number }[]): void {
    const base = baseWidth(this.pages.size);
    this.onScreen = list.map((item) => ({ sheetId: item.sheetId, width: sharpWidthFor(item.neededPx, base) }));
    this.plan();
  }

  /** The best picture there is for a Sheet shown this many device px wide. */
  best(sheetId: string, neededPx: number): ImageBitmap | null {
    const page = this.pages.get(sheetId);
    if (!page) return null;
    let best = page.base;
    if (best && best.width >= neededPx) return best.bitmap;
    for (const picture of page.sharp) {
      if (!best || (best.width < neededPx ? picture.width > best.width : picture.width >= neededPx && picture.width < best.width)) best = picture;
    }
    if (!best) return null;
    best.seen = ++this.clock;
    return best.bitmap;
  }

  /** True when the Sheet's picture shows the job as it is this moment. */
  isFresh(sheetId: string): boolean {
    const page = this.pages.get(sheetId);
    return Boolean(page && page.checked === this.serial && (page.base ?? page.sharp[0]));
  }

  /** True when no picture can be drawn for this Sheet: the board shows its live page. */
  isLost(sheetId: string): boolean {
    return !this.works || (this.pages.get(sheetId)?.failed ?? false);
  }

  stats(): PictureStats {
    const all = [...this.pages.values()];
    return { pages: all.length, ready: all.filter((page) => page.base ?? page.sharp[0]).length, fresh: all.filter((page) => page.checked === this.serial).length };
  }

  /** What is left to draw: a small picture of each Sheet on screen, then sharp ones, then the rest of the set. */
  private plan(): void {
    if (this.closed || !this.works || !this.kept || this.quiet || this.waiting) return;
    const base = baseWidth(this.pages.size);
    const missing = (sheetId: string, width: number): boolean => {
      const page = this.pages.get(sheetId);
      if (!page || page.failed) return false;
      if (page.checked !== this.serial) return true;
      const has = width === base ? page.base : page.sharp.find((picture) => picture.width >= width * 0.98);
      return !has || has.mark !== page.mark;
    };
    const next: Task[] = [];
    const seen = new Set<string>();
    const add = (sheetId: string, width: number): void => {
      const key = `${sheetId}|${width}`;
      if (seen.has(key) || !missing(sheetId, width)) return;
      seen.add(key);
      next.push({ sheetId, width });
    };
    for (const task of this.onScreen) if (!this.pages.get(task.sheetId)?.base) add(task.sheetId, base);
    for (const task of this.onScreen) add(task.sheetId, task.width);
    for (const task of this.onScreen) add(task.sheetId, base);
    // Off the screen, a Sheet he changed waits until the whole set shows.
    for (const [sheetId, page] of this.pages) if (this.wide || !page.base) add(sheetId, base);
    const running = new Set(this.hands.map((hand) => (hand.busy && hand.serial === this.serial ? `${hand.busy.task.sheetId}|${hand.busy.task.width}` : "")));
    this.queue = next.filter((task) => !running.has(`${task.sheetId}|${task.width}`));
    this.pump();
  }

  private size(): number {
    const cores = navigator.hardwareConcurrency || 2;
    if (!this.wide) return cores >= 8 ? 2 : 1;
    let weight = 0;
    for (const bytes of (this.slim ??= withoutPlans(this.document, this.numbers)).plans.values()) weight += bytes.length;
    // Each worker holds the plans: a job with very big ones gets one.
    return weight > 60_000_000 ? 1 : Math.max(1, Math.min(4, cores - 1));
  }

  private pump(): void {
    window.clearTimeout(this.idle);
    if (this.paused) return;
    if (this.queue.length === 0) {
      if (!this.wide && !this.hands.some((hand) => hand.busy)) this.idle = window.setTimeout(() => this.stopHands(), IDLE_MS);
      return;
    }
    window.clearTimeout(this.resting);
    const rest = this.wide ? 0 : this.lastMove + REST_MS - performance.now();
    if (this.lastMove > 0 && rest > 0) {
      this.resting = window.setTimeout(() => this.pump(), rest);
      return;
    }
    const size = this.size();
    // One new worker at a time: each first takes a copy of the job, and four copies in one go would hold a frame up.
    if (this.hands.length < Math.min(size, this.hands.filter((hand) => hand.busy).length + this.queue.length)) {
      if (!this.hire()) return;
      if (this.hands.length < size) {
        window.clearTimeout(this.hiring);
        this.hiring = window.setTimeout(() => this.pump(), HIRE_MS);
      }
    }
    this.hands.forEach((hand, at) => {
      if (hand.busy || !hand.armed || this.queue.length === 0 || (at >= size && !this.wide)) return;
      // A worker goes back to the Sheets it has open; the next one in line otherwise.
      const mine = this.queue.findIndex((task) => this.pages.get(task.sheetId)?.worker === at);
      const [task] = this.queue.splice(mine >= 0 && mine < 6 ? mine : 0, 1);
      if (task) this.send(hand, at, task);
    });
  }

  private hire(): boolean {
    try {
      const worker = new Worker(new URL("./set-picture-worker.ts", import.meta.url), { type: "module", name: "set-pictures" });
      const hand: Hand = { worker, plans: new Set(), document: null, serial: -1, art: -1, armed: false, busy: null };
      worker.addEventListener("message", (event: MessageEvent<SetPictureAnswer>) => this.took(hand, event.data));
      worker.addEventListener("error", () => this.broke());
      this.hands.push(hand);
      this.arm(hand, artToShare());
      return true;
    } catch {
      this.broke();
      return false;
    }
  }

  /** Hands the art over a piece at a time, with room for a press between two pieces. The hand draws once it has all. */
  private arm(hand: Hand, pieces: readonly ArtPiece[], at = 0): void {
    const piece = pieces[at];
    if (!piece) {
      hand.armed = true;
      if (at > 0) this.pump();
      return;
    }
    if (!this.hands.includes(hand)) return;
    hand.worker.postMessage({ kind: "art-piece", piece } satisfies SetPictureAsk);
    window.setTimeout(() => this.arm(hand, pieces, at + 1));
  }

  private broke(): void {
    this.works = false;
    this.stopHands();
    this.changed();
  }

  private send(hand: Hand, at: number, task: Task): void {
    const page = this.pages.get(task.sheetId)!;
    const post = (ask: SetPictureAsk): void => hand.worker.postMessage(ask);
    const art = vendorArtGeneration();
    if (hand.art !== art) {
      hand.art = art;
      post({ kind: "art", makers: vendorBundles() });
    }
    if (hand.serial !== this.serial) {
      hand.serial = this.serial;
      const { document, plans } = (this.slim ??= withoutPlans(this.document, this.numbers));
      const fresh = new Map([...plans].filter(([key]) => !hand.plans.has(key)));
      for (const key of fresh.keys()) hand.plans.add(key);
      post({ kind: "job", serial: this.serial, patch: jobPatch(hand.document, document), plans: fresh });
      hand.document = document;
    }
    const base = baseWidth(this.pages.size);
    const has = task.width === base ? page.base : page.sharp.find((picture) => picture.width >= task.width * 0.98);
    const id = this.nextId++;
    hand.busy = { id, task };
    page.worker = at;
    post({ kind: "draw", id, sheetId: task.sheetId, width: task.width, have: has?.mark ?? null, keep: task.width === base });
  }

  private took(hand: Hand, answer: SetPictureAnswer): void {
    if (!hand.busy || answer?.id !== hand.busy.id) return;
    const { task } = hand.busy;
    hand.busy = null;
    const page = this.pages.get(task.sheetId);
    if (this.closed || !page) {
      answer.bitmap?.close();
      if (!this.closed) this.pump();
      return;
    }
    const current = answer.serial === this.serial;
    if (answer.error) {
      if (current) page.failed = true;
      console.warn(`Plot could not draw the picture of ${task.sheetId}: ${answer.error}`);
    } else if (answer.mark) {
      if (current) {
        page.checked = this.serial;
        page.mark = answer.mark;
      }
      if (answer.bitmap) this.keep(page, task, answer.mark, answer.bitmap, answer.file);
    }
    this.changed();
    this.plan();
  }

  private keep(page: Page, task: Task, mark: string, bitmap: ImageBitmap, file: Blob | undefined): void {
    const picture: Picture = { bitmap, width: bitmap.width, mark, seen: ++this.clock };
    // A sharp picture of what the Sheet drew before would hide the new one.
    page.sharp = page.sharp.filter((old) => {
      const stays = old.mark === mark && Math.abs(old.width - picture.width) > 2;
      if (!stays) old.bitmap.close();
      return stays;
    });
    if (task.width === baseWidth(this.pages.size)) {
      page.base?.bitmap.close();
      page.base = picture;
      if (file) void keepPicture(this.key, { sheetId: task.sheetId, mark, file });
    } else {
      page.sharp.push(picture);
      this.trim();
    }
  }

  private trim(): void {
    const all = [...this.pages.values()].flatMap((page) => page.sharp.map((picture) => ({ page, picture })));
    let bytes = all.reduce((sum, { picture }) => sum + picture.width * picture.bitmap.height * 4, 0);
    for (const { page, picture } of all.sort((a, b) => a.picture.seen - b.picture.seen)) {
      if (bytes <= SHARP_BYTES) return;
      bytes -= picture.width * picture.bitmap.height * 4;
      page.sharp = page.sharp.filter((other) => other !== picture);
      picture.bitmap.close();
    }
  }

  private stopHands(): void {
    for (const hand of this.hands) hand.worker.terminate();
    this.hands = [];
    for (const page of this.pages.values()) page.worker = -1;
    if (this.pages.size > 0) void tidyPictures(this.key, new Set(this.pages.keys()));
  }

  destroy(): void {
    this.closed = true;
    window.clearTimeout(this.quiet);
    window.clearTimeout(this.idle);
    window.clearTimeout(this.hiring);
    window.clearTimeout(this.waiting);
    window.clearTimeout(this.resting);
    for (const kind of HIS_MOVES) window.removeEventListener(kind, this.moved, { capture: true });
    this.stopHands();
    for (const page of this.pages.values()) this.drop(page);
    this.pages.clear();
  }
}
