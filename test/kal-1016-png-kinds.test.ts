import { zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { imageSize } from "../src/document/image-size.ts";
import { decodePngRgb } from "../src/document/png-read.ts";
import { imageFromBytes } from "../src/document/pdf-write.ts";

/** KAL-1016: a black and white scan, a 16-bit PNG and an interlaced one printed as an empty blue box; a sideways one printed stretched. */

type Kind = { color: number; depth: number; width: number; height: number; rows: readonly (readonly number[])[]; interlace?: 1; extra?: readonly (readonly [string, readonly number[]])[] };

function png({ color, depth, width, height, rows, interlace, extra = [] }: Kind): Uint8Array {
  const chunk = (type: string, data: Iterable<number>): number[] => {
    const bytes = [...data];
    return [0, 0, bytes.length >> 8, bytes.length & 255, ...new TextEncoder().encode(type), ...bytes, 0, 0, 0, 0];
  };
  return new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10,
    ...chunk("IHDR", [0, 0, 0, width, 0, 0, 0, height, depth, color, 0, 0, interlace ?? 0]),
    ...extra.flatMap(([type, data]) => chunk(type, data)),
    ...chunk("IDAT", zlibSync(new Uint8Array(rows.flatMap((row) => [0, ...row])))), ...chunk("IEND", [])]);
}
const grays = (bytes: Uint8Array) => [...decodePngRgb(bytes)!.rgb].filter((_, i) => i % 3 === 0);

describe("every kind of PNG prints", () => {
  it("reads gray at 1, 2, 4 and 16 bits", () => {
    expect(grays(png({ color: 0, depth: 1, width: 10, height: 2, rows: [[0b10100000, 0b01000000], [0b00000001, 0b10000000]] })))
      .toEqual([255, 0, 255, 0, 0, 0, 0, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 255, 255, 0]);
    expect(grays(png({ color: 0, depth: 2, width: 4, height: 1, rows: [[0b00011011]] }))).toEqual([0, 85, 170, 255]);
    expect(grays(png({ color: 0, depth: 4, width: 2, height: 1, rows: [[0x1f]] }))).toEqual([17, 255]);
    expect(grays(png({ color: 0, depth: 16, width: 2, height: 1, rows: [[0x12, 0x34, 0xff, 0xff]] }))).toEqual([0x12, 0xff]);
  });

  it("reads color at 16 bits, and what is see-through", () => {
    const shown = decodePngRgb(png({ color: 6, depth: 16, width: 2, height: 1, rows: [[10, 0, 20, 0, 30, 0, 255, 255, 1, 0, 2, 0, 3, 0, 0, 0]] }))!;
    expect([...shown.rgb]).toEqual([10, 20, 30, 255, 255, 255]);
    expect([...shown.alpha!]).toEqual([255, 0]);
    // tRNS names the one sample as the file holds it: 1 is white at 1 bit.
    expect([...decodePngRgb(png({ color: 0, depth: 1, width: 2, height: 1, rows: [[0b10000000]], extra: [["tRNS", [0, 1]]] }))!.alpha!]).toEqual([0, 255]);
  });

  it("puts an interlaced picture's seven passes together", () => {
    // 5 by 5, each pixel 10 * row + column. The passes, in the order the format gives them.
    const at = (y: number, xs: readonly number[]) => xs.map((x) => 10 * y + x);
    const rows = [at(0, [0]), at(0, [4]), at(4, [0, 4]), at(0, [2]), at(4, [2]), at(2, [0, 2, 4]), at(0, [1, 3]), at(2, [1, 3]), at(4, [1, 3]), at(1, [0, 1, 2, 3, 4]), at(3, [0, 1, 2, 3, 4])];
    expect(grays(png({ color: 0, depth: 8, width: 5, height: 5, rows, interlace: 1 }))).toEqual([0, 1, 2, 3, 4].flatMap((y) => at(y, [0, 1, 2, 3, 4])));
  });

  it("stands a sideways picture up, as the screen does", () => {
    const turn = (n: number) => ["eXIf", [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, n, 0, 0]] as const;
    const stored = (n: number) => png({ color: 0, depth: 8, width: 3, height: 2, rows: [[1, 2, 3], [4, 5, 6]], extra: [turn(n)] });
    expect(imageSize(stored(6))).toEqual({ width: 2, height: 3 });
    expect(imageSize(stored(3))).toEqual({ width: 3, height: 2 });
    expect(decodePngRgb(stored(6))).toMatchObject({ width: 2, height: 3 });
    expect(grays(stored(6))).toEqual([4, 1, 5, 2, 6, 3]);
    expect(grays(stored(8))).toEqual([3, 6, 2, 5, 1, 4]);
    expect(grays(stored(3))).toEqual([6, 5, 4, 3, 2, 1]);
    expect(imageFromBytes({ mimeType: "image/png", bytes: stored(6) })).toMatchObject({ width: 2, height: 3 });
  });
});
