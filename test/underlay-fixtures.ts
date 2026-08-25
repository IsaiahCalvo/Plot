import { deflateSync } from "node:zlib";

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk[4] = type.charCodeAt(0);
  chunk[5] = type.charCodeAt(1);
  chunk[6] = type.charCodeAt(2);
  chunk[7] = type.charCodeAt(3);
  chunk.set(data, 8);
  const crcBytes = chunk.subarray(4, 8 + data.length);
  view.setUint32(8 + data.length, crc32(crcBytes));
  return chunk;
}

export function makePng(input: { width: number; height: number; r: number; g: number; b: number }): Uint8Array {
  const { width, height, r, g, b } = input;
  const raw = new Uint8Array((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const i = row + 1 + x * 3;
      const stripe = x < width / 2;
      raw[i] = stripe ? r : Math.max(0, r - 80);
      raw[i + 1] = stripe ? g : Math.min(255, g + 40);
      raw[i + 2] = stripe ? b : Math.min(255, b + 90);
    }
  }
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width);
  ihdrView.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
  const parts = [signature, pngChunk("IHDR", ihdr), pngChunk("IDAT", deflateSync(raw)), pngChunk("IEND", new Uint8Array())];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function pdfEscape(text: string): string {
  return text.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
}

function buildPdf(objects: string[]): Uint8Array {
  const header = "%PDF-1.4\n";
  const chunks: string[] = [header];
  const offsets = [0];
  let offset = header.length;
  objects.forEach((body, index) => {
    const object = `${index + 1} 0 obj\n${body}\nendobj\n`;
    offsets.push(offset);
    chunks.push(object);
    offset += object.length;
  });
  const xrefStart = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  chunks.push(xref, trailer);
  return new TextEncoder().encode(chunks.join(""));
}

export function makePdfPage(input: { text: string; annotate?: boolean; extraPage?: boolean }): Uint8Array {
  const contents = `BT /F1 28 Tf 36 140 Td (${pdfEscape(input.text)}) Tj ET\n0.15 0.45 0.28 rg 36 40 120 60 re f`;
  const annot = input.annotate
    ? ` /Annots [5 0 R]`
    : "";
  const pagesKids = input.extraPage ? "[3 0 R 6 0 R]" : "[3 0 R]";
  const pageCount = input.extraPage ? 2 : 1;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids ${pagesKids} /Count ${pageCount} >>`,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >>${annot} >>`,
    `<< /Length ${contents.length} >>\nstream\n${contents}\nendstream`,
  ];
  if (input.annotate) {
    objects.push(
      "<< /Type /Annot /Subtype /FreeText /Rect [150 30 280 170] /Contents (SECRET MARK) /DA (/Helv 22 Tf 1 0 0 rg) /C [1 0 0] /CA 1 >>",
    );
  }
  if (input.extraPage) {
    const second = "BT /F1 28 Tf 36 140 Td (PAGE TWO) Tj ET\n0.75 0.1 0.1 rg 36 40 220 80 re f";
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents ${objects.length + 2} 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> >>`,
    );
    objects.push(`<< /Length ${second.length} >>\nstream\n${second}\nendstream`);
  }
  return buildPdf(objects);
}
