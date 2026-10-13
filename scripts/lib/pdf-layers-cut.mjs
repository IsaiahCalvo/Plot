// Helpers for scripts/pdf-layers-proof.mjs: read an issued PDF's layers with
// pdf-lib, switch one off in its default view, or cut its marked drawing out
// of the page content, and draw a page gray with pdftoppm.
import { execFileSync } from "node:child_process";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, decodePDFRawStream } from "pdf-lib";

/** The PDF's layers in panel order: { ref, name }. */
export function layersOf(doc) {
  const props = doc.catalog.lookupMaybe(PDFName.of("OCProperties"), PDFDict);
  const groups = props?.lookupMaybe(PDFName.of("OCGs"), PDFArray);
  if (!groups) return [];
  return groups.asArray().map((ref) => ({ ref, name: doc.context.lookup(ref, PDFDict).lookup(PDFName.of("Name")).decodeText() }));
}

/** The same file with one layer off in its default view, as a reader leaves it after a click. */
export async function withLayerOff(bytes, ref) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const d = doc.catalog.lookup(PDFName.of("OCProperties"), PDFDict).lookup(PDFName.of("D"), PDFDict);
  d.set(PDFName.of("OFF"), doc.context.obj([ref]));
  return doc.save({ useObjectStreams: false });
}

/** Each token of a content stream with where it starts and ends; strings are one token. */
function* tokens(text) {
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (/\s/.test(ch)) { i += 1; continue; }
    if (ch === "(") {
      let depth = 1;
      let j = i + 1;
      while (j < text.length && depth > 0) {
        if (text[j] === "\\") { j += 2; continue; }
        if (text[j] === "(") depth += 1;
        else if (text[j] === ")") depth -= 1;
        j += 1;
      }
      yield { at: i, end: j, word: "(…)" };
      i = j;
      continue;
    }
    if (ch === "<" && text[i + 1] !== "<") {
      const j = text.indexOf(">", i) + 1;
      yield { at: i, end: j, word: "<…>" };
      i = j;
      continue;
    }
    if ("[]{}".includes(ch) || text.startsWith("<<", i) || text.startsWith(">>", i)) {
      const len = "[]{}".includes(ch) ? 1 : 2;
      yield { at: i, end: i + len, word: text.slice(i, i + len) };
      i += len;
      continue;
    }
    let j = i + 1;
    while (j < text.length && !/[\s()<>[\]{}/%]/.test(text[j])) j += 1;
    yield { at: i, end: j, word: text.slice(i, j) };
    i = j;
  }
}

/** The content with every `/OC /<name> BDC … EMC` for these resource names taken out. */
export function cutSections(text, names) {
  const parts = [];
  const recent = [];
  let keepFrom = 0;
  let cutAt = -1;
  let depth = 0;
  for (const token of tokens(text)) {
    recent.push(token);
    if (recent.length > 3) recent.shift();
    if (token.word === "BDC" || token.word === "BMC") {
      if (cutAt >= 0) depth += 1;
      else if (token.word === "BDC" && recent.length === 3 && recent[0].word === "/OC" && names.has(recent[1].word.slice(1))) {
        cutAt = recent[0].at;
        depth = 1;
      }
    } else if (token.word === "EMC" && cutAt >= 0) {
      depth -= 1;
      if (depth === 0) {
        parts.push(text.slice(keepFrom, cutAt));
        keepFrom = token.end;
        cutAt = -1;
      }
    }
  }
  parts.push(text.slice(keepFrom));
  return parts.join("");
}

const latin1 = (bytes) => Buffer.from(bytes).toString("latin1");

/** The same file with one layer's marked drawing cut out of every page. Pages where it draws, 0-based. */
export async function withLayerCut(bytes, ref) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = [];
  doc.getPages().forEach((page, index) => {
    const props = page.node.Resources()?.lookupMaybe(PDFName.of("Properties"), PDFDict);
    if (!props) return;
    const names = new Set(props.entries().filter(([, value]) => value instanceof PDFRef && value.toString() === ref.toString()).map(([key]) => key.decodeText()));
    if (names.size === 0) return;
    const contents = page.node.get(PDFName.of("Contents"));
    const stream = doc.context.lookup(contents);
    if (!(contents instanceof PDFRef) || !(stream instanceof PDFRawStream)) throw new Error(`page ${index + 1}: expected one content stream`);
    const filtered = stream.dict.get(PDFName.of("Filter")) !== undefined;
    const text = latin1(filtered ? decodePDFRawStream(stream).decode() : stream.getContents());
    doc.context.assign(contents, doc.context.stream(Buffer.from(cutSections(text, names), "latin1"), {}));
    pages.push(index);
  });
  return { bytes: await doc.save({ useObjectStreams: false }), pages };
}

/** One page drawn gray by poppler: the raw pixels. */
export function grayPage(file, pageIndex, dpi) {
  const page = String(pageIndex + 1);
  return execFileSync("pdftoppm", ["-r", String(dpi), "-gray", "-f", page, "-l", page, "-singlefile", file], { maxBuffer: 512 * 1024 * 1024 });
}

/** How many bytes of two rasters differ. */
export function differ(a, b) {
  if (a.length !== b.length) return Math.max(a.length, b.length);
  let count = 0;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) count += 1;
  return count;
}
