import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import type { WallGeom } from "../src/document/walls.ts";
import { librarySymbol, LIBRARY_SYMBOLS } from "../src/library/catalog.ts";
import { openingFactFor, wallDropFor } from "../src/sheet/library-opening.ts";

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: Doc, ...actions: Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

function oneWall(): Doc {
  const doc = applyAction({ document: createProject({ name: "N9" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return apply(doc, { type: "drawWalls", sheetId: S, points: [P(2, 2), P(10, 2)], thicknessIn: 0.2 });
}

describe("Libraries doors and windows on a Wall (N9)", () => {
  it("maps every Doors and Windows card to an Opening kind or to none", () => {
    const cards = LIBRARY_SYMBOLS.filter((s) => s.category === "Doors" || s.category === "Windows");
    expect(cards.length).toBeGreaterThan(10);
    expect(openingFactFor(librarySymbol("drawio-floorplan/door-left")!)).toEqual({ kind: "door", hinge: "start" });
    expect(openingFactFor(librarySymbol("drawio-floorplan/door-right")!)).toEqual({ kind: "door", hinge: "end" });
    expect(openingFactFor(librarySymbol("drawio-floorplan/door-double")!)?.kind).toBe("double");
    expect(openingFactFor(librarySymbol("drawio-floorplan/door-pocket")!)?.kind).toBe("sliding");
    expect(openingFactFor(librarySymbol("drawio-floorplan/window-bay")!)?.kind).toBe("window");
    expect(openingFactFor(librarySymbol("drawio-floorplan/door-revolving")!)).toBeNull();
  });

  it("a door dropped on a Wall becomes that Wall's Opening; off the Wall it is not", () => {
    const doc = oneWall();
    const sheet = findSheet(doc, S)!;
    const door = librarySymbol("drawio-floorplan/door-right")!;
    const on = wallDropFor({ symbol: door, sheet, at: P(6, 2.05), zoom: 1 });
    expect(on?.type).toBe("opening");
    if (on?.type !== "opening") return;
    const after = applyAction({ document: doc, action: on.action });
    const wall = findSheet(after, S)!.shapes.find((shape) => shape.id === on.wallId)!;
    const openings = (wall.geom as WallGeom).openings;
    expect(openings).toHaveLength(1);
    expect(openings[0]).toMatchObject({ kind: "door", hinge: "end" });
    expect(openings[0]!.offsetIn).toBeCloseTo(4, 1);
    expect(wallDropFor({ symbol: door, sheet, at: P(6, 5), zoom: 1 })).toBeNull();
  });

  it("a card with no Opening kind says so and stays a symbol", () => {
    const sheet = findSheet(oneWall(), S)!;
    const drop = wallDropFor({ symbol: librarySymbol("drawio-floorplan/door-revolving")!, sheet, at: P(6, 2), zoom: 1 });
    expect(drop?.type).toBe("no-kind");
    expect(wallDropFor({ symbol: librarySymbol(LIBRARY_SYMBOLS.find((s) => s.category === "Furniture")!.id)!, sheet, at: P(6, 2), zoom: 1 })).toBeNull();
  });
});
