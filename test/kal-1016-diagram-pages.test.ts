import { describe, expect, it } from "vitest";
import { acrossOf, columnsThatFit, diagramItems } from "../src/document/system-page/diagram-layout.ts";
import type { DiagramModel, DiagramNode } from "../src/document/system-page/diagram-model.ts";
import { diagramPages } from "../src/document/system-page/diagram-pages.ts";

const [W, H] = [32.251, 22.887];
const node = (key: string, kinds = 0, more: Partial<DiagramNode> = {}): DiagramNode => ({
  key, name: `Point-to-Point ${key}`, lines: ["Maker MODEL-1234 (2)"], figure: "camera", style: "line", deviceIds: [key], link: "network",
  children: Array.from({ length: kinds }, (_, index) => ({ ...node(`${key}-${index}`), link: "cable" as const })), ...more,
});
const model = (more: Partial<DiagramModel>): DiagramModel => ({ title: "Security Systems Diagram", lanLabel: "Local Area Network (LAN)", byOthers: false, cloud: ["Verkada Command"], above: [], below: [], apart: [], ties: [], ...more });
const names = (pages: readonly DiagramModel[]): string[] => pages.flatMap((page) => [...page.below, ...page.apart].map(({ key }) => key));

/** A job with every system drew its bar off the sheet: 32 of 43 groups, and everything over the bar, were not on the page. */
describe("a System Diagram with more systems than one page holds", () => {
  it("stays one page, as it was, while the bar holds every group", () => {
    const small = model({ below: Array.from({ length: 11 }, (_, index) => node(`n${index}`)) });
    expect(diagramPages(small, W, H)).toEqual([small]);
  });

  it("draws every group once, in order, inside the frame", () => {
    const below = [node("acp", 6), ...Array.from({ length: 9 }, (_, index) => node(`cam${index}`)), node("clock", 7), node("lens", 4), node("page"), node("tel", 0, { bar: false })];
    const big = model({
      above: [node("desk"), node("switch"), node("viewer")], below, apart: [node("cell", 0, { cell: true })],
      ties: [["lens", "page"], ["tel", "page"]].map(([from, to]) => ({ key: `${from}${to}`, from: from!, to: to!, title: "Tie", words: "One starts the other" })) as unknown as DiagramModel["ties"],
    });
    const pages = diagramPages(big, W, H);
    expect(pages.length).toBeGreaterThan(1);
    expect(names(pages)).toEqual([...below.map(({ key }) => key), "cell"]);
    // Two groups a tie joins stay on one page, and the tie with them.
    expect(pages.flatMap((page) => page.ties)).toHaveLength(2);
    expect(pages.map((page) => page.cloud.length)).toEqual([1, ...pages.slice(1).map(() => 0)]);
    for (const page of pages) {
      expect(acrossOf(page).columns).toBeLessThanOrEqual(columnsThatFit(page, W, H));
      expect(page.below.some((one) => one.bar !== false)).toBe(true);
      for (const item of diagramItems(page, "line", W, H)) {
        const xs = item.kind === "text" ? [item.x] : item.kind === "figure" ? [item.cx - item.size / 2, item.cx + item.size / 2] : item.kind === "line" ? [item.x1, item.x2] : item.kind === "ring" ? item.points.map(({ x }) => x) : [item.x, item.x + item.w];
        expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...xs)).toBeLessThanOrEqual(W);
      }
    }
  });

  it("stands one panel's gear closer when it alone is wider than a page", () => {
    const pages = diagramPages(model({ below: [node("acp", 15)] }), W, H);
    expect(pages).toHaveLength(1);
    const across = diagramItems(pages[0]!, "line", W, H).flatMap((item) => (item.kind === "figure" ? [item.cx] : []));
    expect(Math.max(...across)).toBeLessThan(W);
  });
});
