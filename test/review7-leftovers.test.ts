import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { findInProject } from "../src/sheet/find-search.ts";
import { applyVertexOp, canClearVertices, nearestSide, vertexSpec, type VertexOp } from "../src/document/vertex-edit.ts";
import { historyLabel, nameTheStep } from "../src/document/history.ts";
import { addRevision, deleteRevision, moveRevision, packRevisions, usedRevisions } from "../src/document/revisions.ts";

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

const tags = (hits: ReturnType<typeof findInProject>): string[] => hits.map((hit) => (hit.kind === "device" ? `${hit.tag} ${hit.field} ${hit.value}` : hit.kind === "note" ? `Note ${hit.number}` : hit.text));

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

describe("the revisions list in the Title block panel", () => {
  const job = () => applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  const rowsOf = (document: ReturnType<typeof job>) => document.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === "B1")!.titleBlock.revisions;
  const setRows = (document: ReturnType<typeof job>, value: ReturnType<typeof addRevision>) => {
    const action = { type: "editTitleBlockField" as const, sheetId: "B1", edit: { field: "revisions" as const, value } };
    const next = applyAction({ document, action });
    return { next, name: nameTheStep(historyLabel(action)!, action, document, next) };
  };
  const day = new Date(2026, 8, 29);

  it("adds the next number with today's date and the last initials, one step each", () => {
    let document = job();
    let step = setRows(document, addRevision(rowsOf(document), day));
    expect(step.name).toBe("Add revision 0");
    document = applyAction({ document: step.next, action: { type: "editTitleBlockField", sheetId: "B1", edit: { field: "revision", row: 0, column: "by", value: "IC" } } });
    step = setRows(document, addRevision(rowsOf(document), day));
    expect(step.name).toBe("Add revision 1");
    expect(rowsOf(step.next).slice(0, 2)).toEqual([
      { number: "0", date: "09/29/26", description: "", by: "IC" },
      { number: "1", date: "09/29/26", description: "", by: "IC" },
    ]);
    expect(rowsOf(step.next)).toHaveLength(5);
  });

  it("moves and deletes rows, packs them into the strip's slots, and refuses a sixth", () => {
    let rows = rowsOf(job());
    for (let i = 0; i < 5; i += 1) rows = addRevision(rows, day);
    expect(() => addRevision(rows, day)).toThrow(/holds 5/);
    const moved = moveRevision(rows, 3, 0);
    expect(moved.map((row) => row.number)).toEqual(["3", "0", "1", "2", "4"]);
    const gone = deleteRevision(moved, 1);
    expect(gone.map((row) => row.number)).toEqual(["3", "1", "2", "4", ""]);
    // A row typed on the paper in slot 3 with gaps above comes into the list in order.
    const sparse = [...rowsOf(job())];
    sparse[3] = { number: "7", date: "", description: "Late", by: "" };
    expect(usedRevisions(sparse).map((item) => item.slot)).toEqual([3]);
    expect(packRevisions(sparse)[0]!.number).toBe("7");
  });

  it("names a move and a delete by the row's number", () => {
    let document = job();
    for (let i = 0; i < 3; i += 1) document = setRows(document, addRevision(rowsOf(document), day)).next;
    expect(setRows(document, moveRevision(rowsOf(document), 2, 0)).name).toBe("Move revision 2");
    expect(setRows(document, moveRevision(rowsOf(document), 0, 1)).name).toBe("Swap revision 0 and 1");
    expect(setRows(document, deleteRevision(rowsOf(document), 1)).name).toBe("Delete revision 1");
    const cell = { type: "editTitleBlockField" as const, sheetId: "B1", edit: { field: "revision" as const, row: 2, column: "date" as const, value: "10/01/26" } };
    expect(nameTheStep(historyLabel(cell)!, cell, document, applyAction({ document, action: cell }))).toBe("Edit revision 2: Date");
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
    expect(step({ op: "move", index: 1, point: { xIn: 1, yIn: 0 } })).toBe("Edit a point");
  });
});
