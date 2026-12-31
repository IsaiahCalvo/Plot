import "../styles/workflow.css";
import { carriedScaleLabel } from "../document/underlay-carry.ts";
import { turnLikeOld } from "../document/turn-plan.ts";
import { turnedPictureBytes } from "./turn-plan-ui.ts";
import type { PageIn } from "../document/pages-in.ts";
import { decodeUnderlayBytes, type PlaceUnderlayInput, type Underlay } from "../document/underlay.ts";
import { icon } from "../shell/icons.ts";
import { pdfjs } from "./pdfjs.ts";
import { measureOfPdfPage } from "./underlay-measure.ts";
import { pdfRenderOptions } from "./underlay-raster.ts";
import { inspectPdfBytes, inspectUnderlayFile } from "./underlay-source.ts";
import { largestFittingScale, printedScaleLabel, printedScalesIn } from "../document/printed-scale.ts";
import { pdfBytesMeasure } from "../document/pdf-measure.ts";
import { bookmarkNames, pageMatches, pageName, titleBlockSheetNumber, type OutlineEntry, type PageName } from "../document/pdf-page-names.ts";

/**
 * Placing a floor plan from a real architect set (workflow audit 6). A PDF
 * with more than one page comes in whole, or the pages he ticks do (KAL-1067),
 * with a thumbnail and the PDF's own page label for each, as Bluebeam's Insert
 * Pages does. A plan that is replaced takes one page.
 * Pages are named from the file's bookmarks, its page labels, or the sheet
 * number in each title block, and a filter box finds E-101 in a 200-page set
 * (Open PDF Studio's page panel; document/pdf-page-names.ts). A
 * replaced plan keeps its Drawing Scale when the new page is the same size;
 * a page of another size asks first.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

type PdfDoc = Awaited<ReturnType<typeof pdfjs.getDocument>["promise"]>;

async function drawThumb(pdf: PdfDoc, pageNumber: number, canvas: HTMLCanvasElement): Promise<void> {
  const page = await pdf.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(300 / base.width, 220 / base.height);
  const viewport = page.getViewport({ scale });
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, canvas, viewport, ...pdfRenderOptions() }).promise;
}

type RawOutline = { title?: string; dest?: unknown; items?: readonly RawOutline[] };

/** The file's bookmarks with the page each points at (0-based), or none. */
async function outlineOf(pdf: PdfDoc): Promise<OutlineEntry[]> {
  const raw = ((await pdf.getOutline().catch(() => null)) ?? []) as readonly RawOutline[];
  const pageOf = async (dest: unknown): Promise<number | null> => {
    try {
      const array = typeof dest === "string" ? await pdf.getDestination(dest) : dest;
      const target = Array.isArray(array) ? array[0] : null;
      if (typeof target === "number") return target;
      return target && typeof target === "object" ? await pdf.getPageIndex(target as Parameters<PdfDoc["getPageIndex"]>[0]) : null;
    } catch {
      return null;
    }
  };
  const walk = async (items: readonly RawOutline[]): Promise<OutlineEntry[]> =>
    Promise.all(items.map(async (item) => ({ title: String(item.title ?? ""), page: await pageOf(item.dest), items: await walk(item.items ?? []) })));
  return walk(raw);
}

type TextRun = { str?: unknown; transform?: unknown; height?: unknown };

/** The sheet number in a page's title block corner, read from its words. */
async function sheetNumberOf(pdf: PdfDoc, pageNumber: number): Promise<string | null> {
  const page = await pdf.getPage(pageNumber);
  const view = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const words = (content.items as readonly TextRun[]).flatMap((item) => {
    if (typeof item.str !== "string" || !Array.isArray(item.transform) || item.transform.length < 6) return [];
    const [x, y] = view.convertToViewportPoint(Number(item.transform[4]), Number(item.transform[5]));
    const height = Number(item.height) || Math.hypot(Number(item.transform[2]), Number(item.transform[3]));
    return [{ text: item.str, x: x!, y: y!, height }];
  });
  return titleBlockSheetNumber(words, view.width, view.height);
}

function cardName(name: PageName): string {
  return name.group ? `${name.name}, ${name.group}` : name.name;
}

/**
 * The bookmark name of the page last picked ("Bell Oaks 2nd Fl"), or null when the page had none.
 * Placing a plan names a Page still on its default title after it (real-user audit, Nov 17).
 */
let pickedTitle: string | null = null;
export function lastPickedPageTitle(): string | null {
  return pickedTitle;
}

type PickInput = { bytes: Uint8Array; fileName: string; pageCount: number };

/** The one page to use. Null when he cancels. */
export async function pickPdfPage(input: PickInput & { title: string; say: string }): Promise<number | null> {
  const picks = await openPagePicker(input, false);
  pickedTitle = picks?.[0]?.bookmarked ? picks[0].title : null;
  return picks?.[0]?.page ?? null;
}

/** A page he picked and the PDF's own name for it, or "" when it has none. */
export type PagePick = { readonly page: number; readonly title: string };

/** The pages to bring in: all of them, or those he ticks. Null when he cancels. */
export async function pickPdfPages(input: PickInput): Promise<PagePick[] | null> {
  const picks = await openPagePicker(input, true);
  pickedTitle = picks?.length === 1 && picks[0]!.bookmarked ? picks[0]!.title : null;
  return picks;
}

/** Every page of a PDF with its name, for a file that comes in whole with nobody asked. */
export async function allPdfPages(bytes: Uint8Array): Promise<PagePick[]> {
  const pdf = await openPdf(bytes);
  try {
    const { names, unnamed } = await pageNames(pdf, pdf.numPages);
    const picks: PagePick[] = [];
    for (let page = 1; page <= pdf.numPages; page += 1) picks.push({ page, title: await ownName(pdf, names, unnamed, page) });
    return picks;
  } finally {
    void pdf.destroy();
  }
}

/** The words on the button that brings pages in: with none ticked it takes them all. */
export function importPagesWords(picked: number, pageCount: number): string {
  const count = picked || pageCount;
  return `Import ${count === pageCount && count > 1 ? "all " : ""}${count} ${count === 1 ? "page" : "pages"}`;
}

const openPdf = (bytes: Uint8Array): Promise<PdfDoc> => pdfjs.getDocument({ data: bytes.slice(), disableAutoFetch: true, disableStream: true }).promise;

async function pageNames(pdf: PdfDoc, pageCount: number): Promise<{ names: PageName[]; marks: Map<number, PageName>; unnamed: Set<number> }> {
  const [labels, outline] = await Promise.all([pdf.getPageLabels().catch(() => null).then((found) => found ?? []), outlineOf(pdf)]);
  const marks = bookmarkNames(outline);
  const names: PageName[] = Array.from({ length: pageCount }, (_, index) => pageName({ page: index, bookmark: marks.get(index), label: labels[index] ?? "" }));
  // A page with no bookmark or label of its own may still print its sheet number.
  const unnamed = new Set(names.flatMap((name, index) => (!marks.has(index) && name.name === `Page ${index + 1}` ? [index] : [])));
  return { names, marks, unnamed };
}

/** The PDF's own name for page `page`, its title block read when nothing else names it. */
async function ownName(pdf: PdfDoc, names: readonly PageName[], unnamed: ReadonlySet<number>, page: number): Promise<string> {
  if (!unnamed.has(page - 1)) return names[page - 1]!.name;
  return (await sheetNumberOf(pdf, page).catch(() => null)) ?? "";
}

async function openPagePicker(input: PickInput & { title?: string; say?: string }, many: boolean): Promise<(PagePick & { bookmarked: boolean })[] | null> {
  const pdf = await openPdf(input.bytes);
  const { names, marks, unnamed } = await pageNames(pdf, input.pageCount);
  document.querySelector("[data-page-picker]")?.remove();
  const host = document.createElement("div");
  host.className = "dialog-backdrop";
  host.dataset.pagePicker = "";
  const cards = names.map((name, index) => {
    const n = index + 1;
    return `<button type="button" class="page-card" data-page="${n}"${many ? ' aria-pressed="false"' : ""} aria-label="${esc(cardName(name))}, page ${n} of ${input.pageCount}" data-tip="${esc(cardName(name))}">
        <span class="page-thumb"><canvas data-page-thumb="${n}" aria-hidden="true"></canvas>${many ? `<span class="page-tick" aria-hidden="true">${icon("check", 14)}</span>` : ""}</span>
        <span class="page-name" data-page-name>${esc(name.name)}</span><span class="page-num num">${n}</span>
      </button>`;
  }).join("");
  const title = many ? "Import pages" : input.title ?? "";
  const say = many ? `${input.fileName} has ${input.pageCount} pages. Import them all, or pick the ones you want. Each one becomes a page here.` : input.say ?? "";
  host.innerHTML = `
    <div class="dialog page-picker" role="dialog" aria-modal="true" aria-labelledby="page-picker-title">
      <div class="dialog-head"><h2 id="page-picker-title">${esc(title)}</h2></div>
      <p class="dialog-sub">${esc(say)}</p>
      <input type="search" class="page-filter" data-page-filter aria-label="Find a page" placeholder="Find a page, like E-101 or power" autocomplete="off" spellcheck="false" />
      <div class="page-grid" role="group" aria-label="Pages">${cards}<p class="page-none" data-page-none hidden>No page matches. Try the sheet number, like E-101.</p></div>
      <div class="dialog-actions">${many ? '<span class="page-count" role="status" data-page-count></span><button type="button" class="secondary" data-page-shown hidden></button>' : ""}<button type="button" class="secondary" data-page-cancel>Cancel</button>${many ? '<button type="button" data-page-import></button>' : ""}</div>
    </div>`;
  document.body.append(host);
  const filter = host.querySelector<HTMLInputElement>("[data-page-filter]")!;
  const shown = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>(".page-card:not([hidden])")];
  const picked = new Set<number>();
  let lastTicked: number | null = null;
  // The foot: how many he ticked, one button for the pages a search left or to untick, and Import.
  const drawFoot = (): void => {
    if (!many) return;
    host.querySelector("[data-page-count]")!.textContent = picked.size ? `${picked.size} of ${input.pageCount} picked` : "";
    host.querySelector("[data-page-import]")!.textContent = importPagesWords(picked.size, input.pageCount);
    const button = host.querySelector<HTMLButtonElement>("[data-page-shown]")!;
    const left = filter.value.trim() ? shown().filter((card) => !picked.has(Number(card.dataset.page))).length : 0;
    button.hidden = !left && !picked.size;
    button.textContent = left ? (left === 1 ? "Pick this 1" : `Pick these ${left}`) : "Clear";
    button.dataset.pageShown = left ? "pick" : "clear";
  };
  const tick = (pages: readonly number[], on: boolean): void => {
    for (const page of pages) {
      if (on) picked.add(page);
      else picked.delete(page);
      host.querySelector(`[data-page="${page}"]`)?.setAttribute("aria-pressed", String(on));
    }
    drawFoot();
  };
  // Sheet numbers are read a page at a time: until the last one is in, no hit is not yet "no page".
  let reading = unnamed.size > 0;
  const applyFilter = (): void => {
    const query = filter.value;
    // The window keeps its height while a search thins the pages out.
    const grid = host.querySelector<HTMLElement>(".page-grid")!;
    grid.style.minHeight ||= `${grid.offsetHeight}px`;
    let any = false;
    for (const card of host.querySelectorAll<HTMLElement>(".page-card")) {
      const index = Number(card.dataset.page) - 1;
      const keep = pageMatches(names[index]!, index, query);
      card.hidden = !keep;
      any ||= keep;
    }
    const none = host.querySelector<HTMLElement>("[data-page-none]")!;
    none.hidden = any;
    none.textContent = reading ? "Still reading the sheet numbers…" : "No page matches. Try the sheet number, like E-101.";
    drawFoot();
  };
  filter.addEventListener("input", applyFilter);
  drawFoot();
  filter.focus();
  let open = true;
  void (async () => {
    for (let n = 1; n <= input.pageCount && open; n += 1) {
      const canvas = host.querySelector<HTMLCanvasElement>(`[data-page-thumb="${n}"]`);
      if (canvas) await drawThumb(pdf, n, canvas).catch(() => undefined);
      if (!open || !unnamed.has(n - 1)) continue;
      const number = await sheetNumberOf(pdf, n).catch(() => null);
      if (!number || !open) continue;
      names[n - 1] = pageName({ page: n - 1, sheetNumber: number });
      unnamed.delete(n - 1);
      const card = host.querySelector<HTMLElement>(`[data-page="${n}"]`);
      if (!card) continue;
      card.querySelector("[data-page-name]")!.textContent = number;
      card.setAttribute("aria-label", `${number}, page ${n} of ${input.pageCount}`);
      card.dataset.tip = number;
      if (filter.value) applyFilter();
    }
    reading = false;
    if (open && filter.value) applyFilter();
  })();
  return new Promise((resolve) => {
    const finish = (pages: readonly number[] | null): void => {
      if (!open) return;
      open = false;
      host.remove();
      void (async () => {
        const picks = pages && await Promise.all(pages.map(async (page) => ({ page, title: await ownName(pdf, names, unnamed, page), bookmarked: marks.has(page - 1) })));
        void pdf.destroy();
        resolve(picks);
      })();
    };
    const importPicked = (): void => finish(picked.size ? [...picked].sort((a, b) => a - b) : names.map((_, index) => index + 1));
    /** A press on a page: the one page, or its tick. With Shift, every page shown from the last one ticked. */
    const press = (page: number, range = false): void => {
      if (!many) {
        finish([page]);
        return;
      }
      const on = !picked.has(page);
      const row = shown().map((card) => Number(card.dataset.page));
      const from = range && lastTicked !== null ? row.indexOf(lastTicked) : -1;
      const to = row.indexOf(page);
      tick(from < 0 ? [page] : row.slice(Math.min(from, to), Math.max(from, to) + 1), from < 0 ? on : true);
      lastTicked = page;
    };
    host.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const card = target?.closest<HTMLElement>("[data-page]");
      const shownButton = target?.closest<HTMLElement>("[data-page-shown]");
      if (card) press(Number(card.dataset.page), event.shiftKey);
      else if (target?.closest("[data-page-import]")) importPicked();
      else if (shownButton) {
        if (shownButton.dataset.pageShown === "pick") tick(shown().map((one) => Number(one.dataset.page)), true);
        else tick([...picked], false);
        // The button may be gone now: the keys stay in the window.
        if (shownButton.hidden) filter.focus();
      } else if ((event.target === host && !picked.size) || target?.closest("[data-page-cancel]")) finish(null);
    });
    host.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish(null);
        return;
      }
      if (event.target === filter) {
        // Enter takes the first page left; the down arrow steps into the pages.
        if (event.key === "Enter") {
          event.preventDefault();
          const first = filter.value.trim() || !many ? shown()[0] : null;
          if (first) press(Number(first.dataset.page));
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          shown()[0]?.focus();
        }
        return;
      }
      const cardsNow = shown();
      const at = cardsNow.indexOf(document.activeElement as HTMLElement);
      const across = cardsNow.filter((card) => card.offsetTop === cardsNow[0]!.offsetTop).length;
      const to = at < 0 ? null : pageStep(event.key, at, cardsNow.length, across);
      if (to !== null) {
        event.preventDefault();
        (to < 0 ? filter : cardsNow[to])?.focus();
      }
    });
  });
}

/**
 * The picked pages, ready to go in (document/pages-in.ts). A page that prints its scale goes at the largest
 * standard scale that fits, as "Place at" offers for one page: nobody answers that question 21 times.
 */
export async function readPdfPages(source: PlaceUnderlayInput, picks: readonly PagePick[], view: { w: number; h: number }, paper: "half" | "arch-d", onPage: (done: number) => void = () => undefined): Promise<PageIn[]> {
  const bytes = decodeUnderlayBytes(source.bytesBase64);
  const pdf = await openPdf(bytes);
  try {
    const pages: PageIn[] = [];
    for (const [index, { page, title }] of picks.entries()) {
      onPage(index + 1);
      const read = await pdf.getPage(page);
      const { width, height } = read.getViewport({ scale: 1 });
      const words = (await read.getTextContent().catch(() => null))?.items.map((item) => ("str" in item ? item.str : "")).join(" ") ?? "";
      const native = printedScalesIn(words)[0] ?? (await pdfBytesMeasure(bytes, page - 1).catch(() => null))?.paperInPerWorldIn;
      const measure = await measureOfPdfPage(read).catch(() => undefined);
      const fit = native ? largestFittingScale({ pageWidthIn: width / 72, pageHeightIn: height / 72, native, view, paper }) : null;
      pages.push({
        ...source,
        title,
        page,
        pageCount: pdf.numPages,
        sourceWidth: width,
        sourceHeight: height,
        // Measured as one plan placed alone is, so the plan looks the same now and the next time the job opens.
        ...(measure ? { ...(measure.look === "photo" ? { tone: "photo" as const } : {}), ...(measure.levels ? { levels: measure.levels } : {}) } : { measured: false }),
        ...(native ? { printed: native } : {}),
        ...(native && fit ? { placeAt: { native, target: fit.paperInPerWorldIn, label: fit.label } } : {}),
      });
      read.cleanup();
    }
    return pages;
  } finally {
    void pdf.destroy();
  }
}

/**
 * The page an arrow key goes to from page `at`, with `across` pages in a row: left and right by one,
 * up and down by a row. Up from the top row is -1, the search box. Null for any other key.
 */
export function pageStep(key: string, at: number, count: number, across: number): number | null {
  const last = count - 1;
  if (key === "ArrowRight") return Math.min(last, at + 1);
  if (key === "ArrowLeft") return Math.max(0, at - 1);
  if (key === "ArrowUp") return at < across ? -1 : at - across;
  // Down from above a short last row lands on its last page.
  if (key === "ArrowDown") return Math.floor(at / across) === Math.floor(last / across) ? at : Math.min(last, at + across);
  return null;
}

/** A page of another size: keep the old Drawing Scale, or fit it and calibrate again. Null cancels. */
export function askKeepScale(label: string): Promise<boolean | null> {
  document.querySelector("[data-keep-scale]")?.remove();
  const host = document.createElement("div");
  host.className = "dialog-backdrop";
  host.dataset.keepScale = "";
  host.innerHTML = `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="keep-scale-title">
      <div class="dialog-head"><h2 id="keep-scale-title">Keep ${esc(label)}?</h2></div>
      <p class="dialog-sub">The new page is a different size from the old one. Keep the Drawing Scale if both pages print at the same scale. If not, fit the page and calibrate it again.</p>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-keep-scale-no>Fit and calibrate</button>
        <button type="button" data-keep-scale-yes>Keep ${esc(label)}</button>
      </div>
    </div>`;
  document.body.append(host);
  host.querySelector<HTMLElement>("[data-keep-scale-yes]")?.focus();
  return new Promise((resolve) => {
    const finish = (value: boolean | null): void => {
      host.remove();
      resolve(value);
    };
    host.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-keep-scale-yes]")) finish(true);
      else if (target?.closest("[data-keep-scale-no]")) finish(false);
      else if (target === host) finish(null);
    });
    host.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish(null);
      }
    });
  });
}

/** The scale notes printed on one PDF page, most common first (paper in per real in). */
async function readPrintedScales(bytes: Uint8Array, pageNumber: number): Promise<number[]> {
  const pdf = await pdfjs.getDocument({ data: bytes.slice(), disableAutoFetch: true, disableStream: true }).promise;
  try {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
    return printedScalesIn(text);
  } finally {
    void pdf.destroy();
  }
}

/** The scales a one-page PDF states: its notes, else the scale it stores for measuring. A walk's plans go on by it. */
export async function pageScaleNotes(pdf: Uint8Array): Promise<readonly number[]> {
  const notes = await readPrintedScales(pdf, 1);
  const stored = notes.length ? undefined : (await pdfBytesMeasure(pdf, 0))?.paperInPerWorldIn;
  return stored ? [stored] : notes;
}

/** Why this scale, on the "Place at …" card. A CAD plan is drawn full size: it has no scale of its own to name. */
export function placeAtScaleWords(input: { printed: string; target: string; cad?: boolean }): string {
  if (!input.cad && input.printed === input.target) return `This plan says it is drawn at ${input.printed}, and it fits the Viewport at that scale. The title block prints it.`;
  const drawn = input.cad ? "This CAD plan is drawn full size." : `This plan says it is drawn at ${input.printed}.`;
  return `${drawn} ${input.target} is the largest standard scale that fits the Viewport, and the title block prints it.`;
}

/**
 * The plan says what scale it was drawn at: offer the largest standard scale
 * that fits the Viewport, instead of an arbitrary fit. True places at scale,
 * false fits the page, null cancels.
 */
export function askPlaceAtScale(input: { printed: string; target: string; cad?: boolean }): Promise<boolean | null> {
  document.querySelector("[data-place-scale]")?.remove();
  const host = document.createElement("div");
  host.className = "dialog-backdrop";
  host.dataset.placeScale = "";
  host.innerHTML = `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="place-scale-title">
      <div class="dialog-head"><h2 id="place-scale-title">Place at ${esc(input.target)}?</h2></div>
      <p class="dialog-sub">${esc(placeAtScaleWords(input))}</p>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-place-scale-no>Fit the page</button>
        <button type="button" data-place-scale-yes>Place at ${esc(input.target)}</button>
      </div>
    </div>`;
  document.body.append(host);
  host.querySelector<HTMLElement>("[data-place-scale-yes]")?.focus();
  return new Promise((resolve) => {
    const finish = (value: boolean | null): void => {
      host.remove();
      resolve(value);
    };
    host.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-place-scale-yes]")) finish(true);
      else if (target?.closest("[data-place-scale-no]")) finish(false);
      else if (target === host) finish(null);
    });
    host.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish(null);
      }
    });
  });
}

/**
 * The file he picked, ready to place: the page he chose, and whether the old
 * scale stays. Null when he canceled one of the questions, and when he picked
 * several pages: `many` has them then.
 */
export async function prepareUnderlay(file: File, current: Underlay | null, view?: { w: number; h: number }, paper: "half" | "arch-d" = "half", cad = false, busy: (words: "Reading" | "Placing" | null) => void = () => undefined, pickedName = "", many?: (source: PlaceUnderlayInput, picks: readonly PagePick[]) => Promise<void>): Promise<PlaceUnderlayInput | null> {
  let source = await inspectUnderlayFile(file);
  pickedTitle = null;
  if ((source.pageCount ?? 1) > 1) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    busy(null);
    const of = { bytes, fileName: pickedName || source.fileName, pageCount: source.pageCount ?? 1 };
    const picks = many ? await pickPdfPages(of) : null;
    if (many && picks && picks.length > 1) {
      await many(source, picks);
      return null;
    }
    const page = many ? picks?.[0]?.page ?? null : await pickPdfPage({ ...of, title: "Which page is the new floor plan?", say: `${of.fileName} has ${of.pageCount} pages. The page you pick takes the place of the plan on this page.` });
    if (page === null) return null;
    busy("Reading");
    if (page !== source.page) {
      source = await inspectPdfBytes({ fileName: source.fileName, mimeType: source.mimeType, bytes, page });
    }
  }
  // The architect's next issue of a plan he turned here comes in turned the same, so his Devices stay in their rooms.
  source = await turnLikeOld(current, source, turnedPictureBytes);
  const carried = current ? carriedScaleLabel(current, { width: source.sourceWidth, height: source.sourceHeight }) : null;
  if (carried && !carried.sameSize) {
    busy(null);
    const keep = await askKeepScale(carried.label);
    if (keep === null) return null;
    busy("Placing");
    source = { ...source, keepScale: keep };
  }
  const pdf = source.mimeType === "application/pdf" || /\.pdf$/i.test(source.fileName);
  // The page's own scale note rides along, so Set scale and Issue can check a typed length against it (bughunt 35).
  // A plan whose scale note is outlined text, or has none, may still store its scale for measuring (pdf-measure.ts).
  const bytes = pdf ? new Uint8Array(await file.arrayBuffer()) : null;
  const native = bytes
    ? ((await readPrintedScales(bytes, source.page ?? 1).catch(() => []))[0] ?? (await pdfBytesMeasure(bytes, (source.page ?? 1) - 1))?.paperInPerWorldIn)
    : undefined;
  if (native) source = { ...source, printed: native };
  if (view && source.keepScale !== true && !(carried && carried.sameSize) && pdf) {
    const fit = native
      ? largestFittingScale({ pageWidthIn: source.sourceWidth / 72, pageHeightIn: source.sourceHeight / 72, native, view, paper })
      : null;
    if (native && fit) {
      busy(null);
      const yes = await askPlaceAtScale({ printed: printedScaleLabel(native), target: fit.label, cad });
      if (yes === null) return null;
      if (yes) source = { ...source, placeAt: { native, target: fit.paperInPerWorldIn, label: fit.label } };
    }
  }
  busy("Placing");
  return source;
}
