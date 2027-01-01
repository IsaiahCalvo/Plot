import { PDFDocument } from "pdf-lib";
import { mendPages } from "./pdf-page-box.ts";

/**
 * A PDF locked against changes: it opens with no password (every viewer shows it), but its pages are stored
 * scrambled. pdf-lib refuses it, or copies the scrambled pages when told to ignore the lock, so such a plan showed
 * on screen and printed as an empty box. `@cantoo/pdf-lib` (MIT, as Survey uses) can read it. It is big, so it is
 * fetched only for a locked file.
 */

/** The same PDF with no lock on it. Throws when the file needs a password to open. */
export async function unlockedPdfBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const { PDFDocument: Unlocker } = await import("@cantoo/pdf-lib");
  const doc = await Unlocker.load(bytes, { password: "", updateMetadata: false });
  return doc.save({ useObjectStreams: false, updateFieldAppearances: false });
}

async function loadMended(bytes: Uint8Array): Promise<PDFDocument> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  mendPages(doc);
  return doc;
}

/** `PDFDocument.load` for a file someone brought: a locked one opens too, and `bytes` are the ones to keep. */
export async function openBroughtPdf(bytes: Uint8Array): Promise<{ doc: PDFDocument; bytes: Uint8Array }> {
  try {
    return { doc: await loadMended(bytes), bytes };
  } catch (error) {
    // pdf-lib's own error class does not survive its build, so its words are all there is to go by.
    if (!(error instanceof Error && /is encrypted/.test(error.message))) throw error;
    const open = await unlockedPdfBytes(bytes);
    return { doc: await loadMended(open), bytes: open };
  }
}

export async function loadBroughtPdf(bytes: Uint8Array): Promise<PDFDocument> {
  return (await openBroughtPdf(bytes)).doc;
}
