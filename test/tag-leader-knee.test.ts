import { describe, expect, it } from "vitest";
import { leaderPieces, placeBubbles, type BubbleInput } from "../src/document/bubble-place.ts";
import { turnedTagAt } from "../src/document/device.ts";
import { applyAction, createProject, type PlotDocument } from "../src/document/index.ts";
import { parsePlot } from "../src/document/model.ts";
import { tagDropFor } from "../src/document/print-devices.ts";
import { findSheet } from "../src/document/sheet.ts";

/**
 * Look pass 25 (Alpine): "leader paths cannot be set". A bubble set by hand can now carry the spot where its
 * leader bends (`plot device tag --at dx,dy --knee kx,ky`), so the leader goes round a room name or a wall.
 */

const D = 0.5;
const dev = (cx: number, cy: number, extra: Partial<BubbleInput> = {}): BubbleInput => ({ cx, cy, w: 0.25, h: 0.25, ...extra });

describe("a hand-set bend on a tag's leader", () => {
  it("runs from the symbol toward the bend, then to the ring", () => {
    const item = dev(5, 5, { pinned: { dxIn: 1, dyIn: -1, knee: { dxIn: 1, dyIn: 0 } } });
    const [place] = placeBubbles([item], D);
    expect(place!.dx).toBe(1);
    expect(place!.leader?.bend).toEqual({ x: 1, y: 0 });
    const [first, second] = leaderPieces(5, 5, place!.leader!);
    // Out of the symbol's east side, level, to the bend; then straight up to the foot of the ring.
    expect(first!.a).toEqual({ x: 5.125, y: 5 });
    expect(first!.b).toEqual({ x: 6, y: 5 });
    expect(second!.b.x).toBeCloseTo(6, 6);
    expect(second!.b.y).toBeCloseTo(4 + D / 2, 6);
  });

  it("is no bend when it lies inside the ring: the leader runs straight", () => {
    const [inside] = placeBubbles([dev(5, 5, { pinned: { dxIn: 1, dyIn: -1, knee: { dxIn: 0.95, dyIn: -0.95 } } })], D);
    expect(inside!.leader?.bend).toBeUndefined();
    expect(inside!.leader).toBeDefined();
  });

  const job = (): PlotDocument => {
    const doc = applyAction({ document: { ...createProject({ name: "Tags" }), tagStyle: "bubble" as const }, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    return applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 } });
  };

  it("is saved on the Device, reads back, and goes when he drags the bubble or sends it back", () => {
    const doc = job();
    const id = doc.devices[0]!.id;
    const at = { dxIn: 1, dyIn: -1, exact: true as const, knee: { dxIn: 1, dyIn: 0 } };
    const set = applyAction({ document: doc, action: { type: "setDeviceTag", deviceIds: [id], at } });
    expect(set.devices[0]!.tagAt).toEqual(at);
    expect(parsePlot(JSON.stringify(set)).devices[0]!.tagAt).toEqual(at);
    expect(tagDropFor(set, findSheet(set, "B1")!, id, at)?.leader?.bend).toEqual({ x: 1, y: 0 });
    // A drag sends the new spot alone: the old bend does not ride to it.
    const dragged = applyAction({ document: set, action: { type: "setDeviceTag", deviceIds: [id], at: { dxIn: -1, dyIn: 1 } } });
    expect(dragged.devices[0]!.tagAt).toEqual({ dxIn: -1, dyIn: 1 });
    expect(applyAction({ document: set, action: { type: "setDeviceTag", deviceIds: [id], at: null } }).devices[0]!.tagAt).toBeUndefined();
    // A bend typed past the tag's reach is dropped on read, the spot kept.
    const raw = JSON.parse(JSON.stringify(set));
    raw.devices[0].tagAt.knee = { dxIn: 40, dyIn: 0 };
    expect(parsePlot(JSON.stringify(raw)).devices[0]!.tagAt).toEqual({ dxIn: 1, dyIn: -1, exact: true });
  });

  it("turns with the plan", () => {
    const quarter = (v: { dxIn: number; dyIn: number }) => ({ dxIn: -v.dyIn, dyIn: v.dxIn });
    expect(turnedTagAt({ dxIn: 1, dyIn: -1, exact: true, knee: { dxIn: 1, dyIn: 0 } }, quarter)).toEqual({ dxIn: 1, dyIn: 1, exact: true, knee: { dxIn: -0, dyIn: 1 } });
    expect(turnedTagAt({ dxIn: 1, dyIn: -1 }, quarter)).toEqual({ dxIn: 1, dyIn: 1 });
  });
});
