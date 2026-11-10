import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlot } from "../src/document/index.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import type { SetScheduleHost } from "../src/document/set-schedules/table.ts";

/**
 * Content check, South Amboy, 2026-11-10: a new cable code typed on a door contact emptied its To cell on the Cable Schedule.
 */
const doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const host = doc as unknown as SetScheduleHost;

describe("a cable typed on a Device in place of its Typical's", () => {
  it("keeps the row's To", () => {
    const before = cableRunsOf(host);
    // A Device with one wired run that says where it goes, and a code its Typical does not use.
    const counts = new Map<string, number>();
    for (const run of before) counts.set(run.deviceId, (counts.get(run.deviceId) ?? 0) + 1);
    const run = before.find((item) => item.fromWiring && item.to && counts.get(item.deviceId) === 1)!;
    expect(run).toBeTruthy();
    const type = doc.cableTypes.find((item) => item.code.toUpperCase() !== run.code.toUpperCase())!;
    const other = type.code;
    // A job that keeps its runs sets the type on the run; one that does not, on the Device.
    const swapped = {
      ...host,
      cableRuns: (doc.cableRuns ?? []).map((one) => (one.a.kind === "device" && one.a.deviceId === run.deviceId && one.cableTypeId ? { ...one, cableTypeId: type.id } : one)),
      devices: host.devices.map((device) => (device.id === run.deviceId ? { ...device, cable: { kind: "list", items: [{ cableTypeId: type.id, count: 1 }], override: true } } : device)),
    } as unknown as SetScheduleHost;
    const after = cableRunsOf(swapped).filter((item) => item.deviceId === run.deviceId);
    expect(after).toHaveLength(1);
    expect(after[0]!.code).toBe(other);
    expect(after[0]!.to).toBe(run.to);
    // Other conductors: where each lands is not known, and Issue still flags the cable.
    expect(after[0]!.fromWiring).toBe(false);
  });
});
