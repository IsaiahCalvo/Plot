import { describe, expect, it } from "vitest";
import { applyAction, createProject, scheduleRowsOf } from "../src/document/index.ts";
import { gridViewOf } from "../src/sheet/schedule-grid-map.ts";

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];

function apply(document: Doc, ...actions: Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

const drop = (blockId: string, xIn: number, yIn: number): Action => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn });

/** Two doors: one with a reader, contact and push button beside it, one far off; and a loose contact. */
function doors(): Doc {
  return apply(
    createProject({ name: "Doors" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    drop("block-d", 5, 5),
    drop("block-cr", 5.4, 5),
    drop("block-dc", 5, 5.3),
    drop("block-pb", 4.7, 5.2),
    drop("block-d", 15, 10),
    drop("block-dc", 25, 12),
  );
}

describe("Door Schedule lists doors", () => {
  it("gives each door one row naming the reader, contact and REX beside it", () => {
    const rows = scheduleRowsOf(doors(), "door");
    expect(rows.map((row) => row.tag)).toEqual(["D-1-01", "D-1-02", "DC-1-02"]);
    expect(rows[0]).toMatchObject({ reader: "CR-1-01", contact: "DC-1-01", rex: "PB-1-01" });
    expect(rows[1]).toMatchObject({ reader: "", contact: "", rex: "" });
  });

  it("ties hardware to the door its Door field names, wherever it sits", () => {
    let d = doors();
    const loose = d.devices.find((device) => device.name === "DC-1-02")!;
    d = apply(d, { type: "editScheduleField", deviceId: loose.id, field: "door", value: "D-1-02" });
    const rows = scheduleRowsOf(d, "door");
    expect(rows.map((row) => row.tag)).toEqual(["D-1-01", "D-1-02"]);
    expect(rows[1]!.contact).toBe("DC-1-02");
  });

  it("shows Reader, Contact and REX as read-only grid columns", () => {
    const view = gridViewOf(doors(), "door");
    const titles = view.columns.map((column) => column.title);
    expect(titles).toEqual(["Tag", "Type", "Page", "Door", "Reader", "Contact", "REX", "Location", "Lock Model", "Description", "Cable", "Typical", "Cable length", "Pathway"]);
    expect(view.columns.filter((column) => column.readOnly).map((column) => column.key)).toEqual(["sheet", "reader", "contact", "rex", "cableLength", "pathway"]);
    expect(view.cells[0]).toContain("CR-1-01");
  });
});
