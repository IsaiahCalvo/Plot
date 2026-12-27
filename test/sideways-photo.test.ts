import { describe, expect, it } from "vitest";
import { imageSize, jpegTurn, uprightPoint } from "../src/document/image-size.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";

/** The head of a JPEG stored 100 wide by 160 tall, with this EXIF Orientation. */
function photo(turn: number | null, little = true): Uint8Array {
  const two = (n: number): number[] => (little ? [n & 255, n >> 8] : [n >> 8, n & 255]);
  const four = (n: number): number[] => (little ? [n, 0, 0, 0] : [0, 0, 0, n]);
  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, ...(little ? [0x49, 0x49] : [0x4d, 0x4d]), ...two(42), ...four(8), ...two(1), ...two(0x0112), ...two(3), ...four(1), ...two(turn ?? 1), 0, 0, 0, 0, 0, 0];
  const app1 = turn === null ? [] : [0xff, 0xe1, 0, exif.length + 2, ...exif];
  return Uint8Array.from([0xff, 0xd8, ...app1, 0xff, 0xc0, 0, 17, 8, 0, 160, 0, 100, 3, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0, 0xff, 0xd9]);
}

describe("a phone photo stored sideways", () => {
  it("reads its turn, in both byte orders", () => {
    expect(jpegTurn(photo(null))).toBe(1);
    for (const turn of [1, 3, 6, 8]) {
      expect(jpegTurn(photo(turn))).toBe(turn);
      expect(jpegTurn(photo(turn, false))).toBe(turn);
    }
    expect(jpegTurn(photo(99))).toBe(1);
  });

  it("gives the size it shows at", () => {
    expect(imageSize(photo(1))).toEqual({ width: 100, height: 160 });
    expect(imageSize(photo(6))).toEqual({ width: 160, height: 100 });
  });

  it("keeps every turn a turn or a mirror of the whole picture", () => {
    for (let turn = 1; turn <= 8; turn += 1) {
      const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => uprightPoint(turn, u!, v!));
      expect(new Set(corners.map((p) => `${p.x},${p.y}`)).size).toBe(4);
    }
    // Turned a quarter clockwise to show: its stored top left ends at the top right.
    expect(uprightPoint(6, 0, 1)).toEqual({ x: 1, y: 1 });
    // A quarter the other way: its stored top left ends at the bottom left.
    expect(uprightPoint(8, 0, 1)).toEqual({ x: 0, y: 0 });
  });

  it("stands up in the PDF, inside the same box", () => {
    const matrix = (turn: number): number[] => {
      const page = new PdfPageBuilder();
      page.imageIn({ xIn: 1, yIn: 1, wIn: 1.6, hIn: 1, widthPx: 100, heightPx: 160, filter: "DCTDecode", bytes: photo(turn) } as never);
      return /q\n([-\d. ]+) cm/.exec(page.build().operators)![1]!.split(" ").map(Number);
    };
    const [w, , , h, x, y] = matrix(1) as [number, number, number, number, number, number];
    expect(matrix(6)).toEqual([0, -h, w, 0, x, y + h]);
    expect(matrix(3)).toEqual([-w, 0, 0, -h, x + w, y + h]);
  });
});
