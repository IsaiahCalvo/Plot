import path from "node:path";
import { describe, expect, it } from "vitest";
import { JOB, FILE, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { withPagingSpeakerJob, TIE_IN_HOME } from "../src/document/paging-speaker-detail.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import { keyWords } from "../src/document/typical-gen-input.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * NWR7 (blind test 05 round 3 gap 2): a speaker-only add-on's V01 drew a Nyquist amplifier in a wall cabinet with zone
 * notes, and its key named S86T725PG8WBR where the BOM buys LENSSPKR2's S86T725PG8WVR (KAL-737).
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "5,5", "--model", "LENSSPKR2");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,5", "--model", "LENSSPKR2");
});

const doc = (): PlotDocument => readPlot(path.join(root(), FILE)).document;
const speakerDetail = (job: PlotDocument) => {
  const speaker = job.devices.find((device) => device.name.startsWith("SPK"))!;
  const typical = job.typicals.find((one) => speaker.typical?.kind === "ref" && one.id === speaker.typical.typicalId)!;
  return { typical, shown: withPagingSpeakerJob(job, typical) };
};

describe("a speaker-only add-on's detail (KAL-737)", () => {
  it("names the speaker the BOM buys", () => {
    const { shown } = speakerDetail(doc());
    const lead = shown.parts.find((part) => part.key === 1)!;
    expect(keyWords(lead)).toMatch(/S86T725PG8WVR$/);
  });

  it("draws no amplifier, cabinet or zone words, and the line comes from the existing line", () => {
    const spec = typicalGenInput(speakerDetail(doc()).shown)!;
    expect(spec.parts.some((part) => part.kind === "amplifier")).toBe(false);
    expect(spec.parts.some((part) => part.label === "Wall Cabinet")).toBe(false);
    expect(spec.avLines?.every((line) => !line.from)).toBe(true);
    expect(spec.cables.find((cable) => cable.code === "U1")?.home).toBe(TIE_IN_HOME);
    const words = JSON.stringify([spec.notes, spec.operation]);
    expect(words).not.toMatch(/zone|Nyquist|amplifier channel/i);
    expect(words).toMatch(/Tie each new speaker into the nearest existing speaker line/);
  });

  it("a job with its own amplifier keeps the amplifier and zone words", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "2,2", "--zone", "1");
    const spec = typicalGenInput(speakerDetail(doc()).shown)!;
    expect(spec.parts.some((part) => part.kind === "amplifier")).toBe(true);
    expect(JSON.stringify(spec.notes)).not.toMatch(/Tie each new speaker/);
  });
});
