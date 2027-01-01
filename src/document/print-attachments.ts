import { loadBroughtPdf } from "./pdf-unlock.ts";
import { PDFDocument } from "pdf-lib";
import { keepLayers, keepOwnParts, noteLayers } from "./pdf-page-own.ts";
import { appendBookmarks, readPageLabels, writePageLabels } from "./pdf-layers.ts";
import type { Attachment, AttachmentFile } from "./front-matter.ts";
import { decodeUnderlayBytes, encodeUnderlayBytes } from "./underlay.ts";
import { isLoadFailure, plainLoadWords } from "../shell/load-failure.ts";

/**
 * The PDFs he attached to the Drawing List's Attached rows (slice 19). A whole
 * set Issue copies their pages after the last Sheet, at their own size: a
 * maker's cut sheet stays letter size. pdf-lib (MIT) does the copy, as it does
 * for a PDF Underlay. A page range or a draft print never carries them.
 * On a PC the PDF is its own file beside the .plt (attachment-store.ts); the
 * demo site, with no job folder, keeps it inside the job.
 */

/** The biggest PDF an Attached row takes, so a job file stays one a laptop opens. */
export const ATTACHMENT_MAX_BYTES = 25 * 1024 * 1024;

/** Reads a PDF he picked into what the row keeps; a string says why it was refused. */
export async function readAttachmentFile(name: string, bytes: Uint8Array): Promise<AttachmentFile | string> {
  if (bytes.length === 0) return "That file is empty";
  if (bytes.length > ATTACHMENT_MAX_BYTES) return "That PDF is over 25 MB. Attach a smaller copy";
  const head = String.fromCharCode(...bytes.subarray(0, 1024));
  if (!head.includes("%PDF-")) return "That file is not a PDF. Attach a PDF";
  try {
    const doc = await loadBroughtPdf(bytes);
    const pages = doc.getPageCount();
    if (pages < 1) return "That PDF has no pages";
    return { name: name.trim() || "attachment.pdf", bytesBase64: encodeUnderlayBytes(bytes), pages };
  } catch (error) {
    if (error instanceof Error && isLoadFailure(error.message)) return plainLoadWords(error.message);
    return "Plot can't read that PDF. It may be damaged or need a password. Save an unlocked copy and attach that";
  }
}

/** The rows that bring pages to the Issue, in Drawing List order. A PDF missing from the job folder brings none. */
export function attachedFiles(attachments: readonly Attachment[] | undefined): AttachmentFile[] {
  return (attachments ?? []).flatMap((item) => (item.file && item.file.bytesBase64 ? [item.file] : []));
}

/** Rows whose PDF the job names but the job folder no longer has. */
export function missingAttachments(attachments: readonly Attachment[] | undefined): Attachment[] {
  return (attachments ?? []).filter((item) => item.file && !item.file.bytesBase64);
}

/** Pages the attached PDFs add after the Sheets. */
export function attachedPageCount(attachments: readonly Attachment[] | undefined): number {
  return attachedFiles(attachments).reduce((sum, file) => sum + file.pages, 0);
}

/** A PDF with no page yet, for an export of attached pages alone. */
export async function emptyPdf(): Promise<Uint8Array> {
  return (await PDFDocument.create({ updateMetadata: false })).save({ addDefaultPage: false });
}

/**
 * The issued PDF with each attached PDF's pages copied on at the end; a file that will not load is skipped.
 * `keep` picks pages by their place among all the attached pages (0 is the first), for an export of some pages.
 */
export async function appendAttachments(bytes: Uint8Array, attachments: readonly Attachment[] | undefined, keep: (index: number) => boolean = () => true): Promise<Uint8Array> {
  const files = attachedFiles(attachments);
  if (files.length === 0) return bytes;
  const out = await PDFDocument.load(bytes, { updateMetadata: false });
  const labels = readPageLabels(out);
  const marks: { title: string; pageIndex: number }[] = [];
  let before = 0;
  for (const file of files) {
    const first = before;
    before += file.pages;
    try {
      const source = await loadBroughtPdf(decodeUnderlayBytes(file.bytesBase64));
      const picked = source.getPageIndices().filter((index) => keep(first + index));
      if (picked.length < source.getPageCount()) for (const index of picked) keepOwnParts(source, source.getPage(index));
      noteLayers(source);
      const pages = await out.copyPages(source, picked);
      if (pages.length === 0) continue;
      const start = out.getPageCount();
      for (const page of pages) out.addPage(page);
      keepLayers(out);
      // Its pages read "Cut sheet 1", "Cut sheet 2" in a viewer, after the sheet numbers, with one bookmark (pdf-layers.ts).
      const stem = file.name.replace(/\.pdf$/i, "").trim() || "Attached";
      labels.push({ start, prefix: `${stem} `, numbered: true });
      marks.push({ title: stem, pageIndex: start });
    } catch {
      // A damaged copy leaves its row on the list and its pages out; the Sheets still go.
    }
  }
  if (marks.length > 0) {
    writePageLabels(out, labels);
    appendBookmarks(out, marks);
  }
  return out.save({ useObjectStreams: false });
}
