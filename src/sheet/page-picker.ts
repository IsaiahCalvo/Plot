import "../styles/workflow.css";
import { carriedScaleLabel } from "../document/underlay-carry.ts";
import { turnLikeOld } from "../document/turn-plan.ts";
import { turnedPictureBytes } from "./turn-plan-ui.ts";
import type { PlaceUnderlayInput, Underlay } from "../document/underlay.ts";
import { pdfjs } from "./pdfjs.ts";
import { pdfRenderOptions } from "./underlay-raster.ts";
import { inspectPdfBytes, inspectUnderlayFile } from "./underlay-source.ts";
import { largestFittingScale, printedScaleLabel, printedScalesIn } from "../document/printed-scale.ts";
import { pdfBytesMeasure } from "../document/pdf-measure.ts";
import { bookmarkNames, pageMatches, pageName, titleBlockSheetNumber, type OutlineEntry, type PageName } from "../document/pdf-page-names.ts";

/**
 * Placing a floor plan from a real architect set (workflow audit 6). A PDF
 * with more than one page asks which page, with a thumbnail and the PDF's own
 * page label for each, as Bluebeam's Insert Pages and Rayon's Import do.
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

/** Which page of a many-page PDF. Null when he cancels. */
export async function pickPdfPage(input: { bytes: Uint8Array; fileName: string; pageCount: number }): Promise<number | null> {
  const pdf = await pdfjs.getDocument({ data: input.bytes.slice(), disableAutoFetch: true, disableStream: true }).promise;
  const [labels, outline] = await Promise.all([pdf.getPageLabels().catch(() => null).then((found) => found ?? []), outlineOf(pdf)]);
  const marks = bookmarkNames(outline);
  const names: PageName[] = Array.from({ length: input.pageCount }, (_, index) => pageName({ page: index, bookmark: marks.get(index), label: labels[index] ?? "" }));
  // A page with no bookmark or label of its own may still print its sheet number.
  const unnamed = (index: number): boolean => !marks.has(index) && names[index]!.name === `Page ${index + 1}`;
  document.querySelector("[data-page-picker]")?.remove();
  const host = document.createElement("div");
  host.className = "dialog-backdrop";
  host.dataset.pagePicker = "";
  const cards = names.map((name, index) => {
    const n = index + 1;
    return `<button type="button" class="page-card" data-page="${n}" aria-label="${esc(cardName(name))}, page ${n} of ${input.pageCount}" data-tip="${esc(cardName(name))}">
        <span class="page-thumb"><canvas data-page-thumb="${n}" aria-hidden="true"></canvas></span>
        <span class="page-name" data-page-name>${esc(name.name)}</span><span class="page-num num">${n}</span>
      </button>`;
  }).join("");
  host.innerHTML = `
    <div class="dialog page-picker" role="dialog" aria-modal="true" aria-labelledby="page-picker-title">
      <div class="dialog-head"><h2 id="page-picker-title">Place which page?</h2></div>
      <p class="dialog-sub">${esc(input.fileName)} has ${input.pageCount} pages. Pick the one to place.</p>
      <input type="search" class="page-filter" data-page-filter aria-label="Find a page" placeholder="Find a page, like E-101 or power" autocomplete="off" spellcheck="false" />
      <div class="page-grid" role="listbox" aria-label="Pages">${cards}<p class="page-none" data-page-none hidden>No page matches. Try the sheet number, like E-101.</p></div>
      <div class="dialog-actions"><button type="button" class="secondary" data-page-cancel>Cancel</button></div>
    </div>`;
  document.body.append(host);
  const filter = host.querySelector<HTMLInputElement>("[data-page-filter]")!;
  const shown = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>(".page-card:not([hidden])")];
  // Sheet numbers are read a page at a time: until the last one is in, no hit is not yet "no page".
  let reading = names.some((_, index) => unnamed(index));
  const applyFilter = (): void => {
    const query = filter.value;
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
  };
  filter.addEventListener("input", applyFilter);
  filter.focus();
  let open = true;
  void (async () => {
    for (let n = 1; n <= input.pageCount && open; n += 1) {
      const canvas = host.querySelector<HTMLCanvasElement>(`[data-page-thumb="${n}"]`);
      if (canvas) await drawThumb(pdf, n, canvas).catch(() => undefined);
      if (!open || !unnamed(n - 1)) continue;
      const number = await sheetNumberOf(pdf, n).catch(() => null);
      if (!number || !open) continue;
      names[n - 1] = pageName({ page: n - 1, sheetNumber: number });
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
    const finish = (page: number | null): void => {
      if (!open) return;
      open = false;
      host.remove();
      void pdf.destroy();
      pickedTitle = page !== null && marks.has(page - 1) ? names[page - 1]!.name : null;
      resolve(page);
    };
    host.addEventListener("click", (event) => {
      const card = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-page]") : null;
      if (card) finish(Number(card.dataset.page));
      else if (event.target === host || (event.target instanceof Element && event.target.closest("[data-page-cancel]"))) finish(null);
    });
    host.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish(null);
        return;
      }
      if (event.target === filter) {
        // Enter places the first page left; the down arrow steps into the pages.
        if (event.key === "Enter") {
          event.preventDefault();
          const first = shown()[0];
          if (first) finish(Number(first.dataset.page));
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
 * scale stays. Null when he canceled one of the questions.
 */
export async function prepareUnderlay(file: File, current: Underlay | null, view?: { w: number; h: number }, paper: "half" | "arch-d" = "half", cad = false, busy: (words: "Reading" | "Placing" | null) => void = () => undefined, pickedName = ""): Promise<PlaceUnderlayInput | null> {
  let source = await inspectUnderlayFile(file);
  pickedTitle = null;
  if ((source.pageCount ?? 1) > 1) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    busy(null);
    const page = await pickPdfPage({ bytes, fileName: pickedName || source.fileName, pageCount: source.pageCount ?? 1 });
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
