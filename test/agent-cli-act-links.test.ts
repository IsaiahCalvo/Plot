import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * The first-wave actions with no named command (model-linking's equipment
 * and cable runs) still work through `plot act`, each as one undo step.
 */

const { ok, fails, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--cable", "A1");
});

const doc = () => readPlot(path.join(root(), FILE)).document;
const act = (action: object) => ok("act", JOB, "--action", JSON.stringify(action));

describe("plot act: model-linking's equipment and cable runs", () => {
  it("adds a switch, lands the camera's cable on port 12, labels and routes it, then undoes", async () => {
    const closetId = doc().closets![0]!.id;
    const camera = doc().devices[0]!;
    const run = doc().cableRuns!.find((item) => item.a.kind === "device" && item.a.deviceId === camera.id)!;
    expect(run).toBeDefined();

    await act({ type: "addEquipment", equipment: { id: "sw1", kind: "switch", name: "SW1", closetId, portCount: 48 } });
    await act({ type: "editEquipment", equipmentId: "sw1", patch: { name: "SW-1" } });
    expect(doc().equipment!.find((e) => e.id === "sw1")?.name).toBe("SW-1");

    await act({ type: "landRun", runId: run.id, on: { equipmentId: "sw1" }, port: "12" });
    expect(doc().cableRuns!.find((r) => r.id === run.id)!.b).toEqual({ kind: "port", equipmentId: "sw1", port: "12" });
    await act({ type: "setRunLabel", runId: run.id, label: "C-1-01-A" });
    await act({ type: "setRunPathway", runId: run.id, pathway: { legs: [{ sheetId: "B1", points: [{ xIn: 5, yIn: 5 }, { xIn: 1, yIn: 5 }] }] } });
    expect(doc().cableRuns!.find((r) => r.id === run.id)).toMatchObject({ label: "C-1-01-A", pathway: { legs: [expect.objectContaining({ sheetId: "B1" })] } });
    await act({ type: "setRunEnd", runId: run.id, end: "b", to: { kind: "open" } });
    expect(doc().cableRuns!.find((r) => r.id === run.id)!.b).toEqual({ kind: "open" });

    await act({ type: "addRun", run: { id: "tie", cableTypeId: null, cord: true, a: { kind: "port", equipmentId: "sw1", port: "1" }, b: { kind: "port", equipmentId: "sw1", port: "2" } } });
    expect(doc().cableRuns!.some((r) => r.id === "tie")).toBe(true);
    await act({ type: "deleteRun", runId: "tie" });
    expect(doc().cableRuns!.some((r) => r.id === "tie")).toBe(false);
    await act({ type: "deleteEquipment", equipmentId: "sw1" });
    expect(doc().equipment?.some((e) => e.id === "sw1") ?? false).toBe(false);

    await ok("undo", JOB);
    expect(doc().equipment!.some((e) => e.id === "sw1")).toBe(true);
  });

  it("says when an id points at nothing, and writes nothing", async () => {
    const before = readPlot(path.join(root(), FILE)).revision;
    expect((await fails("act", JOB, "--action", JSON.stringify({ type: "landRun", runId: "nope", on: { equipmentId: "x" } }))).error).toMatch(/^Plot did not make that change/);
    expect(readPlot(path.join(root(), FILE)).revision).toBe(before);
  });
});
