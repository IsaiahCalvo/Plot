import { describe, expect, it } from "vitest";
import { doorLoads, hasLatchRetraction, localExitSupply } from "../src/document/panel-layout/budget.ts";
import { exitDevice } from "../src/document/typical-gen/index.ts";
import type { Device } from "../src/document/device.ts";
import type { JobDoor } from "../src/document/panel-layout/doors.ts";
import type { Landing } from "../src/document/panel-layout/build.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";

const spec = (qel: boolean) => ({ parts: [exitDevice({ qel })], cables: [] }) as unknown as TypicalSpec;
const door = (qel: boolean, exitSupply = ""): JobDoor => {
  const lead = { id: "d", name: "D-1-01", fields: exitSupply ? { exitSupply } : {} } as unknown as Device;
  return { id: "d", name: "D-1-01", floor: 1, lead, members: [lead], wiring: spec(qel), panelText: "" };
};
const landing = (d: JobDoor) => ({ door: d, board: null, port: 0, lockOutput: null, dryLock: true }) as Landing;

describe("a latch-retraction exit device's own supply, per door (Isaiah, 2026-10-02)", () => {
  it("is on by default for a QEL exit device, and off when he says the main supply has room", () => {
    expect(hasLatchRetraction(spec(true))).toBe(true);
    expect(hasLatchRetraction(spec(false))).toBe(false);
    expect(localExitSupply(door(true))).toBe(true);
    expect(localExitSupply(door(true, "Off"))).toBe(false);
    expect(localExitSupply(door(false))).toBe(false);
  });

  it("keeps the exit device off the panel's budget while its own supply powers it", () => {
    expect(doorLoads(landing(door(true))).some((l) => /Exit Device/.test(l.what))).toBe(false);
    expect(doorLoads(landing(door(true, "Off"))).some((l) => /Exit Device/.test(l.what))).toBe(true);
  });
});
