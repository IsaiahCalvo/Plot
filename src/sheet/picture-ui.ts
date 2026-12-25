import { encodeUnderlayBytes } from "../document/underlay.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { editDesk, say, send, setPicks } from "./edit-command.ts";

/**
 * The desk's Place Picture (document/draw.ts drawPictureOn), AutoCAD's
 * IMAGEATTACH and Visio's Insert Picture: a JPEG or PNG goes on the Sheet in
 * the middle of the Viewport, a third of its width, in its own shape. It then
 * comes picked, and moves and sizes like any Shape. For a photo key (Englewood 14), call out the
 * camera's tag on it with a Callout.
 */

const PICTURE_SHARE = 1 / 3;

function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png";
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener("cancel", () => resolve(null), { once: true });
    input.click();
  });
}

async function pixelSize(file: File): Promise<{ width: number; height: number } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size.width > 0 && size.height > 0 ? size : null;
  } catch {
    return null;
  }
}

/** Place a picked photo on the Sheet. */
export async function placePicture(file?: File | null): Promise<void> {
  const d = editDesk();
  if (!d) return;
  const picked = file ?? (await pickFile());
  if (!picked) return;
  const mimeType = picked.type === "image/png" ? "image/png" : picked.type === "image/jpeg" || picked.type === "image/jpg" ? "image/jpeg" : null;
  if (!mimeType) {
    say("Place a JPEG or a PNG. Save the photo as one first.");
    return;
  }
  const size = await pixelSize(picked);
  if (!size) {
    say("Plot can't read that picture.");
    return;
  }
  const view = viewportBoxInches(d.sheet);
  const w = view.w * PICTURE_SHARE;
  const h = Math.min(view.h * 0.8, (w * size.height) / size.width);
  const width = (h * size.width) / size.height;
  const a = { xIn: (view.w - width) / 2, yIn: (view.h - h) / 2 };
  const bytesBase64 = encodeUnderlayBytes(new Uint8Array(await picked.arrayBuffer()));
  const id = crypto.randomUUID();
  const placed = send({ type: "drawPicture", sheetId: d.sheet.id, a, b: { xIn: a.xIn + width, yIn: a.yIn + h }, mimeType, bytesBase64, widthPx: size.width, heightPx: size.height, id }, "Picture", true);
  // It lands over the plan, so it comes picked, as Visio and Rayon leave an inserted picture: drag it, size it or Delete it at once.
  if (placed) setPicks([{ kind: "shape", id }]);
}

let installed = false;

export function installPlacePicture(): void {
  if (installed) return;
  installed = true;
  registerCommand({
    id: "place-picture",
    label: "Image",
    icon: "image",
    alias: "IMAGEATTACH",
    words: "picture photo image insert attach jpeg png photo key camera view mounting spot",
    run: () => void placePicture(),
    enabled: () => editDesk() !== null,
  });
  // The Insert group's Image button (shell/tool-bar.ts): the dock is painted again often, so listen once on the page.
  if (typeof document !== "undefined") {
    document.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("[data-place-picture]")) void placePicture();
    });
  }
}
