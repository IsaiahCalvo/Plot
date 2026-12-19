import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlot } from "../src/document/index.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import type { SetScheduleHost } from "../src/document/set-schedules/table.ts";
import { withOldTags } from "../src/document/set-schedules/old-tags.ts";
import { supplyCheckNote } from "../src/document/panel-layout/schedules.ts";
import { poleBoxWords } from "../src/document/wall-fields/draw-enclosure.ts";

/**
 * Content check of the rebuilt jobs, 2026-11-10: a job held each Device's tag on the old drawings and no
 * page of the set printed it.
 */
const doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const host = doc as unknown as SetScheduleHost;

describe("old tags on the Device schedules", () => {
  it("print in a column beside the tag, only when the job holds one on that schedule", () => {
    const plain = setScheduleOf(host, "camera");
    expect(plain.columns.some((column) => column.key === "oldTag")).toBe(false);
    const camera = plain.groups[0]!.rows[0]!.deviceIds[0]!;
    const tagged = { ...host, devices: host.devices.map((device) => (device.id === camera ? { ...device, fields: { ...device.fields, oldTag: "FCAM-001" } } : device)) } as SetScheduleHost;
    const table = setScheduleOf(tagged, "camera");
    const at = table.columns.findIndex((column) => column.key === "oldTag");
    expect(table.columns[at - 1]!.key).toBe("tag");
    expect(table.columns[at]!.header).toBe("Old Tag");
    const row = table.groups[0]!.rows.find((item) => item.deviceIds[0] === camera)!;
    expect(row.cells[at]).toBe("FCAM-001");
    for (const group of table.groups) for (const item of group.rows) expect(item.cells).toHaveLength(table.columns.length);
    // A schedule none of whose rows has one keeps its columns.
    const other = withOldTags(tagged, { title: "T", columns: [{ key: "tag", header: "Tag", weight: 1 }], groups: [{ heading: "", rows: [{ deviceIds: ["none"], cells: ["X"] }] }] });
    expect(other.columns).toHaveLength(1);
  });
});

describe("the supply schedule's note on an unverified supply", () => {
  it("names AMAG only on an AMAG supply", () => {
    const note = (maker: string): string => supplyCheckNote({ maker, check: true });
    expect(note("AMAG")).toBe("AMAG publishes no rating sheet for this supply");
    expect(note("Altronix")).toBe("Verify ratings against the Altronix data sheet");
    expect(supplyCheckNote({ maker: "Altronix" })).toBe("");
  });
});

describe("a pole enclosure page", () => {
  it("names the switch the gear list names", () => {
    expect(poleBoxWords({ maker: "Altronix", partNumber: "NetWaySP4BTWPX" })).toBe("Altronix NetWaySP4BTWPX on a PMK2 pole kit");
    expect(poleBoxWords({ maker: "Altronix", partNumber: "NetWay4E1BTWPX" })).toBe("Altronix NetWay4E1BTWPX, on the pole");
  });
});
