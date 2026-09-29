import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { findInProject } from "../src/sheet/find-search.ts";
import { applyVertexOp, canClearVertices, nearestSide, vertexSpec, type VertexOp } from "../src/document/vertex-edit.ts";
import { historyLabel, nameTheStep } from "../src/document/history.ts";

/**
 * The seventh review's leftovers: Find reads the grid's rooms, the vertex menu,
 * the revisions list and the lock. Browser walks are in
 * `review7-leftovers-walk.test.ts`.
 */

function camerasOn(count: number) {
  let document = applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  for (let i = 0; i < count; i += 1) {
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3 + i, yIn: 3 } });
  }
  return document;
}

const tags = (hits: ReturnType<typeof findInProject>): string[] => hits.map((hit) => (hit.kind === "device" ? `${hit.tag} ${hit.field} ${hit.value}` : `Note ${hit.number}`));

describe("Find reads the rooms the Schedule grid shows", () => {
  it("matches a blank Location by the plan's room, and a typed Location wins", () => {
    let document = camerasOn(10);
    const [a, b, c] = document.devices;
    document = applyAction({ document, action: { type: "editScheduleField", deviceId: c!.id, field: "location", value: "Office 104" } });
    const rooms = new Map([
      [a!.id, "Library 103"],
      [b!.id, "Kitchen 107"],
      [c!.id, "Library 103"],
    ]);
    expect(tags(findInProject(document, "library", 40, rooms))).toEqual(["C-1-01 Location Library 103"]);
    expect(tags(findInProject(document, "kitchen", 40, rooms))).toEqual(["C-1-02 Location Kitchen 107"]);
    expect(tags(findInProject(document, "office", 40, rooms))).toEqual(["C-1-03 Location Office 104"]);
    // Without the rooms, Find reads only what is typed.
    expect(findInProject(document, "library")).toEqual([]);
  });

  it("keeps the exact tag rules: C-1-01 is not C-1-10", () => {
    const document = camerasOn(10);
    const rooms = new Map(document.devices.map((device) => [device.id, "Corridor C-1-10 side"]));
    const hits = findInProject(document, "C-1-01", 40, rooms);
    expect(hits.map((hit) => (hit.kind === "device" ? hit.tag : ""))).toEqual(["C-1-01"]);
    expect(findInProject(document, "c101", 40, rooms).map((hit) => (hit.kind === "device" ? hit.tag : ""))).toEqual(["C-1-01"]);
    // A tag hit shows the room on its second line when nothing else is typed.
    expect(hits[0]?.kind === "device" && hits[0].value).toBe("Corridor C-1-10 side");
  });
});

describe("the vertex menu (draw.io's waypoint menu)", () => {
  const poly = { kind: "polyline" as const, closed: false, points: [{ xIn: 0, yIn: 0 }, { xIn: 2, yIn: 0 }, { xIn: 2, yIn: 2 }, { xIn: 4, yIn: 2 }] };

  it("adds a point where he pressed on a side, and deletes and straightens", () => {
    const spec = vertexSpec(poly)!;
    const side = nearestSide(spec, { xIn: 1, yIn: 0.1 })!;
    expect(side.after).toBe(0);
    expect(side.point).toEqual({ xIn: 1, yIn: 0 });
    const added = applyVertexOp(poly, { op: "insert", after: side.after, point: side.point });
    expect(added.kind === "polyline" && added.points.length).toBe(5);
    const removed = applyVertexOp(poly, { op: "remove", index: 1 });
    expect(removed.kind === "polyline" && removed.points).toEqual([{ xIn: 0, yIn: 0 }, { xIn: 2, yIn: 2 }, { xIn: 4, yIn: 2 }]);
    expect(canClearVertices(spec)).toBe(true);
    const straight = applyVertexOp(poly, { op: "clear" });
    expect(straight.kind === "polyline" && straight.points).toEqual([{ xIn: 0, yIn: 0 }, { xIn: 4, yIn: 2 }]);
    expect(() => applyVertexOp(straight, { op: "clear" })).toThrow(/no bends/);
  });

  it("keeps a closed Shape's three corners and a Line's two ends", () => {
    const tri = { kind: "polyline" as const, closed: true, points: [{ xIn: 0, yIn: 0 }, { xIn: 2, yIn: 0 }, { xIn: 1, yIn: 2 }] };
    expect(() => applyVertexOp(tri, { op: "remove", index: 0 })).toThrow(/at least 3/);
    expect(canClearVertices(vertexSpec(tri)!)).toBe(false);
    const bent = { kind: "line" as const, a: { xIn: 0, yIn: 0 }, b: { xIn: 4, yIn: 0 }, mid: { xIn: 2, yIn: 1 } };
    const line = applyVertexOp(bent as never, { op: "clear" });
    expect(line.kind === "line" && line.mid).toBeNull();
  });

  it("names each menu step in History", () => {
    const job = applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const step = (op: VertexOp): string => {
      const action = { type: "editShapeVertex" as const, sheetId: "B1", shapeId: "x", op };
      return nameTheStep(historyLabel(action)!, action, job, job);
    };
    expect(step({ op: "insert", after: 0, point: { xIn: 1, yIn: 0 } })).toBe("Add point");
    expect(step({ op: "remove", index: 1 })).toBe("Delete point");
    expect(step({ op: "clear" })).toBe("Straighten");
    expect(step({ op: "move", index: 1, point: { xIn: 1, yIn: 0 } })).toBe("Edit vertex");
  });
});
