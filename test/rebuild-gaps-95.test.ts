import { describe, expect, it } from "vitest";
import { assignDoors, type JobDoor, type JobPanel } from "../src/document/panel-layout/doors.ts";

/** ClickUp rebuild job 95 (Whippany Actuation) gap 1: existing doors took every port of the new AC43. */
describe("rebuild gap 95-1", () => {
  const at = (id: string, x: number, status?: string) => ({ id, name: id, buildingFloor: 1, placement: { kind: "placed", sheetId: "B01", x, y: 0 }, fields: {}, ...(status ? { status } : {}) }) as never;
  const door = (id: string, x: number, status?: string): JobDoor => ({ id, name: id, floor: 1, lead: at(id, x, status), members: [], panelText: "" }) as never;
  const panel = (status?: string): JobPanel => ({ tag: "ACP-1-01", device: at("acp", 0, status), family: "verkada", model: "AC43", room: "" }) as never;

  it("an existing door takes no port on a new panel, and still lands on an existing one", () => {
    const doors = [door("new", 1), door("old1", 2, "existing"), door("old2", 3, "existing")];
    const onNew = assignDoors(doors, [panel()]);
    expect([...onNew.keys()]).toEqual(["new"]);
    const onOld = assignDoors(doors, [panel("existing")]);
    expect([...onOld.keys()].sort()).toEqual(["new", "old1", "old2"]);
  });
});
