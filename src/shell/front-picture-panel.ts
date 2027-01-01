import { PHOTO_ACCEPT, photoFile } from "./photo-file.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { frontOf } from "../document/front-matter.ts";
import type { TypicalImage } from "../document/typicals.ts";
import { showStatus } from "./contracts.ts";
import { icon } from "./icons.ts";
import { panelAction, ppKit } from "./selection-panel.ts";

/**
 * The cover's picture on its right panel: the site aerial or a photo of the
 * building, under the title stack (Calvary gap 15). Every one of Isaiah's own
 * sets carries an aerial of the site; the command line could set one
 * (`plot front cover-picture`) but the desk could not until now.
 */

type Edit = { action: PlotAction; done: string };

/** A picture wider or taller than this is drawn down before it is saved, so one phone photo does not add 10 MB to the job. */
const MAX_SIDE_PX = 2400;
/** Above this a PNG or JPEG is saved again as a JPEG. */
const KEEP_BYTES = 1_500_000;

/** The files the chooser offers; the bytes are checked again once picked. */
const ACCEPT = ".pdf,application/pdf" + `,${PHOTO_ACCEPT}`;

const edit = (picture: TypicalImage | null, done: string): Edit => ({ action: { type: "editFront", edit: { field: "coverPicture", picture } }, done });

/** The Picture rows: the picker (the button itself, as Attach PDF is) and Remove. */
export function coverPictureHtml(document: PlotDocument): string {
  installPictureFiles();
  const picture = frontOf(document).coverPicture;
  const off = ppKit.canEdit() ? "" : "disabled";
  const words = picture ? "Replace picture" : "Add picture";
  const pick = `<label class="pp-btn fp-attach-file" data-front-cover-picture tabindex="-1">${icon("image", 14)}${words}<input type="file" accept="${ACCEPT}" data-front-cover-file aria-label="${picture ? "Replace the cover's picture" : "Add a site picture or aerial to the cover"}" ${off} /></label>`;
  const drop = picture ? `<button type="button" class="icon-btn fp-move" data-front-cover-drop aria-label="Take the picture off the cover" title="Take the picture off the cover" ${off}>${icon("x", 14)}</button>` : "";
  return `${ppKit.row("Picture", `<div class="fp-cover-picture"${picture ? ` title="${ppKit.esc(picture.source)}"` : ""}>${pick}${drop}</div>`)}<p class="pp-note is-warn fp-attach-why" data-cover-why hidden></p>`;
}

/** Remove the picture. */
export function coverPictureClickAction(target: Element): Edit | null {
  return target.closest("[data-front-cover-drop]") ? edit(null, "The picture is off the cover") : null;
}

const base64Of = (bytes: Uint8Array): string => {
  let out = "";
  for (let at = 0; at < bytes.length; at += 0x8000) out += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(out);
};

/** The picked file as a cover picture, or why not. A very large picture is drawn down and saved as a JPEG. */
export async function coverPictureFromFile(file: File, limits: { readonly maxSidePx: number; readonly keepBytes: number } = { maxSidePx: MAX_SIDE_PX, keepBytes: KEEP_BYTES }): Promise<TypicalImage | string> {
  let bytes = new Uint8Array(await file.arrayBuffer());
  // A PDF (an aerial or site plan saved from the owner's set) gives its first page, as the plan's
  // own picker takes one (real-user audit, Nov 17: a PDF was refused here and placed fine on B01).
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return pdfFirstPage(bytes, file.name.slice(0, 200), limits.maxSidePx);
  const typeOf = (): "image/png" | "image/jpeg" | null => (bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : bytes[0] === 0xff && bytes[1] === 0xd8 ? "image/jpeg" : null);
  if (!typeOf()) {
    // An iPhone's HEIC, a WebP.
    try {
      const photo = await photoFile(file);
      if (photo) bytes = new Uint8Array(await photo.arrayBuffer());
    } catch (error) {
      return error instanceof Error ? error.message : "Plot can't read that picture. Save it again as a PNG or JPEG";
    }
  }
  const mimeType = typeOf();
  if (!mimeType) return "Pick a PNG, JPEG or PDF file";
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes], { type: mimeType }));
  } catch {
    return "Plot can't read that picture. Save it again as a PNG or JPEG";
  }
  const source = file.name.slice(0, 200);
  const side = Math.max(bitmap.width, bitmap.height);
  if (side <= limits.maxSidePx && bytes.length <= limits.keepBytes) {
    const kept: TypicalImage = { kind: "image", mimeType, bytesBase64: base64Of(bytes), widthPx: bitmap.width, heightPx: bitmap.height, source };
    bitmap.close();
    return kept;
  }
  const scale = Math.min(1, limits.maxSidePx / side);
  const canvas = window.document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return "Plot can't read that picture. Save it again as a PNG or JPEG";
  // White under a see-through PNG, as the paper is.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = canvas.toDataURL("image/jpeg", 0.88);
  return { kind: "image", mimeType: "image/jpeg", bytesBase64: data.slice(data.indexOf(",") + 1), widthPx: canvas.width, heightPx: canvas.height, source };
}

/** A PDF's first page, drawn on white and kept as a JPEG no wider than `maxSidePx`. */
async function pdfFirstPage(bytes: Uint8Array, source: string, maxSidePx: number): Promise<TypicalImage | string> {
  const { pdfjs } = await import("../sheet/pdfjs.ts");
  let pdf: Awaited<ReturnType<typeof pdfjs.getDocument>["promise"]> | null = null;
  try {
    pdf = await pdfjs.getDocument({ data: bytes, disableAutoFetch: true, disableStream: true }).promise;
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(4, maxSidePx / Math.max(base.width, base.height)) });
    const canvas = window.document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return "Plot can't read that PDF";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, canvas, viewport }).promise;
    const data = canvas.toDataURL("image/jpeg", 0.88);
    return { kind: "image", mimeType: "image/jpeg", bytesBase64: data.slice(data.indexOf(",") + 1), widthPx: canvas.width, heightPx: canvas.height, source };
  } catch {
    return "Plot can't read that PDF. Save its page as a PNG or JPEG";
  } finally {
    void pdf?.destroy();
  }
}

/** A file he picked or dropped goes on the cover, or `refused` hears why not. */
export async function putCoverPicture(file: File, refused: (why: string) => void = (why) => showStatus.peek()?.(why, "error")): Promise<void> {
  const picture = await coverPictureFromFile(file);
  if (typeof picture === "string") {
    refused(picture);
    return;
  }
  const done = `${file.name} is on the cover`;
  panelAction.peek()?.(edit(picture, done).action, done);
}

/** Take the picture off the cover (the cover's right-click menu). */
export function dropCoverPicture(): void {
  const off = edit(null, "The picture is off the cover");
  panelAction.peek()?.(off.action, off.done);
}

let chooser: HTMLInputElement | null = null;

/**
 * Open the picture chooser now. A double-click on the picture's place on the
 * cover lands here (page-go.ts), and so does the cover's right-click menu.
 * It used to put the keys on the panel's Add picture button and stop there, so
 * a double-click looked like it did nothing (Isaiah, 2026-11-10). A browser
 * opens a file chooser only from inside the press that asks for it, so this is
 * called straight from the double-click, with a file field of its own: the
 * panel's may not be drawn yet.
 */
export function openCoverPictureChooser(): boolean {
  if (typeof window === "undefined" || !ppKit.canEdit()) return false;
  installPictureFiles();
  if (!chooser?.isConnected) {
    chooser = window.document.createElement("input");
    chooser.type = "file";
    chooser.accept = ACCEPT;
    chooser.hidden = true;
    chooser.tabIndex = -1;
    chooser.dataset.frontCoverFile = "";
    chooser.dataset.frontCoverChooser = "";
    chooser.setAttribute("aria-hidden", "true");
    window.document.body.append(chooser);
  }
  chooser.value = "";
  // showPicker sends no click through the page, which a "click outside" handler would take for his.
  try {
    chooser.showPicker();
  } catch {
    chooser.click();
  }
  return true;
}

/** Once: a picked picture goes on the cover, or the row says why not. */
function installPictureFiles(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof window === "undefined" || marks.__plotCoverPictureFiles) return;
  marks.__plotCoverPictureFiles = true;
  window.document.addEventListener("change", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement) || field.dataset.frontCoverFile === undefined) return;
    const picked = field.files?.[0];
    if (!picked) return;
    // The panel's own row says why not; a pick from the cover itself says it in the status line.
    const why = field.closest(".pp-section, .pp-body, [data-rail-window-pop]")?.querySelector<HTMLElement>("[data-cover-why]");
    const refused = why
      ? (words: string): void => {
          why.textContent = words;
          why.hidden = false;
        }
      : undefined;
    void putCoverPicture(picked, refused).then(() => {
      field.value = "";
    });
  });
}
