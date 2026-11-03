import { describe, expect, it } from "vitest";
import { zlibSync } from "fflate";
import { decodePngRgb } from "../src/document/pdf-write.ts";

/** A tiny PNG: rows filtered None, every pixel packed as the type and depth ask. */
function png(width: number, height: number, colorType: number, bitDepth: number, rows: number[][], extra: [string, number[]][] = []): Uint8Array {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (bytes: Uint8Array) => {
    let c = 0xffffffff;
    for (const b of bytes) c = crcTable[(c ^ b) & 255]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    out.set([...type].map((ch) => ch.charCodeAt(0)), 4);
    out.set(data, 8);
    view.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  new DataView(ihdr.buffer).setUint32(0, width);
  new DataView(ihdr.buffer).setUint32(4, height);
  ihdr.set([bitDepth, colorType, 0, 0, 0], 8);
  const raw: number[] = [];
  for (const row of rows) {
    raw.push(0);
    if (bitDepth >= 8) {
      for (const v of row) bitDepth === 16 ? raw.push(v >> 8, v & 255) : raw.push(v);
    } else {
      let acc = 0;
      let bits = 0;
      for (const v of row) {
        acc = (acc << bitDepth) | v;
        bits += bitDepth;
        if (bits === 8) { raw.push(acc); acc = 0; bits = 0; }
      }
      if (bits) raw.push(acc << (8 - bits));
    }
  }
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    ...extra.map(([type, data]) => chunk(type, new Uint8Array(data))),
    chunk("IDAT", zlibSync(new Uint8Array(raw))),
    chunk("IEND", new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

const pixels = (rgb: Uint8Array) => Array.from({ length: rgb.length / 3 }, (_, i) => [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]]);

describe("a plan PNG of any kind prints (Specialty Steel gap 6)", () => {
  it("reads 8-bit grayscale", () => {
    const out = decodePngRgb(png(2, 1, 0, 8, [[0, 200]]))!;
    expect(pixels(out.rgb)).toEqual([[0, 0, 0], [200, 200, 200]]);
  });
  it("reads 1-bit grayscale as black and white", () => {
    const out = decodePngRgb(png(3, 1, 0, 1, [[1, 0, 1]]))!;
    expect(pixels(out.rgb)).toEqual([[255, 255, 255], [0, 0, 0], [255, 255, 255]]);
  });
  it("reads 16-bit grayscale by its high byte", () => {
    const out = decodePngRgb(png(1, 1, 0, 16, [[0x8040]]))!;
    expect(pixels(out.rgb)).toEqual([[0x80, 0x80, 0x80]]);
  });
  it("reads a 4-bit palette, with see-through entries as paper", () => {
    const out = decodePngRgb(png(3, 1, 3, 4, [[0, 1, 2]], [["PLTE", [10, 20, 30, 200, 0, 0, 0, 0, 0]], ["tRNS", [255, 255, 0]]]))!;
    expect(pixels(out.rgb)).toEqual([[10, 20, 30], [200, 0, 0], [255, 255, 255]]);
  });
  it("reads gray with alpha over white paper", () => {
    const out = decodePngRgb(png(2, 1, 4, 8, [[0, 255, 0, 0]]))!;
    expect(pixels(out.rgb)).toEqual([[0, 0, 0], [255, 255, 255]]);
  });
  it("still reads RGB as before", () => {
    const out = decodePngRgb(png(1, 1, 2, 8, [[1, 2, 3]]))!;
    expect(pixels(out.rgb)).toEqual([[1, 2, 3]]);
  });
});
