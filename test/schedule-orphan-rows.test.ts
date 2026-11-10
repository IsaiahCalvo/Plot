import { describe, expect, it } from "vitest";
import { layoutSchedule } from "../src/document/set-schedules/layout.ts";
import type { SetTable } from "../src/document/set-schedules/table.ts";

/**
 * No table leaves a few rows alone on its last page (2026-11-09: Elm Street's Cable Schedule spilled one
 * row onto a second Sheet; South Amboy G07 one row, Watchung G13 four). The rows close up a little first;
 * when that is not enough the last two pages share their rows evenly.
 */

const BOX = { w: 32.6, h: 23.44 };
const table = (rows: number): SetTable => ({
  title: "Cable Schedule",
  columns: [
    { key: "tag", header: "Cable Tag", weight: 1 },
    { key: "type", header: "Cable Type", weight: 3 },
    { key: "to", header: "To", weight: 2 },
  ],
  groups: [{ heading: "", rows: Array.from({ length: rows }, (_, n) => ({ deviceIds: [], cells: [`C-1-${n + 1}`, "Ethernet, Data (CAT 6)", "MDF"] })) }],
});
const pagesOf = (rows: number) => layoutSchedule(table(rows), BOX).pages.map((page) => page.lines.length);

describe("a schedule's last page", () => {
  const full = pagesOf(1000)[0]!;

  it("takes one or two spilled rows back onto the page before, the rows a little closer", () => {
    expect(pagesOf(full)).toEqual([full]);
    expect(pagesOf(full + 1)).toEqual([full + 1]);
    expect(pagesOf(full + 2)).toEqual([full + 2]);
    const loose = layoutSchedule(table(full), BOX);
    const tight = layoutSchedule(table(full + 2), BOX);
    expect(tight.typePt).toBe(loose.typePt);
    expect(tight.lineIn).toBeLessThan(loose.lineIn);
    expect(tight.lineIn).toBeGreaterThanOrEqual(loose.lineIn * 0.92 - 1e-9);
  });

  it("never holds only a few rows, whatever the count", () => {
    for (let rows = 1; rows <= full * 3 + 10; rows += 1) {
      const pages = pagesOf(rows);
      if (pages.length > 1) expect(pages.at(-1)!, `${rows} rows`).toBeGreaterThanOrEqual(Math.floor(full * 0.12));
    }
  });

  it("never holds under a third of a page: four tall rows sat alone on Kent Place I02 (look pass 8)", () => {
    for (let rows = full + 1; rows <= full * 3 + 10; rows += 1) {
      const pages = pagesOf(rows);
      if (pages.length > 1) expect(pages.at(-1)!, `${rows} rows`).toBeGreaterThanOrEqual(Math.floor(full * 0.33));
    }
  });

  it("shares the rows evenly with the page before when closing up is not enough", () => {
    const uneven = Array.from({ length: full }, (_, n) => full + 1 + n).map(pagesOf).find((pages) => pages.length === 2 && pages[0]! < full);
    expect(uneven).toBeDefined();
    expect(Math.abs(uneven![0]! - uneven![1]!)).toBeLessThanOrEqual(2);
  });

  it("leaves a full schedule's rows at their usual pitch", () => {
    const one = layoutSchedule(table(10), BOX);
    const many = layoutSchedule(table(full + Math.floor(full / 2)), BOX);
    expect(many.lineIn).toBe(one.lineIn);
    expect(many.pages[0]!.lines.length).toBe(full);
  });
});
