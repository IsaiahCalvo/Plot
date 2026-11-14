import { describe, expect, it } from "vitest";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { wirelessWords } from "../src/document/riser/riser-wireless.ts";
import { act, riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";

/** Paramus camera poles (job 44, gap 5): a radio homed to the school IDF talks to its mate at the pole. */
function poleJob() {
  let doc = schoolJob(1, { cameras: 2, doors: 0 });
  doc = withClosets(doc, [
    { id: "idf", name: "IDF 1", floor: 1 },
    { id: "pole", name: "Pole 1", floor: 1 },
  ]);
  const [a, b] = doc.devices;
  doc = act(doc, { type: "setDevicesField", deviceIds: [a!.id, b!.id], field: "model", value: "Viper PTP radio" });
  doc = act(doc, { type: "setHomeCloset", deviceIds: [a!.id], closetId: "idf" });
  return act(doc, { type: "setHomeCloset", deviceIds: [b!.id], closetId: "pole" });
}

describe("wireless links on the riser", () => {
  it("joins two closets whose radios are mates with one wireless backbone", () => {
    const doc = poleJob();
    const links = buildRiserModel(doc).backbones.filter((item) => item.wireless);
    expect(links).toHaveLength(1);
    expect(links[0]!.cables).toEqual([]);
    const [a, b] = doc.devices;
    expect(wirelessWords(links[0]!)).toBe(`${a!.name} to ${b!.name}`);
  });

  it("draws the link dashed with its words and no cable tick", () => {
    const doc = poleJob();
    const items = riserItemsForSheet(doc, riserSheets(doc)[0]!);
    expect(items.some((item) => item.kind === "text" && /^Wireless Link: /.test(item.text))).toBe(true);
    expect(items.some((item) => (item.kind === "line" || item.kind === "path") && item.dash)).toBe(true);
  });

  it("draws nothing for a radio with no mate in another closet", () => {
    let doc = poleJob();
    doc = act(doc, { type: "setHomeCloset", deviceIds: doc.devices.map((device) => device.id), closetId: "idf" });
    expect(buildRiserModel(doc).backbones.some((item) => item.wireless)).toBe(false);
  });
});
