import { describe, expect, it } from "vitest";
import { pageSources } from "../src/document/page-sources.ts";
import { rightFeedLabel } from "../src/document/riser/riser-draw-links.ts";
import { U, unitsFor } from "../src/document/riser/riser-geom.ts";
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

  it("counts wireless links in the riser page's Backbones row", () => {
    const doc = poleJob();
    const row = pageSources(doc, riserSheets(doc)[0]!).from.find((link) => link.label === "Backbones");
    expect(row?.words).toMatch(/1 wireless link$/);
  });
});

describe("the right feed count keeps clear of what is beside it", () => {
  const u = unitsFor(36, 24);
  const trace = { kind: "closet", id: "c" } as const;
  const long = "(5) L1, (5) L3, (7) L4, (2) E1, (2) A1";
  const texts = (items: ReturnType<typeof rightFeedLabel>) => items.flatMap((item) => (item.kind === "text" ? [item] : []));

  it("stops short of a row's slash beside it under the line (St Leos C2)", () => {
    const words = texts(rightFeedLabel(u, 100, 200, long, { x: 120, lo: 100, hi: 200 }, trace, { underTo: 160 }));
    expect(words.length).toBeGreaterThan(1);
    for (const item of words) expect(item.y).toBeGreaterThan(u.x(200));
  });

  it("puts lines under the feed rather than through the floor line over it (Cape May PD C1)", () => {
    const ceiling = 200 - 5.1 - 2 * U.linePitch - 6;
    const words = texts(rightFeedLabel(u, 100, 200, long, { x: 112, lo: 100, hi: 300 }, trace, { ceiling }));
    expect(words.length).toBe(5);
    for (const item of words) expect(item.y - u.x(4)).toBeGreaterThan(u.x(ceiling));
    expect(words.some((item) => item.y > u.x(200))).toBe(true);
    const tokens = (value: string) => value.replace(/,/g, "").split(" ").sort();
    expect(tokens(words.map((item) => item.text).join(" "))).toEqual(tokens(long));
  });
});
