import path from "node:path";
import { describe, expect, it } from "vitest";
import { JOB, FILE, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { withPagingSpeakerJob } from "../src/document/paging-speaker-detail.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * NWR7 (blind test 05 round 5 gap 3, KAL-805 item 6): the AV and Paging Schedule set all 24 speakers to 1 W @ 70 V,
 * but V01's third sample speaker read "Tap: 2 W @ 70 V" (the library's mixed-loop example). An installer could set a
 * 2 W tap from it. When every speaker on the Typical takes one tap, every sample speaker now shows that tap.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "5,5", "--model", "LENSSPKR2");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,5", "--model", "LENSSPKR2");
});

const doc = (): PlotDocument => readPlot(path.join(root(), FILE)).document;
const speakers = () => {
  const job = doc();
  const speaker = job.devices.find((device) => device.name.startsWith("SPK"))!;
  const typical = job.typicals.find((one) => speaker.typical?.kind === "ref" && one.id === speaker.typical.typicalId)!;
  const spec = typicalGenInput(withPagingSpeakerJob(job, typical))!;
  const drawn = spec.parts.filter((part) => part.kind === "speaker");
  const landed = spec.cables.flatMap((cable) => cable.conductors.flatMap((c) => c.to.map((r) => `${r.part}.${r.terminal}`)));
  return { drawn, spec, landed, names: job.devices.filter((d) => d.name.startsWith("SPK")).map((d) => d.name) };
};

describe("sample speakers show the job's tap (KAL-805 item 6)", () => {
  it("draws every sample speaker at 1 W when every speaker is 1 W", () => {
    const { drawn, spec, landed } = speakers();
    expect(drawn.length).toBeGreaterThan(1);
    expect(drawn.map((part) => part.tapText)).toEqual(drawn.map(() => "Tap: 1 W @ 70 V"));
    expect(drawn.map((part) => part.tapTerminal)).toEqual(drawn.map(() => "1W"));
    expect(spec.avLines!.flatMap((line) => line.drops.map((drop) => drop.lands[0]))).toEqual(spec.avLines!.flatMap((line) => line.drops.map(() => "1W")));
    expect(landed.filter((at) => /^SPK\d*\.\d/.test(at)).every((at) => at.endsWith(".1W"))).toBe(true);
  });

  it("follows a tap typed on every speaker", async () => {
    const { names } = speakers();
    for (const name of names) await ok("schedule", "set", JOB, "av", "--row", name, "--col", "Tap", "--value", "1/2");
    const { drawn } = speakers();
    expect(drawn.map((part) => part.tapText)).toEqual(drawn.map(() => "Tap: 1/2 W @ 70 V"));
  });

  it("keeps the library's mixed taps when the job's speakers differ", async () => {
    const { names } = speakers();
    await ok("schedule", "set", JOB, "av", "--row", names[0]!, "--col", "Tap", "--value", "2");
    const { drawn } = speakers();
    expect(new Set(drawn.map((part) => part.tapText)).size).toBeGreaterThan(1);
  });
});
