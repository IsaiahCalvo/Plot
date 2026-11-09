import type { PlotAction, PlotDocument } from "../document/model.ts";
import { frontOf } from "../document/front-matter.ts";
import type { TypicalImage } from "../document/typicals.ts";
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

const edit = (picture: TypicalImage | null, done: string): Edit => ({ action: { type: "editFront", edit: { field: "coverPicture", picture } }, done });

/** The Picture rows: the picker (the button itself, as Attach PDF is) and Remove. */
export function coverPictureHtml(document: PlotDocument): string {
  installPictureFiles();
  const picture = frontOf(document).coverPicture;
  const off = ppKit.canEdit() ? "" : "disabled";
  const words = picture ? "Replace picture" : "Add picture";
  const pick = `<label class="pp-btn fp-attach-file" data-front-cover-picture tabindex="-1">${icon("image", 14)}${words}<input type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" data-front-cover-file aria-label="${picture ? "Replace the cover's picture" : "Add a site picture or aerial to the cover"}" ${off} /></label>`;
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
export async function coverPictureFromFile(file: File): Promise<TypicalImage | string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mimeType = bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : bytes[0] === 0xff && bytes[1] === 0xd8 ? "image/jpeg" : null;
  if (!mimeType) return "That file is not a PNG or JPEG picture";
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes], { type: mimeType }));
  } catch {
    return "Plot can't read that picture. Save it again as a PNG or JPEG";
  }
  const source = file.name.slice(0, 200);
  const side = Math.max(bitmap.width, bitmap.height);
  if (side <= MAX_SIDE_PX && bytes.length <= KEEP_BYTES) {
    const kept: TypicalImage = { kind: "image", mimeType, bytesBase64: base64Of(bytes), widthPx: bitmap.width, heightPx: bitmap.height, source };
    bitmap.close();
    return kept;
  }
  const scale = Math.min(1, MAX_SIDE_PX / side);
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
    const why = field.closest(".pp-section, .pp-body, [data-rail-window-pop]")?.querySelector<HTMLElement>("[data-cover-why]");
    void coverPictureFromFile(picked).then((picture) => {
      field.value = "";
      if (typeof picture === "string") {
        if (why) {
          why.textContent = picture;
          why.hidden = false;
        }
        return;
      }
      const done = `${picked.name} is on the cover`;
      panelAction.peek()?.(edit(picture, done).action, done);
    });
  });
  // A double-click on the picture's place on the cover lands here (page-go.ts): open the chooser.
  window.document.addEventListener("focusin", (event) => {
    const label = event.target;
    if (label instanceof HTMLElement && label.matches("label[data-front-cover-picture]")) label.querySelector<HTMLInputElement>("input[type=file]")?.focus();
  });
}
