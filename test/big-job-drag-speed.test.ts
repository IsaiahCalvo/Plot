import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { zoneLine } from "../src/document/systems/paging-zones.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import type { Device } from "../src/document/index.ts";
import { schoolJob } from "./wall-fields-job.ts";

/**
 * A job of 537 Devices (Watchung Hills, the largest rebuilt set) froze for 640 ms a moment after
 * each edit, 420 to 540 ms on Ctrl+Z with several Devices picked, and spent 25 to 35 ms of each
 * wall box drag frame drawing closets the Sheet does not show (2026-11-10).
 */
describe("a big job's edits", () => {
  const speaker = (n: number, reads: { count: number }): Device => {
    const plain = { id: `s${n}`, name: `S-${n}`, buildingFloor: 1, seriesId: "s", sequence: n, placement: { kind: "placed", sheetId: "B1", xIn: (n * 37) % 11, yIn: (n * 53) % 7, rotationDeg: 0 } };
    return new Proxy(plain, {
      get: (target, key, receiver) => {
        if (key === "placement") reads.count += 1;
        return Reflect.get(target, key, receiver);
      },
    }) as unknown as Device;
  };
  const zoneOf = (count: number, reads: { count: number }) => ({ speakers: Array.from({ length: count }, (_, n) => ({ device: speaker(n, reads), watts: 1, lineV: 70 as const, ip: false })) });

  it("a zone's line reads each speaker's place once, however long the line", () => {
    const reads = { count: 0 };
    const line = zoneLine(zoneOf(40, reads));
    expect(line).toHaveLength(40);
    expect(reads.count).toBeLessThanOrEqual(40);
  });

  it("the line's order does not change for it", () => {
    const line = zoneLine(zoneOf(9, { count: 0 })).map((device) => device.id);
    // Nearest first from the first speaker by tag, then tidied: every speaker once.
    expect(line[0]).toBe("s0");
    expect([...line].sort()).toEqual(["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"]);
    let feet = 0;
    const at = (id: string) => ({ x: (Number(id.slice(1)) * 37) % 11, y: (Number(id.slice(1)) * 53) % 7 });
    for (let i = 1; i < line.length; i += 1) feet += Math.abs(at(line[i]!).x - at(line[i - 1]!).x) + Math.abs(at(line[i]!).y - at(line[i - 1]!).y);
    const byTag = Array.from({ length: 9 }, (_, n) => `s${n}`);
    let plain = 0;
    for (let i = 1; i < byTag.length; i += 1) plain += Math.abs(at(byTag[i]!).x - at(byTag[i - 1]!).x) + Math.abs(at(byTag[i]!).y - at(byTag[i - 1]!).y);
    expect(feet).toBeLessThan(plain);
  });

  it("a wall column is drawn when it is first read, once", () => {
    const set = wallFieldSet(schoolJob({ floor2Cameras: 3 }));
    expect(set.columns.length).toBeGreaterThan(0);
    for (const column of set.columns) expect(typeof Object.getOwnPropertyDescriptor(column, "column")?.get).toBe("function");
    const first = set.columns[0]!;
    expect(first.column.drawing.prims.length).toBeGreaterThan(0);
    expect(first.column).toBe(first.column);
  });

  it("the card of several Devices builds Show on only when its More is open", () => {
    const source = readFileSync(new URL("../src/shell/selection-panel.ts", import.meta.url), "utf8");
    expect(source).toContain('showOnBehindMore("multi"');
    expect(source).not.toContain("showOnSectionHtml(");
  });
});
