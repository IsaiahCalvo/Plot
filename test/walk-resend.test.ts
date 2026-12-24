import { describe, expect, it } from "vitest";
import { fieldSuggestions, readFieldPackage } from "../src/document/field-changes.ts";
import { createProject, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { walkPageTurns } from "../src/document/walk-page.ts";
import { landed, walkBytes, walkOf, type KitNode } from "./walk-kit.ts";

const job = (): PlotDocument => createProject({ name: "Resend" });
const cam = (id: string, x: number, y: number, more: Partial<KitNode> = {}): KitNode => ({ id, tag: id.toUpperCase(), category: "Camera", x, y, ...more });
const at = (document: PlotDocument, id: string) => {
  const spot = document.devices.find((one) => one.suiteId === id)!.placement;
  if (spot.kind !== "placed") throw new Error(`${id} is not placed`);
  return spot;
};

describe("a page turned in Walkthru between two sends (KAL-1005)", () => {
  it("puts a new device where it is on the plan the job already holds", async () => {
    const first = (await landed(job(), await walkOf({ nodes: [cam("c1", 0.2, 0.3)] }))).document;
    const turned = await walkBytes({ pages: [{ id: "page-1", turn: 90 }], nodes: [cam("c1", 0.2, 0.3), cam("c2", 0.2, 0.3)] });
    const { readWalkFile } = await import("../src/document/walk-import.ts");
    const after = (await landed(first, readWalkFile(turned))).document;
    // Walkthru measures on the upright page, so both Nodes are on one spot there, and here too.
    expect(at(after, "c2").xIn).toBeCloseTo(at(after, "c1").xIn, 6);
    expect(at(after, "c2").yIn).toBeCloseTo(at(after, "c1").yIn, 6);
    // Import field changes reads the same file the same way: nothing moved.
    const moves = fieldSuggestions(after, readFieldPackage(turned), await walkPageTurns(turned, allSheets(after))).suggestions.filter((one) => one.kind === "move");
    expect(moves).toEqual([]);
  });
});
