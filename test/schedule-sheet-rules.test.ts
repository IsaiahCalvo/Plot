import { describe, expect, it } from "vitest";
import { itemsSvg } from "../src/sheet/set-schedule-sheet-view.ts";
import type { ScheduleItem } from "../src/document/set-schedules/layout.ts";

// A long Cable Schedule page drew 1,566 lines; laying that many nodes out was most of a switch to it.
describe("a schedule page's rules on the desk", () => {
  const rule = (y: number, heavy = false) => ({ kind: "rule", x1: 0, y1: y, x2: 2, y2: y, heavy }) as ScheduleItem;
  const fill = { kind: "fill", x: 0, y: 0, w: 2, h: 1, color: "#eee" } as ScheduleItem;

  it("draws each run of rules side by side as one path, in the items' order", () => {
    const svg = itemsSvg([fill, rule(0), rule(0.5), rule(1, true), fill, rule(2)]);
    expect(svg.match(/<line/g)).toBeNull();
    expect(svg.match(/<path/g)).toHaveLength(3);
    expect(svg).toBe(
      '<rect class="ss-fill" x="0" y="0" width="2" height="1" fill="#eee"/>' +
        '<path class="ds-rule" d="M0 0L2 0M0 0.5L2 0.5"/>' +
        '<path class="ds-rule is-heavy" d="M0 1L2 1"/>' +
        '<rect class="ss-fill" x="0" y="0" width="2" height="1" fill="#eee"/>' +
        '<path class="ds-rule" d="M0 2L2 2"/>',
    );
  });
});
