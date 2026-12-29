import path from "node:path";
import { describe, expect, it } from "vitest";
import { withEdcBlockDefaults } from "../src/document/block-defaults.ts";
import { deviceField } from "../src/document/device.ts";
import type { PlotAction, PlotDocument } from "../src/document/index.ts";
import { withPagingSpeakerJob } from "../src/document/paging-speaker-detail.ts";
import { pagingChecks } from "../src/document/systems/paging-check.ts";
import { gymHornTap } from "../src/document/systems/place-amps.ts";
import { speakerTaps } from "../src/document/systems/speaker-taps.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

/**
 * A gym horn starts at 15 W only when its own part has that setting, and Plot says so when it does not know a speaker's
 * settings (KAL-1035; Isaiah, 2026-12-29: "Wouldn't the speaker be able to tell us?").
 */

type One = { at: string; tap?: string; model?: string; zone?: string; status?: string; block?: string; };
const step = (doc: PlotDocument, action: unknown): PlotDocument => act(doc, action as PlotAction);

function job(rows: readonly One[]): PlotDocument {
  const base = schoolJob(1, { cameras: 0, doors: 0 });
  let doc = withClosets({ ...base, stencil: withEdcBlockDefaults(base.stencil) }, [{ id: "mdf", name: "MDF", floor: 1 }]);
  doc = step(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1", at: { xIn: 12, yIn: 12 } });
  rows.forEach((one, n) => {
    doc = step(doc, { type: "dropDevice", sheetId: "B1", blockId: one.block ?? "block-hrn", xIn: 2 + n * 1.5, yIn: 3 });
    const id = doc.devices.at(-1)!.id;
    for (const [field, value] of Object.entries({ location: one.at, tap: one.tap, zone: one.zone, model: one.model })) if (value !== undefined) doc = step(doc, { type: "editScheduleField", deviceId: id, field, value });
    if (one.status) doc = step(doc, { type: "setDeviceStatus", deviceIds: [id], status: one.status });
  });
  return doc;
}
const placed = (rows: readonly One[]): PlotDocument => step(job(rows), { type: "placeAmps" });
const taps = (doc: PlotDocument): string[] => doc.devices.filter((d) => /^(HRN|SPK)/.test(d.name)).map((d) => deviceField(d, "tap"));
const said = (doc: PlotDocument): string[] => pagingChecks(doc as never).filter((f) => /^paging:tap/.test(f.key)).map((f) => `${f.level}: ${f.text}`);
const detail = (doc: PlotDocument) => {
  const horn = doc.devices.find((d) => d.name.startsWith("HRN"))!;
  const typical = doc.typicals.find((t) => horn.typical?.kind === "ref" && t.id === horn.typical.typicalId)!;
  const out = withPagingSpeakerJob(doc, typical);
  return { tap: typicalGenInput(out)!.parts.find((p) => p.kind === "horn")!.tapText, note: out.notes[0] };
};

describe("gym horns start at 15 W", () => {
  it("only in a gym, and never over a tap he typed", () => {
    expect(taps(placed([{ at: "Gym" }, { at: "Gymnasium", tap: "7.5" }, { at: "Gym Office" }, { at: "Exterior by Gym" }, { at: "Warehouse" }]))).toEqual(["15 W @ 70 V", "7.5", "", "", ""]);
  });
  it("only when that horn's own part has 15 W", () => {
    const doc = job([{ at: "Gym" }, { at: "Gym", model: "BDT30A" }, { at: "Gym", model: "Acme H-20" }, { at: "Gym", model: "A6T" }]);
    expect(doc.devices.filter((d) => d.name.startsWith("HRN")).map((d) => gymHornTap(doc, d))).toEqual(["15 W @ 70 V", "15 W @ 70 V", null, null]);
    expect(taps(step(doc, { type: "placeAmps" }))).toEqual(["15 W @ 70 V", "15 W @ 70 V", "", ""]);
  });
  it("on a 25 V zone, at 25 V", () => {
    const doc = job([{ at: "Gym", zone: "1 Gym", tap: "7.5 W @ 25 V" }, { at: "Gym", zone: "1 Gym" }]);
    expect(gymHornTap(doc, doc.devices.at(-1)!)).toBe("15 W @ 25 V");
  });
  it("leaves the owner's own horn alone, and a new one on its line", () => {
    const doc = job([{ at: "Gym", zone: "1 Gym", status: "existing" }, { at: "Gym", zone: "1 Gym" }]);
    expect(doc.devices.filter((d) => d.name.startsWith("HRN")).map((d) => gymHornTap(doc, d))).toEqual([null, null]);
  });
});

describe("the tap check reads the speaker's own sheet", () => {
  it("warns about a tap the horn does not have on its line", () => {
    expect(said(job([{ at: "Gym", zone: "1", tap: "10" }]))).toEqual(["warn: HRN-1-01's tap 10 W is not one its speaker has (15 W, 7.5 W, 3.8 W, 1.8 W, 0.9 W)."]);
    expect(said(job([{ at: "Gym", zone: "1", tap: "3.8 W @ 25 V" }]))).toEqual(["warn: HRN-1-01's tap 3.8 W is not one its speaker has (15 W, 7.5 W, 1.8 W, 0.94 W, 0.48 W)."]);
    expect(said(job([{ at: "Gym", zone: "1", tap: "3.7" }, { at: "Gym", zone: "1", tap: "15" }]))).toEqual([]);
  });
  it("says it does not know a speaker's settings, once for each product", () => {
    expect(said(job([{ at: "Gym", zone: "1", tap: "10", model: "Acme H-20" }, { at: "Gym", zone: "1", tap: "10", model: "Acme H-20" }]))).toEqual(["info: Plot doesn't know the watt settings of the Acme H-20 on a 70 V line. Check the tap on HRN-1-01 and HRN-1-02 against the maker's sheet."]);
    expect(said(job([{ at: "Gym", zone: "1", model: "Acme H-20" }]))).toEqual([]);
  });
  it("reads EDC's own number as the maker's speaker", () => {
    const doc = job([{ at: "Hall", block: "block-spk", model: "LENSSPKR2" }]);
    expect(speakerTaps(doc as never, doc.devices.at(-1)!)).toEqual({ product: "Bogen S86T725PG8WVR", at70: [4, 2, 1, 0.5, 0.25, 0.125], at25: [4, 2, 1, 0.5, 0.25, 0.125] });
  });
});

describe("the horn's detail shows the tap the job uses", () => {
  it("turns the selector to the position for 15 W", () => {
    expect(detail(placed([{ at: "Gym" }, { at: "Gym" }])).tap).toBe("Tap: Position 5 (15 W @ 70 V)");
    expect(detail(job([{ at: "Gym", tap: "15 W @ 25 V" }])).tap).toBe("Tap: Position 7 (15 W @ 25 V)");
    expect(detail(job([{ at: "Gym" }])).tap).toBe("Tap: Position 4 (7.5 W @ 70 V)");
  });
  it("gives each tap's position when the horns differ", () => {
    const mixed = detail(placed([{ at: "Gym" }, { at: "Exterior" }]));
    expect(mixed.tap).toBe("Tap: Position 4 (7.5 W @ 70 V)");
    expect(mixed.note).toBe("1. Set each horn's selector for its tap on the schedule: 7.5 W @ 70 V is position 4, 15 W @ 70 V is position 5. On a 70 V line use positions 1 to 5 only; positions 6 and 7 are for a 25 V line.");
  });
});

describe("device add", () => {
  const { ok, root } = useJob();
  const tapOf = (n: number) => deviceField(readPlot(path.join(root(), FILE)).document.devices.filter((d) => d.name.startsWith("HRN"))[n]!, "tap");
  const add = (x: string, ...more: string[]) => ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", `${x},5`, ...more);
  it("gives a gym horn 15 W, keeps a tap typed, and takes Plot's own back off a horn that stays", async () => {
    await add("5", "--location", "Gym", "--zone", "1 Gym");
    await add("7", "--location", "Gym", "--zone", "1 Gym", "--tap", "7.5");
    await add("9", "--location", "Main Hall", "--zone", "2 Halls");
    expect([0, 1, 2].map(tapOf)).toEqual(["15 W @ 70 V", "7.5", ""]);
    const horn = readPlot(path.join(root(), FILE)).document.devices.find((d) => d.name.startsWith("HRN"))!;
    await ok("device", "status", JOB, horn.name, "existing");
    expect(tapOf(0)).toBe("");
  });
});
