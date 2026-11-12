import { describe, expect, it } from "vitest";
import { homeRunsStandApart } from "../src/document/print-pathways.ts";
import { pathwayScene } from "../src/document/pathway-scene.ts";
import type { Sheet } from "../src/document/sheet.ts";

/** Look pass 19, Roosevelt B04: home runs read as the architect's lines, and TO IT RACK sat on his words. */

const plan = (tone: string) => ({ viewport: { underlay: { display: { tone, opacity: 0.5 }, source: { kind: "pdf" } } } }) as unknown as Sheet;
const run = { id: "r1", kind: "homeRun" as const, layerId: "pathways", points: [{ xIn: 2, yIn: 6 }, { xIn: 8, yIn: 6 }, { xIn: 8, yIn: 3 }], toLabel: "IT Rack", deviceIds: [] };
const sheet = (shapes: unknown[]) => ({ id: "B4", pathways: [run], layerStates: [], viewport: {}, shapes }) as unknown as Parameters<typeof pathwayScene>[0];
const callout = (tip: { xIn: number; yIn: number }) => ({ id: "c", layerId: "notes", geom: { kind: "callout", text: "IT Rack (IT Office 227D)", tip, origin: { xIn: 7, yIn: 1 }, widthIn: 3, heightIn: 0.4 } });

describe("home runs on a line plan shown in Color", () => {
  it("stand apart there, and stay quiet on a faded plan or no plan", () => {
    expect(homeRunsStandApart(plan("color"))).toBe(true);
    expect(homeRunsStandApart(plan("faded"))).toBe(false);
    expect(homeRunsStandApart({ viewport: {} } as unknown as Sheet)).toBe(false);
  });

  it("drop TO IT RACK where the closet's own label points at the run's end", () => {
    expect(pathwayScene(sheet([]))[0]!.labels.map((label) => label.text)).toEqual(["TO IT RACK"]);
    expect(pathwayScene(sheet([callout({ xIn: 8.1, yIn: 2.9 })]))[0]!.labels).toEqual([]);
    // A label that points somewhere else on the Sheet names another spot: the words stay.
    expect(pathwayScene(sheet([callout({ xIn: 14, yIn: 9 })]))[0]!.labels).toHaveLength(1);
  });
});
