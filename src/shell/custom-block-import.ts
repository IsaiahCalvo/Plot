import { parseCustomArt, SYMBOL_IMAGE_PIXELS, type CustomArt } from "../document/custom-symbol.ts";
import { IMAGE_EXTENSIONS, normalizePlanImage } from "../document/image-normalize.ts";
import type { PlotAction } from "../document/model.ts";
import { visioStencilBlocks } from "../document/visio-stencil-import.ts";

export const BLOCK_FILE_ACCEPT = ".vssx,.vsx,.dxf,.dwg,.svg";
export const BLOCK_IMAGE_ACCEPT = IMAGE_EXTENSIONS.map((extension) => `.${extension}`).join(",");

export function customBlock(name: string, customArt: CustomArt, category = "Custom Blocks"): PlotAction {
  return { type: "addBlock", name, category, figure: "equipment", prefix: "EQ", customArt };
}

export async function importBlockFile(file: File, picks: readonly string[] = [], category?: string, existingNames: readonly string[] = []): Promise<PlotAction[]> {
  if (!file.size || file.size > 64 * 1024 * 1024) throw new Error("Choose a nonempty block file under 64 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.(vssx|vsx)$/i.test(file.name)) return visioStencilBlocks(bytes, file.name, picks, category, existingNames);
  const { cadBlocks } = await import("../document/cad-block-import.ts");
  const source = await cadBlocks(file.name, bytes);
  const names = picks.length ? [...new Set(picks)] : source.names;
  if (!names.length) throw new Error("The file has no named blocks.");
  return names.map((name) => customBlock(name, source.art(name), category ?? "Imported CAD"));
}

export async function imageBlock(file: File, name: string, category?: string): Promise<PlotAction> {
  const normalized = await normalizePlanImage(file);
  const image = new Image();
  const url = URL.createObjectURL(normalized);
  try {
    image.src = url;
    await image.decode();
    const scale = Math.min(1, SYMBOL_IMAGE_PIXELS / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return customBlock(name, parseCustomArt({
      kind: "image", dataUri: canvas.toDataURL("image/jpeg", 0.9), width: canvas.width, height: canvas.height,
    }), category);
  } finally {
    URL.revokeObjectURL(url);
  }
}
