import { describe, expect, it } from "vitest";
import { wallView } from "../src/document/typical-gen/av-wall.ts";
import type { AvContext, AvView, PartSpec } from "../src/document/typical-gen/types.ts";

/**
 * A desk station (an iPad on a tablet stand) drawn on a desk top, not on the
 * wall (Clifton Blue Academy, Nov 12): the wall view hung the tablet on the
 * wall over a box and moved the stand down to reach range.
 */
describe("a tablet on its stand on a desk", () => {
  const part = (id: string, kind: string, label: string) => ({ id, kind, label, size: { w: 6, h: 8, d: 6 }, mount: { heightIn: 30, ref: "floor" }, slot: "wall", terminals: [] }) as unknown as PartSpec;
  const view: AvView = { mount: "wall", on: "desk", caption: "On the Desk or Counter - Section", widthIn: 36 };
  const ctx: AvContext = { kind: "av", ceilingIn: 108, plenumIn: 24, views: [view] };
  const drawn = wallView(view, ctx, [part("PAD", "other", "Intercom Desk Station"), part("STD", "mountKit", "Tablet Stand")], {}, new Map([["PAD", 1], ["STD", 2]]), 0, 0);
  const tags = drawn.prims.map((prim) => prim.tag);
  const words = drawn.prims.flatMap((prim) => (prim.t === "text" ? [prim.s] : []));

  it("draws the desk, the stand on it and the tablet, each keyed", () => {
    expect(tags).toEqual(expect.arrayContaining(["desk", "part:PAD", "part:STD", "standPost"]));
    expect(words).toEqual(expect.arrayContaining(["1", "2", "Desk or Counter", "(by others)"]));
  });

  it("draws no conduit, cable or ceiling: it runs on Wi-Fi and its charger", () => {
    expect(tags).not.toContain("fieldCable");
    expect(tags).not.toContain("ceiling");
    expect(words.join(" ")).not.toMatch(/conduit/i);
  });

  it("stands the stand's foot on the desk top", () => {
    const desk = drawn.prims.find((prim) => prim.t === "rect" && prim.tag === "desk") as { y: number };
    const foot = drawn.prims.find((prim) => prim.t === "rect" && prim.tag === "part:STD") as { y: number; h: number };
    expect(foot.y + foot.h).toBeCloseTo(desk.y, 6);
  });
});
