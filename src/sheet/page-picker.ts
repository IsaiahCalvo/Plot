import "../styles/workflow.css";
import { carriedScaleLabel } from "../document/underlay-carry.ts";
import type { PlaceUnderlayInput, Underlay } from "../document/underlay.ts";
import { pdfjs } from "./pdfjs.ts";
import { pdfRenderOptions } from "./underlay-raster.ts";
import { inspectPdfBytes, inspectUnderlayFile } from "./underlay-source.ts";

/**
 * Placing a floor plan from a real architect set (workflow audit 6). A PDF
 * with more than one page asks which page, with a thumbnail and the PDF's own
 * page label for each, as Bluebeam's Insert Pages and Rayon's Import do. A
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

/** Which page of a many-page PDF. Null when he cancels. */
export async function pickPdfPage(input: { bytes: Uint8Array; fileName: string; pageCount: number }): Promise<number | null> {
  const pdf = await pdfjs.getDocument({ data: input.bytes.slice(), disableAutoFetch: true, disableStream: true }).promise;
  const labels = (await pdf.getPageLabels().catch(() => null)) ?? [];
  document.querySelector("[data-page-picker]")?.remove();
  const host = document.createElement("div");
  host.className = "dialog-backdrop";
  host.dataset.pagePicker = "";
  const cards = Array.from({ length: input.pageCount }, (_, index) => {
    const n = index + 1;
    const label = labels[index]?.trim();
    const name = label && label !== String(n) ? label : `Page ${n}`;
    return `<button type="button" class="page-card" data-page="${n}" aria-label="${esc(name)}, page ${n} of ${input.pageCount}">
        <span class="page-thumb"><canvas data-page-thumb="${n}" aria-hidden="true"></canvas></span>
        <span class="page-name">${esc(name)}</span>${label && label !== String(n) ? `<span class="page-num num">${n}</span>` : ""}
      </button>`;
  }).join("");
  host.innerHTML = `
    <div class="dialog page-picker" role="dialog" aria-modal="true" aria-labelledby="page-picker-title">
      <div class="dialog-head"><h2 id="page-picker-title">Place which page?</h2></div>
      <p class="dialog-sub">${esc(input.fileName)} has ${input.pageCount} pages. Click the floor plan to place it.</p>
      <div class="page-grid" role="listbox" aria-label="Pages">${cards}</div>
      <div class="dialog-actions"><button type="button" class="secondary" data-page-cancel>Cancel</button></div>
    </div>`;
  document.body.append(host);
  host.querySelector<HTMLElement>(".page-card")?.focus();
  let open = true;
  void (async () => {
    for (let n = 1; n <= input.pageCount && open; n += 1) {
      const canvas = host.querySelector<HTMLCanvasElement>(`[data-page-thumb="${n}"]`);
      if (canvas) await drawThumb(pdf, n, canvas).catch(() => undefined);
    }
  })();
  return new Promise((resolve) => {
    const finish = (page: number | null): void => {
      if (!open) return;
      open = false;
      host.remove();
      void pdf.destroy();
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
      const cardsNow = [...host.querySelectorAll<HTMLElement>(".page-card")];
      const at = cardsNow.indexOf(document.activeElement as HTMLElement);
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (step && at >= 0) {
        event.preventDefault();
        cardsNow[Math.max(0, Math.min(cardsNow.length - 1, at + step))]?.focus();
      }
    });
  });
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
      <p class="dialog-sub">The new page is a different size from the old one. Keep the Drawing Scale when both pages print at the same scale; otherwise fit the page and calibrate it again.</p>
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

/**
 * The file he picked, ready to place: the page he chose, and whether the old
 * scale stays. Null when he cancelled one of the questions.
 */
export async function prepareUnderlay(file: File, current: Underlay | null): Promise<PlaceUnderlayInput | null> {
  let source = await inspectUnderlayFile(file);
  if ((source.pageCount ?? 1) > 1) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const page = await pickPdfPage({ bytes, fileName: source.fileName, pageCount: source.pageCount ?? 1 });
    if (page === null) return null;
    if (page !== source.page) {
      source = await inspectPdfBytes({ fileName: source.fileName, mimeType: source.mimeType, bytes, page });
    }
  }
  const carried = current ? carriedScaleLabel(current, { width: source.sourceWidth, height: source.sourceHeight }) : null;
  if (carried && !carried.sameSize) {
    const keep = await askKeepScale(carried.label);
    if (keep === null) return null;
    source = { ...source, keepScale: keep };
  }
  return source;
}
