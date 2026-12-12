// One answer shared by every schedule's watch on the same job (device-reads.ts sharedAnswer).
import { describe, expect, it } from "vitest";
import { sameReads, sharedAnswer, watchDeviceReads } from "../src/document/set-schedules/device-reads.ts";
import type { Device } from "../src/document/device.ts";

const device = (id: string, location: string) => ({ id, fields: { location } }) as unknown as Device;
const job = { devices: [device("a", "Lobby"), device("b", "Gym")], typicals: [] };

describe("sharedAnswer", () => {
  it("works the answer out once for two watches, and each watch notes its reads", () => {
    let runs = 0;
    const locations = sharedAnswer((host: typeof job) => (runs++, host.devices.map((one) => one.fields?.location).join(",")));
    const first = watchDeviceReads(job, (watched) => locations(watched));
    const second = watchDeviceReads(job, (watched) => locations(watched));
    expect([first.value, second.value, runs]).toEqual(["Lobby,Gym", "Lobby,Gym", 1]);
    const moved = { ...job, devices: [job.devices[0]!, device("b", "Hall")] };
    expect(sameReads(first.reads, moved)).toBe(false);
    expect(sameReads(second.reads, moved)).toBe(false);
    expect(sameReads(second.reads, { ...job })).toBe(true);
  });

  it("works it out again for a job of the schedule's own making", () => {
    let runs = 0;
    const count = sharedAnswer((host: typeof job) => (runs++, host.devices.length));
    watchDeviceReads(job, (watched) => count(watched));
    expect(watchDeviceReads(job, (watched) => count({ ...watched, devices: watched.devices.slice(1) })).value).toBe(1);
    expect(runs).toBe(2);
  });
});
