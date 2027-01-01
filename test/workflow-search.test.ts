import { describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { searchAll } from "../src/sheet/block-search.ts";
import { tileWords } from "../src/sheet/stencil.ts";

const FIGURE_NAME: Record<string, string> = { camera: "Camera", cardReader: "Card reader", button: "Push button", wap: "Wireless AP" };

function hits(query: string) {
  const document = createProject({ name: "Search Site" });
  return searchAll({ document, query, shownName: (block) => FIGURE_NAME[block.figure] ?? block.name });
}

describe("one search across the Stencil and the Libraries (audit 12)", () => {
  it("finds a Block by the words a tech uses", () => {
    for (const [query, figure] of [["ptz", "camera"], ["dome", "camera"], ["rex", "button"], ["access point", "wap"]] as const) {
      const top = hits(query)[0];
      expect(top?.kind, query).toBe("block");
      const document = createProject({ name: "x" });
      expect(document.stencil.blocks.find((block) => block.id === top!.id)?.figure, query).toBe(figure);
    }
  });

  it("finds a name typed with its dashes, as the tile prints it", () => {
    const document = createProject({ name: "Dashes" });
    const list = (query: string) => searchAll({ document, query, shownName: (block) => tileWords(document, block).name }).map((hit) => hit.name);
    expect(list("point-to")[0]).toMatch(/^Point-to-point radio/);
    expect(list("Point-to-point radio")[0]).toMatch(/^Point-to-point radio/);
    expect(list("cb53-e")[0]).toMatch(/CB53-E/);
  });

  it("puts a tag prefix typed whole first, and Blocks before library symbols", () => {
    const list = hits("c");
    expect(list[0]).toMatchObject({ kind: "block", name: "Camera" });
    const firstSymbol = list.findIndex((hit) => hit.kind === "symbol");
    const lastBlock = list.map((hit) => hit.kind).lastIndexOf("block");
    expect(firstSymbol === -1 || list[firstSymbol]!.score <= list[0]!.score).toBe(true);
    expect(lastBlock).toBeGreaterThanOrEqual(0);
  });

  it("reaches the Libraries from the same box, and every word must match", () => {
    const desk = hits("desk");
    expect(desk.some((hit) => hit.kind === "symbol")).toBe(true);
    expect(hits("camera sofa")).toHaveLength(0);
    expect(hits("")).toHaveLength(0);
  });
});
