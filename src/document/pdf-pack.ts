import { unzlibSync, zlibSync } from "fflate";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";

/**
 * Smaller issued sets. Plot writes each page's drawing as plain text, so a set
 * of plans carries megabytes of line and word commands that pack down to a
 * fifth. Stirling-PDF's Compress packs such a file after the fact; Plot packs
 * the set as it leaves (Issue, a draft print, a job file for Survey), so it is
 * quicker to email and upload. Each stream is packed with the PDF's own
 * FlateDecode, which every viewer and printer reads: the pages are the same.
 * Plot's own code: nothing is copied.
 */

/** A stream shorter than this is left plain: packing it saves less than its own header costs. */
const SMALL = 256;

/** The PDF with every plain stream packed. Pictures and fonts that are packed already stay as they are. */
export async function packPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const context = doc.context;
  let packed = 0;
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue;
    if (object.dict.has(PDFName.of("Filter")) || object.dict.has(PDFName.of("DecodeParms"))) continue;
    const plain = object.getContents();
    if (plain.length < SMALL) continue;
    const dict = object.dict.clone(context);
    dict.set(PDFName.of("Filter"), PDFName.of("FlateDecode"));
    context.assign(ref, PDFRawStream.of(dict, zlibSync(plain, { level: 6 })));
    packed += 1;
  }
  if (packed === 0) return bytes;
  return doc.save({ useObjectStreams: false, addDefaultPage: false, updateFieldAppearances: false });
}

/**
 * The text of one object as `pdfObjects` reads it, with a packed stream
 * unpacked, so a reader of the issued file sees the page's commands either way.
 */
export function unpackedObjectText(body: string): string {
  if (!/\/Filter\s*\/FlateDecode\b/.test(body)) return body;
  const start = /stream\r?\n/.exec(body);
  const end = body.lastIndexOf("endstream");
  if (!start || end < 0) return body;
  const from = start.index + start[0].length;
  const length = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(body.slice(0, start.index));
  const to = length ? from + Number(length[1]) : end;
  const data = Uint8Array.from(body.slice(from, Math.min(to, end)), (char) => char.charCodeAt(0) & 0xff);
  try {
    const inner = unzlibSync(data);
    let text = "";
    for (let i = 0; i < inner.length; i += 8192) text += String.fromCharCode(...inner.subarray(i, i + 8192));
    return `${body.slice(0, start.index)}stream\n${text}\nendstream`;
  } catch {
    return body;
  }
}

/** A whole PDF as text with every packed stream unpacked: what a reader that searches the file for words needs. */
export function unpackedPdfText(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return text.replace(/(\d+\s+\d+\s+obj\r?\n)([\s\S]*?)(\r?\nendobj)/g, (_whole, head: string, body: string, tail: string) => head + unpackedObjectText(body) + tail);
}
