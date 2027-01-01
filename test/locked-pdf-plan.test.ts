import { PDFDocument as Locker } from "@cantoo/pdf-lib";
import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { appendAttachments, emptyPdf, readAttachmentFile } from "../src/document/print-attachments.ts";
import { openBroughtPdf, unlockedPdfBytes } from "../src/document/pdf-unlock.ts";
import { loadPdfUnderlay } from "../src/document/print-underlay-pdf.ts";
import { encodeUnderlayBytes, type Underlay } from "../src/document/underlay.ts";

/** A one-page PDF locked against changes. With `userPassword` it needs a password just to open. */
async function lockedPdf(userPassword = ""): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 300]);
  page.drawText("ROOM 101", { x: 40, y: 150, size: 24, font: await doc.embedFont(StandardFonts.Helvetica) });
  const locker = await Locker.load(await doc.save({ useObjectStreams: false }));
  locker.encrypt({ ownerPassword: "owner", userPassword, permissions: { modifying: false } });
  return locker.save({ useObjectStreams: false });
}

/** The first page's drawing orders, unpacked. */
async function words(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes);
  const held = doc.getPage(0).node.Contents();
  const streams = held instanceof PDFArray ? held.asArray().map((ref) => doc.context.lookup(ref)) : [held];
  return streams.map((one) => Buffer.from(decodePDFRawStream(one as PDFRawStream).decode()).toString("latin1")).join("\n");
}

describe("a PDF locked against changes", () => {
  it("is refused by pdf-lib, and opens unlocked through Plot", async () => {
    const locked = await lockedPdf();
    await expect(PDFDocument.load(locked)).rejects.toThrow(/is encrypted/);
    const { doc, bytes } = await openBroughtPdf(locked);
    expect(doc.getPage(0).getSize()).toEqual({ width: 400, height: 300 });
    expect(bytes).not.toBe(locked);
    // The page's own words, not a scrambled copy of them.
    expect(await words(bytes)).toContain(Buffer.from("ROOM 101").toString("hex").toUpperCase());
  });

  it("prints as a plan in a job that already holds the locked file", async () => {
    const underlay = { source: { kind: "pdf", bytesBase64: encodeUnderlayBytes(await lockedPdf()), page: 1 } } as unknown as Underlay;
    const source = await loadPdfUnderlay(underlay);
    expect(source?.box).toEqual({ left: 0, bottom: 0, right: 400, top: 300 });
  });

  it("goes in as an attached PDF with its words readable", async () => {
    const file = await readAttachmentFile("cut.pdf", await lockedPdf());
    if (typeof file === "string") throw new Error(file);
    const out = await appendAttachments(await emptyPdf(), [{ file } as never]);
    expect(await words(out)).toContain(Buffer.from("ROOM 101").toString("hex").toUpperCase());
  });

  it("still refuses a file that needs a password to open", async () => {
    const shut = await lockedPdf("secret");
    await expect(unlockedPdfBytes(shut)).rejects.toThrow();
    expect(await readAttachmentFile("cut.pdf", shut)).toMatch(/need a password/);
  });

  it("leaves an unlocked file's bytes alone", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const plain = await doc.save();
    expect((await openBroughtPdf(plain)).bytes).toBe(plain);
  });
});
