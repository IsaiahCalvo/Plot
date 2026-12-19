import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { safeAttachmentName, type Attachment, type FrontMatter } from "./front-matter.ts";
import { ATTACHMENT_MAX_BYTES } from "./print-attachments.ts";
import { decodeUnderlayBytes, encodeUnderlayBytes } from "./underlay.ts";
import type { PlotDocument } from "./model.ts";

/**
 * The Drawing List's attached PDFs live as their own files in the job folder,
 * beside the .plt (slice 19 leftover): the job file names each one and keeps
 * no copy, so a 25 MB cut sheet never rides inside every save. A save writes
 * a PDF the folder does not have yet (an old job's copy moves out on its
 * first save); a file already there with other bytes is never written over,
 * the new one takes a free name ("Cut sheets (2).pdf"). Plot never deletes
 * one: another job in the folder may name it. Opening reads each named PDF
 * back; one that is gone or over 25 MB comes back empty and prints nothing.
 */

function sameBytes(file: string, bytes: Uint8Array): boolean {
  try {
    if (statSync(file).size !== bytes.length) return false;
    return readFileSync(file).equals(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  } catch {
    return false;
  }
}

/** A name in `folder` that is free or already holds these bytes. */
function placeFor(folder: string, wanted: string, bytes: Uint8Array): { name: string; write: boolean } {
  const ext = path.extname(wanted);
  const stem = wanted.slice(0, wanted.length - ext.length);
  for (let n = 1; ; n += 1) {
    const name = n === 1 ? wanted : `${stem} (${n})${ext}`;
    const file = path.join(folder, name);
    if (!existsSync(file)) return { name, write: true };
    if (sameBytes(file, bytes)) return { name, write: false };
  }
}

function withAttachments(document: PlotDocument, attachments: readonly Attachment[]): PlotDocument {
  const front = (document as { front?: FrontMatter }).front!;
  return { ...document, front: { ...front, attachments } } as PlotDocument;
}

const attachmentsOfJob = (document: PlotDocument): readonly Attachment[] => (document as { front?: FrontMatter }).front?.attachments ?? [];

/** The job as the .plt keeps it: each attached PDF written beside it and named, no bytes inside. */
export function attachmentsOut(document: PlotDocument, folder: string): PlotDocument {
  const list = attachmentsOfJob(document);
  if (!list.some((item) => item.file?.bytesBase64)) return document;
  const next = list.map((item): Attachment => {
    const file = item.file;
    if (!file || !file.bytesBase64) return item;
    const named = file.fileName && existsSync(path.join(folder, file.fileName));
    // A named file already on disk stays as it is: Plot does not write over a PDF in his folder.
    if (named) return { ...item, file: { ...file, bytesBase64: "" } };
    const bytes = decodeUnderlayBytes(file.bytesBase64);
    const place = placeFor(folder, safeAttachmentName(file.fileName || file.name) || "Attachment.pdf", bytes);
    if (place.write) {
      const temp = path.join(folder, `.${place.name}.writing`);
      writeFileSync(temp, bytes);
      renameSync(temp, path.join(folder, place.name));
    }
    return { ...item, file: { ...file, bytesBase64: "", fileName: place.name } };
  });
  return withAttachments(document, next);
}

/** The job as the desk and Issue use it: each named PDF read back from beside the .plt. */
export function attachmentsIn(document: PlotDocument, folder: string): PlotDocument {
  const list = attachmentsOfJob(document);
  if (!list.some((item) => item.file?.fileName && !item.file.bytesBase64)) return document;
  const next = list.map((item): Attachment => {
    const file = item.file;
    if (!file?.fileName || file.bytesBase64) return item;
    const where = path.join(folder, file.fileName);
    try {
      if (statSync(where).size > ATTACHMENT_MAX_BYTES) return item;
      return { ...item, file: { ...file, bytesBase64: encodeUnderlayBytes(new Uint8Array(readFileSync(where))) } };
    } catch {
      return item;
    }
  });
  return withAttachments(document, next);
}
