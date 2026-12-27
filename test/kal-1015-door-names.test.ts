import { describe, expect, it } from "vitest";
import { doorNameBook, doorRoleOf } from "../src/document/door-schedule.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import type { Device } from "../src/document/device.ts";

/** KAL-1015: a walk's door has one name on the plan, the riser, the Door Schedule and the panel pages. */
const { stencil } = newProjectDocument({ name: "School", firstPlan: false }) as any;
const door = (id: string, name: string, sequence: number, blockId?: string): Device => ({ id, name, blockId: blockId ?? reader.id, seriesId: "s", sequence, buildingFloor: 3, fields: {} }) as unknown as Device;
const reader: { id: string } = stencil.blocks.find((block: any) => doorRoleOf(stencil, door("x", "x", 1, block.id)) === "reader")!;
const names = (devices: Device[], held = new Map<string, number>()) => [...doorNameBook(stencil, devices, held)].sort().map(([, name]) => name);

describe("a door called by a name", () => {
  it("keeps the name its plan shows, and a numbered tag still reads as a door point", () => {
    expect(names([door("a", "Card reader 5", 1), door("b", "CR-3-02", 2)])).toEqual(["Card reader 5", "D-3-02"]);
  });
  it("leaves codes as they were", () => {
    expect(names([door("a", "CR-3-EL", 1)])).toEqual(["D-3-01"]);
  });
  it("never gives two doors one name", () => {
    expect(new Set(names([door("a", "Front door", 1), door("b", "Front door", 2)])).size).toBe(2);
  });
  it("keeps the number a door was issued with", () => {
    expect(names([door("a", "Card reader 5", 1)], new Map([["a", 1]]))).toEqual(["D-3-01"]);
  });
});
