import { describe, expect, it } from "vitest";
import { pathwayScene } from "../src/document/pathway-scene.ts";
import type { Pathway } from "../src/document/pathways.ts";

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const run = (id: string, points: { xIn: number; yIn: number }[], toLabel: string): Pathway => ({ id, kind: "homeRun", layerId: "layer-pathways", points, toLabel, deviceIds: [] });
const sheet = (pathways: Pathway[]) => ({ id: "B2", pathways, layerStates: [], viewport: { drawingScale: null, underlay: null } as never });

describe("two home runs ending side by side letter their closet once (Davion B02)", () => {
  it("drops a TO IDF that would print on the same words", () => {
    // Davion B02: one run from each side, their arrows 0.15 in apart.
    const scene = pathwayScene(sheet([run("a", [p(16.61, 13.25), p(14.75, 13.25), p(14.75, 13.5)], "IDF"), run("b", [p(13.29, 13.25), p(14.6, 13.25), p(14.6, 13.5)], "IDF")]));
    expect(scene.flatMap((d) => d.labels.map((l) => l.text))).toEqual(["TO IDF"]);
    // The one kept is clear of the other run: run a's sat across run b's arrow.
    expect(scene.find((d) => d.labels.length)?.id).toBe("b");
    // Both arrows still draw.
    expect(scene.every((d) => d.fills.length === 1)).toBe(true);
  });

  it("keeps both when they end apart, or name different closets", () => {
    const apart = pathwayScene(sheet([run("a", [p(1, 1), p(4, 1), p(4, 3)], "IDF"), run("b", [p(10, 1), p(8, 1), p(8, 3)], "IDF")]));
    expect(apart.flatMap((d) => d.labels.map((l) => l.text))).toEqual(["TO IDF", "TO IDF"]);
    const two = pathwayScene(sheet([run("a", [p(16.61, 13.25), p(14.75, 13.25), p(14.75, 13.5)], "IDF-1"), run("b", [p(13.29, 13.25), p(14.6, 13.25), p(14.6, 13.5)], "IDF-2")]));
    expect(two.flatMap((d) => d.labels.map((l) => l.text))).toEqual(["TO IDF-1", "TO IDF-2"]);
  });
});
