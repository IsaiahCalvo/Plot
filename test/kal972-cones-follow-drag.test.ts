import { afterEach, describe, expect, it, vi } from "vitest";
import { swapLayerHtml } from "../src/sheet/view-cone-layer.ts";
import { unobstructedBarSpot } from "../src/sheet/selection-bar-pick.ts";

/** A row of nodes with just the DOM `swapLayerHtml` uses. */
function row(...names: string[]) {
  const nodes: FakeNode[] = [];
  type FakeNode = { name: string; classList: { contains: (name: string) => boolean }; remove: () => void; before: (content: FakeNode[]) => void; readonly nextElementSibling: FakeNode | null };
  const make = (name: string): FakeNode => {
    const node: FakeNode = {
      name,
      classList: { contains: (word) => word === name.replace(/^new /, "") },
      remove: () => void nodes.splice(nodes.indexOf(node), 1),
      before: (content) => void nodes.splice(nodes.indexOf(node), 0, ...content),
      get nextElementSibling() {
        return nodes.includes(node) ? (nodes[nodes.indexOf(node) + 1] ?? null) : null;
      },
    };
    return node;
  };
  nodes.push(...names.map(make));
  return { nodes, make };
}

describe("a camera's view while it is turned or dragged (KAL-972)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("takes the old turn handle away with the old cones, so a turn leaves no trail", () => {
    const { nodes, make } = row("view-cone-layer", "view-cone-handles", "range-layer");
    vi.stubGlobal("document", { createElement: () => ({ set innerHTML(html: string) { (this as { content?: unknown }).content = html.split(",").map(make); } }) });
    for (let frame = 0; frame < 5; frame += 1) swapLayerHtml(nodes[0] as never, "view-cone-handles", "new view-cone-layer,new view-cone-handles");
    expect(nodes.map((node) => node.name)).toEqual(["new view-cone-layer", "new view-cone-handles", "range-layer"]);
  });

  it("leaves the next layer alone when there was no handle", () => {
    const { nodes, make } = row("view-cone-layer", "range-layer");
    vi.stubGlobal("document", { createElement: () => ({ set innerHTML(html: string) { (this as { content?: unknown }).content = html.split(",").map(make); } }) });
    swapLayerHtml(nodes[0] as never, "view-cone-handles", "new view-cone-layer");
    expect(nodes.map((node) => node.name)).toEqual(["new view-cone-layer", "range-layer"]);
  });

  it("puts the selection bar clear of a camera's turn handle 96 px up its view", () => {
    // A camera at (627, 467) facing up: the bar's usual spot, 345 to 385, lay over the handle at 371.
    const frame = { left: 601, top: 393, right: 653, bottom: 493 };
    const handle = { left: 621, top: 365, right: 633, bottom: 377 };
    const spot = unobstructedBarSpot({ left: 485, top: 345 }, { left: 308, top: 33, right: 1132, bottom: 900 }, [frame, handle], 285, 40, 8)!;
    expect(spot.top + 40 <= handle.top - 8 || spot.left >= handle.right + 8 || spot.left + 285 <= handle.left - 8).toBe(true);
  });
});
