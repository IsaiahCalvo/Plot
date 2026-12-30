// One answer shared by every schedule's watch on the same job (device-reads.ts sharedAnswer).
import { describe, expect, it } from "vitest";
import { sameReads, sharedAnswer, sharedOverItems, watchDeviceReads } from "../src/document/set-schedules/device-reads.ts";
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

  it("keeps the answer over an edit of a part it never read, and drops it for one it did (KAL-1016)", () => {
    let runs = 0;
    const locations = sharedAnswer((host: typeof job) => (runs++, host.devices.map((one) => one.fields?.location).join(",")));
    expect(locations(job)).toBe("Lobby,Gym");
    // The desk writes where a tag sits on each Device at the first look at its Page.
    const seen = { ...job, devices: job.devices.map((one) => ({ ...one, tagKept: { dxIn: 1 } }) as unknown as Device) };
    expect([locations(seen), runs]).toEqual(["Lobby,Gym", 1]);
    expect([watchDeviceReads(seen, (watched) => locations(watched)).value, runs]).toEqual(["Lobby,Gym", 1]);
    const moved = { ...seen, devices: [seen.devices[0]!, device("b", "Hall")] };
    expect([locations(moved), runs]).toEqual(["Lobby,Hall", 2]);
    // Another part of the job is a change whatever the Devices are.
    expect([locations({ ...moved, typicals: [], extra: 1 } as typeof job), runs]).toEqual(["Lobby,Hall", 3]);
  });

  it("works a long answer out a turn at a time, and whoever asks before it is done gets the whole of it (KAL-1016)", () => {
    let steps = 0;
    const work = function* (host: typeof job): Generator<void, string> {
      const out: string[] = [];
      for (const one of host.devices) {
        steps += 1;
        out.push(one.fields?.location ?? "");
        yield;
      }
      return out.join(",");
    };
    const inTurns = sharedAnswer(work);
    expect([inTurns.warm(job, () => false), steps]).toEqual([true, 1]);
    // Asked half way: the rest is done, and nothing twice.
    expect([inTurns(job), steps]).toEqual(["Lobby,Gym", 2]);
    expect(inTurns.warm(job, () => false)).toBe(false);
    // Half done when the job changes: begun again for the new one, with its own reads.
    const next = { ...job, devices: [device("a", "Office"), job.devices[1]!] };
    expect(inTurns.warm(next, () => false)).toBe(true);
    const last = { ...job, devices: [device("a", "Stair"), job.devices[1]!] };
    while (inTurns.warm(last, () => false)) { /* a turn */ }
    const { value, reads } = watchDeviceReads(last, (watched) => inTurns(watched));
    expect(value).toBe("Stair,Gym");
    expect(sameReads(reads, next)).toBe(false);
    expect(sameReads(reads, { ...last })).toBe(true);
  });
});

describe("sharedOverItems", () => {
  type Rooms = { readonly gym: Device; readonly names: string[] };
  const make = () => {
    const count = { runs: 0 };
    const rooms = sharedOverItems((host: typeof job): Rooms => (count.runs++, { gym: host.devices.find((one) => one.fields?.location === "Gym")!, names: host.devices.map((one) => one.id) }), (host) => [host.typicals.length]);
    return { count, rooms };
  };

  it("hands each job its own Devices, worked out once", () => {
    const { count, rooms } = make();
    expect(rooms(job).gym).toBe(job.devices[1]);
    // A new Device object with nothing changed that was read: the answer holds the new one.
    const seen = { ...job, devices: job.devices.map((one) => ({ ...one, tagKept: 1 }) as unknown as Device) };
    expect(rooms(seen).gym).toBe(seen.devices[1]);
    expect(count.runs).toBe(1);
  });

  it("a watch notes what it reads of the answer's Devices", () => {
    const { count, rooms } = make();
    rooms(job);
    const { value, reads } = watchDeviceReads(job, (watched) => (rooms(watched).gym as unknown as { description?: string }).description);
    expect([value, count.runs]).toEqual([undefined, 1]);
    const written = { ...job, devices: [job.devices[0]!, { ...job.devices[1]!, description: "Big" } as Device] };
    expect(sameReads(reads, written)).toBe(false);
    expect(sameReads(reads, { ...job, devices: [{ ...job.devices[0]!, description: "Small" } as Device, job.devices[1]!] })).toBe(true);
  });

  it("is worked out again when a part it read changes", () => {
    const { count, rooms } = make();
    rooms(job);
    const moved = { ...job, devices: [device("a", "Gym"), device("b", "Hall")] };
    expect(rooms(moved).gym).toBe(moved.devices[0]);
    expect(count.runs).toBe(2);
  });
});
