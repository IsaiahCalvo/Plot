/**
 * A flat grid of buckets over the Sheet, so a bubble checks only what sits
 * near it: a Sheet of 500 Devices and a few hundred wall lines took half a
 * second a change when every candidate spot checked everything.
 */

export type Box = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

export class BoxGrid<T> {
  private readonly cells = new Map<number, { item: T; stamp: number }[]>();
  private stamp = 0;
  private readonly size: number;

  constructor(size: number) {
    this.size = size;
  }

  private key(col: number, row: number): number {
    // Columns and rows past ±32k fold onto each other: only a little extra checking.
    return ((col & 0xffff) << 16) | (row & 0xffff);
  }

  private span(box: Box): [number, number, number, number] {
    const s = this.size;
    return [Math.floor(box.left / s), Math.floor(box.top / s), Math.floor(box.right / s), Math.floor(box.bottom / s)];
  }

  add(box: Box, item: T): void {
    const [c0, r0, c1, r1] = this.span(box);
    const entry = { item, stamp: 0 };
    for (let col = c0; col <= c1; col += 1) {
      for (let row = r0; row <= r1; row += 1) {
        const key = this.key(col, row);
        const cell = this.cells.get(key);
        if (cell) cell.push(entry);
        else this.cells.set(key, [entry]);
      }
    }
  }

  /** Every item whose box shares a cell with `box`, each once. */
  near(box: Box, visit: (item: T) => void): void {
    this.stamp += 1;
    const [c0, r0, c1, r1] = this.span(box);
    for (let col = c0; col <= c1; col += 1) {
      for (let row = r0; row <= r1; row += 1) {
        const cell = this.cells.get(this.key(col, row));
        if (!cell) continue;
        for (const entry of cell) {
          if (entry.stamp === this.stamp) continue;
          entry.stamp = this.stamp;
          visit(entry.item);
        }
      }
    }
  }
}

export function segmentBox(seg: { a: { x: number; y: number }; b: { x: number; y: number } }): Box {
  return { left: Math.min(seg.a.x, seg.b.x), top: Math.min(seg.a.y, seg.b.y), right: Math.max(seg.a.x, seg.b.x), bottom: Math.max(seg.a.y, seg.b.y) };
}
