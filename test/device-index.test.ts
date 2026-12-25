import { describe, expect, it } from "vitest";
import type { Device } from "../src/document/device.ts";
import { deviceById, deviceNamed, devicesNamedLoosely } from "../src/document/device-index.ts";

const device = (id: string, name: string): Device => ({ id, name }) as unknown as Device;

describe("a job's Devices by id and by name", () => {
  const list = [device("a", "AMP-1-01"), device("b", " amp-1-01 "), device("c", "CAM-1-01"), device("a", "Twin")];

  it("gives what find gives: the first of an id, the first of a name", () => {
    expect(deviceById(list, "a")).toBe(list[0]);
    expect(deviceById(list, "c")).toBe(list.find((item) => item.id === "c"));
    expect(deviceById(list, "z")).toBeUndefined();
    expect(deviceNamed(list, "AMP-1-01")).toBe(list[0]);
    expect(deviceNamed(list, "amp-1-01")).toBeUndefined();
  });

  it("lists every Device of a name, whatever its case or spaces, in list order", () => {
    expect(devicesNamedLoosely(list, "amp-1-01")).toEqual([list[0], list[1]]);
    // A Device asking for its own name gets the other one, as the Switch field's lookup needs.
    expect(devicesNamedLoosely(list, "amp-1-01").find((item) => item.id !== "a")).toBe(list[1]);
    expect(devicesNamedLoosely(list, "none")).toEqual([]);
  });

  it("answers for the list it is handed: an edited job is a new list", () => {
    const edited = [device("a", "AMP-1-02"), ...list.slice(1)];
    expect(deviceNamed(edited, "AMP-1-01")).toBeUndefined();
    expect(deviceNamed(edited, "AMP-1-02")).toBe(edited[0]);
    expect(deviceNamed(list, "AMP-1-01")).toBe(list[0]);
  });

  it("reads no name to answer by id, so a watched schedule that asks only by id keeps when a Device is renamed", () => {
    const read: string[] = [];
    const watched = list.map((item) => new Proxy(item, { get: (target, key, receiver) => { read.push(String(key)); return Reflect.get(target, key, receiver); } }));
    deviceById(watched, "c");
    expect(read).not.toContain("name");
  });
});
