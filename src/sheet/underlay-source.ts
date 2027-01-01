import { classifyUnderlay, encodeUnderlayBytes, type PlaceUnderlayInput } from "../document/underlay.ts";
import { unlockedPdfBytes } from "../document/pdf-unlock.ts";
import { isLoadFailure, plainLoadWords } from "../shell/load-failure.ts";
import { forgetPdfReaderFailure, pdfjs } from "./pdfjs.ts";
import { suggestUnderlayTone } from "../document/underlay-display.ts";

export async function inspectUnderlayFile(file: File): Promise<PlaceUnderlayInput> {
  if (file.size === 0) {
    throw new Error("That file is empty");
  }
  const kind = classifyUnderlay({ fileName: file.name, mimeType: file.type });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length === 0) {
    throw new Error("That file is empty");
  }
  if (kind === "pdf") {
    return inspectPdfBytes({ fileName: file.name, mimeType: file.type || "application/pdf", bytes, page: 1 });
  }
  return inspectImageBytes({ fileName: file.name, mimeType: file.type || "application/octet-stream", bytes });
}

export async function inspectPdfBytes(input: {
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  page: number;
}): Promise<PlaceUnderlayInput> {
  try {
    const data = input.bytes.slice();
    const task = pdfjs.getDocument({ data, disableAutoFetch: true, disableStream: true });
    try {
      const pdf = await task.promise;
      const pageNumber = Math.min(input.page, Math.max(1, pdf.numPages));
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      // Locked against changes: keep an unlocked copy, so every export can read the plan too.
      const bytesBase64 = encodeUnderlayBytes((await isLocked(pdf)) ? await unlockedPdfBytes(input.bytes) : input.bytes);
      return {
        fileName: input.fileName,
        mimeType: input.mimeType,
        bytesBase64,
        page: pageNumber,
        pageCount: pdf.numPages,
        sourceWidth: viewport.width,
        sourceHeight: viewport.height,
      };
    } finally {
      await task.destroy().catch(() => undefined);
    }
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException") {
      throw new Error("This PDF is password-protected. Save an unlocked copy and place it again.");
    }
    if (error instanceof Error && isLoadFailure(error.message)) {
      // Plot's own reader did not load. His PDF is fine.
      forgetPdfReaderFailure();
      throw new Error(plainLoadWords(error.message));
    }
    throw new Error(error instanceof Error && error.message.startsWith("That ") ? error.message : "Plot can't read that PDF. It may be damaged. Open it in a PDF viewer, save it again, and try that copy.");
  }
}

async function isLocked(pdf: { getMetadata(): Promise<{ info: object }> }): Promise<boolean> {
  const { info } = await pdf.getMetadata();
  return Boolean((info as { EncryptFilterName?: string | null }).EncryptFilterName);
}

export async function inspectImageBytes(input: {
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}): Promise<PlaceUnderlayInput> {
  const mime = input.mimeType || "application/octet-stream";
  const copy = new Uint8Array(input.bytes.byteLength);
  copy.set(input.bytes);
  const blob = new Blob([copy], { type: mime });
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob);
      const width = bitmap.width;
      const height = bitmap.height;
      const tone = suggestUnderlayTone("image", samplePixels(bitmap));
      bitmap.close();
      if (width <= 0 || height <= 0) {
        throw new Error("Plot can't read that image");
      }
      return {
        fileName: input.fileName,
        mimeType: mime,
        bytesBase64: encodeUnderlayBytes(input.bytes),
        page: 1,
        sourceWidth: width,
        sourceHeight: height,
        tone,
      };
    } catch (error) {
      if (error instanceof Error && error.message === "Plot can't read that image") {
        throw error;
      }
    }
  }
  const size = await imageSizeFromElement(blob);
  return {
    fileName: input.fileName,
    mimeType: mime,
    bytesBase64: encodeUnderlayBytes(input.bytes),
    page: 1,
    sourceWidth: size.width,
    sourceHeight: size.height,
  };
}

/**
 * A 48 px thumbnail's pixels, so a scanned plan starts Faded and a photo starts
 * in Color. Undefined where no canvas is available; the tone then goes by kind.
 */
function samplePixels(bitmap: ImageBitmap): Uint8ClampedArray | undefined {
  try {
    const side = 48;
    const canvas = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(side, side) : null;
    const context = canvas?.getContext("2d");
    if (!context) {
      return undefined;
    }
    context.drawImage(bitmap, 0, 0, side, side);
    return context.getImageData(0, 0, side, side).data;
  } catch {
    return undefined;
  }
}

function imageSizeFromElement(blob: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (image.naturalWidth <= 0 || image.naturalHeight <= 0) {
        reject(new Error("Plot can't read that image"));
        return;
      }
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Plot can't read that image"));
    };
    image.src = url;
  });
}
