import { photoFile } from "../shell/photo-file.ts";
import type { TypicalImage } from "../document/typicals.ts";

/** pdf.js loads only when he picks a PDF, so the panel costs nothing until then (and Node tests never load it). */
async function pdfKit() {
  const [{ pdfjs }, { pickPdfPage }, { pdfRenderOptions }] = await Promise.all([import("./pdfjs.ts"), import("./page-picker.ts"), import("./underlay-raster.ts")]);
  return { pdfjs, pickPdfPage, pdfRenderOptions };
}

/**
 * A Typical's interim picture: a PNG or JPG, or a crop of a PDF page (a
 * Schneider or EDC detail). Pictures are stored as JPEG, their long side at
 * most 1600 px, which is sharp on an Arch D column and keeps the PLT small.
 * A PDF page opens the crop dialog: drag a box round the detail, or use the
 * whole page (the keyboard's way through).
 */

const MAX_SIDE = 1600;

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function toImage(canvas: HTMLCanvasElement, crop: { x: number; y: number; w: number; h: number }, source: string): TypicalImage {
  const scale = Math.min(1, MAX_SIDE / Math.max(crop.w, crop.h));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(crop.w * scale));
  out.height = Math.max(1, Math.round(crop.h * scale));
  const context = out.getContext("2d", { alpha: false })!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, out.width, out.height);
  context.drawImage(canvas, crop.x, crop.y, crop.w, crop.h, 0, 0, out.width, out.height);
  const url = out.toDataURL("image/jpeg", 0.8);
  return { kind: "image", mimeType: "image/jpeg", bytesBase64: url.slice(url.indexOf(",") + 1), widthPx: out.width, heightPx: out.height, source };
}

async function imageCanvas(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function pdfCanvas(bytes: Uint8Array, pageNumber: number): Promise<HTMLCanvasElement> {
  const { pdfjs, pdfRenderOptions } = await pdfKit();
  const pdf = await pdfjs.getDocument({ data: bytes.slice(), disableAutoFetch: true, disableStream: true }).promise;
  try {
    const page = await pdf.getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(4, 3000 / Math.max(base.width, base.height)) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const context = canvas.getContext("2d", { alpha: false })!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: context, canvas, viewport, ...pdfRenderOptions() }).promise;
    return canvas;
  } finally {
    void pdf.destroy();
  }
}

/** The picture he picked, ready for the Typical; null when he cancels. Throws with a plain reason. */
export async function readTypicalPicture(file: File): Promise<TypicalImage | null> {
  const name = file.name;
  if (/\.pdf$/i.test(name) || file.type === "application/pdf") {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { pdfjs, pickPdfPage } = await pdfKit();
    const pdf = await pdfjs.getDocument({ data: bytes.slice(), disableAutoFetch: true, disableStream: true }).promise;
    const pageCount = pdf.numPages;
    void pdf.destroy();
    const pageNumber = pageCount > 1 ? await pickPdfPage({ bytes, fileName: name, pageCount, title: "Which page has the detail?", say: `${name} has ${pageCount} pages. Pick the one with the detail. You can crop it next.` }) : 1;
    if (!pageNumber) return null;
    const canvas = await pdfCanvas(bytes, pageNumber);
    const crop = await askCrop(canvas, `${name}, page ${pageNumber}`);
    return crop ? toImage(canvas, crop, `${name} p.${pageNumber}`) : null;
  }
  const photo = await photoFile(file);
  if (!photo) throw new Error("Pick a PNG, a JPG or a PDF");
  const canvas = await imageCanvas(photo);
  return toImage(canvas, { x: 0, y: 0, w: canvas.width, h: canvas.height }, name);
}

type Crop = { x: number; y: number; w: number; h: number };

/** Drag a box round the detail on the page. Whole page, Use crop, or Cancel (Esc). */
function askCrop(canvas: HTMLCanvasElement, label: string): Promise<Crop | null> {
  document.querySelector("[data-ty-crop]")?.remove();
  const host = document.createElement("div");
  host.className = "dialog-backdrop";
  host.dataset.tyCrop = "";
  host.innerHTML = `
    <div class="dialog ty-crop" role="dialog" aria-modal="true" aria-labelledby="ty-crop-title">
      <div class="dialog-head"><h2 id="ty-crop-title">Crop the detail</h2></div>
      <p class="dialog-sub">${esc(label)}. Drag a box round the detail, or use the whole page.</p>
      <div class="ty-crop-stage" data-ty-crop-stage><img alt="${esc(label)}" draggable="false" /><span class="ty-crop-box" hidden></span></div>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-ty-crop-cancel>Cancel</button>
        <button type="button" class="secondary" data-ty-crop-whole>Whole page</button>
        <button type="button" data-ty-crop-use disabled>Use crop</button>
      </div>
    </div>`;
  const img = host.querySelector("img")!;
  img.src = canvas.toDataURL("image/png");
  document.body.append(host);
  host.querySelector<HTMLElement>("[data-ty-crop-whole]")?.focus();
  const stage = host.querySelector<HTMLElement>("[data-ty-crop-stage]")!;
  const box = host.querySelector<HTMLElement>(".ty-crop-box")!;
  const use = host.querySelector<HTMLButtonElement>("[data-ty-crop-use]")!;
  let start: { x: number; y: number } | null = null;
  let crop: Crop | null = null;
  const local = (event: PointerEvent): { x: number; y: number } => {
    const r = img.getBoundingClientRect();
    return { x: Math.min(Math.max(event.clientX - r.left, 0), r.width), y: Math.min(Math.max(event.clientY - r.top, 0), r.height) };
  };
  stage.addEventListener("pointerdown", (event) => {
    start = local(event);
    stage.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  stage.addEventListener("pointermove", (event) => {
    if (!start) return;
    const at = local(event);
    const left = Math.min(start.x, at.x);
    const top = Math.min(start.y, at.y);
    const w = Math.abs(at.x - start.x);
    const h = Math.abs(at.y - start.y);
    const offset = { x: img.offsetLeft, y: img.offsetTop };
    box.hidden = false;
    box.style.cssText = `left:${offset.x + left}px;top:${offset.y + top}px;width:${w}px;height:${h}px`;
    const k = canvas.width / img.getBoundingClientRect().width;
    crop = w > 4 && h > 4 ? { x: left * k, y: top * k, w: w * k, h: h * k } : null;
    use.disabled = crop === null;
  });
  stage.addEventListener("pointerup", () => {
    start = null;
  });
  return new Promise((resolve) => {
    const finish = (value: Crop | null): void => {
      host.remove();
      resolve(value);
    };
    host.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-ty-crop-use]") && crop) finish(crop);
      else if (target?.closest("[data-ty-crop-whole]")) finish({ x: 0, y: 0, w: canvas.width, h: canvas.height });
      else if (target?.closest("[data-ty-crop-cancel]") || target === host) finish(null);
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
