import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { deviceField } from "../src/document/device.ts";
import { findInProject } from "../src/sheet/find-search.ts";

/**
 * Davion gap 21: the tag a Device had on the drawings he rebuilt from
 * (IPC-1-1, IDS-11) has a field of its own, Old tag, so it no longer goes in
 * the Description and prints as the Device Type. Find a Device finds it; no
 * page prints it.
 */
const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));

describe("a Device's old tag", () => {
  it("is its own field, kept through a save, and Find a Device finds the Device by it", () => {
    let doc = demo();
    const device = doc.devices[0]!;
    doc = applyAction({ document: doc, action: { type: "editScheduleField", deviceId: device.id, field: "oldTag", value: "IPC-1-1" } });
    const again = parsePlot(JSON.stringify(doc));
    expect(deviceField(again.devices[0]!, "oldTag")).toBe("IPC-1-1");
    expect(again.devices[0]!.description).toBe(device.description);
    const hit = findInProject(again, "ipc-1-1")[0] as { tag?: string; field?: string } | undefined;
    expect(hit?.tag).toBe(device.name);
    expect(hit?.field).toBe("Old tag");
  });
});
