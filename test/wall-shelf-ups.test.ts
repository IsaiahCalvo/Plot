import { describe, expect, it } from "vitest";
import { closetUps, currentRows, injectorsOnUps } from "../src/document/wall-fields/draw-tables.ts";
import type { ClosetGear, GearItem } from "../src/document/wall-fields/gear.ts";

const item = (over: Partial<GearItem>): GearItem => ({ id: over.tag ?? "x", key: over.tag ?? "x", kind: "networkSwitch", tag: "SW-1", label: "Switch", partNumber: "P", lands: [], ...over }) as unknown as GearItem;
const gearOf = (wall: GearItem[], rack: GearItem[]): ClosetGear => ({ closet: { name: "MDF" }, wall, rack: { frame: item({ kind: "rack", tag: "RACK-1" }), items: rack }, runs: [], warnings: [] }) as unknown as ClosetGear;

describe("a UPS on a wall shelf", () => {
  const sw = item({ tag: "SW-1", partNumber: "SW48", amps: 4.6 });
  const poe = item({ kind: "poeInjector", tag: "POE-1", partNumber: "ACC-POE-90W-NA", amps: 0.75 });
  const shelf = item({ kind: "ups", tag: "UPS-1", partNumber: "LENSUPS1500a" });

  it("feeds the rack and the injectors, as one in the rack does", () => {
    const gear = gearOf([shelf, poe], [sw]);
    expect(closetUps(gear)).toBe(shelf);
    expect(injectorsOnUps(gear)).toEqual([poe]);
    const { rows, total } = currentRows(gear);
    expect(rows).toEqual([["UPS-1, LENSUPS1500a (feeds the rack)", "5.35 A"]]);
    expect(total).toBeCloseTo(5.35);
  });

  it("a rack with no UPS at all still counts in the closet's total", () => {
    const { rows, total } = currentRows(gearOf([poe], [sw]));
    expect(rows).toEqual([["POE-1, ACC-POE-90W-NA", "0.75 A"], ["Rack equipment (no UPS)", "4.60 A"]]);
    expect(total).toBeCloseTo(5.35);
  });
});
