import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { NET_J1, NET_J2, NET_J3, NET_TYPICALS, NET_U1, NET_U2, NET_W1, NET_W2, NET_W4 } from "../src/document/typical-gen/presets/net-index.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import { registerVendorArt, unregisterVendorArt } from "../src/document/typical-gen/symbols/products/vendor.ts";
import { TYPICAL_KIND_INFO } from "../src/document/typicals.ts";
import type { Prim } from "../src/document/typical-gen/geometry.ts";
import { typicalsOnDetailSheet, withDetailSheets } from "../src/document/detail-sheets.ts";
import type { PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

/** Network typicals (ClickUp gap 7): docs/ui/build-v3/typical-gen/network-typicals.md. */

const words = (prims: Prim[]) => prims.filter((p): p is Extract<Prim, { t: "text" }> => p.t === "text").map((p) => p.s);
const finite = (prims: Prim[]) => JSON.stringify(prims).includes("null") === false;

describe("network typicals", () => {
  afterEach(() => unregisterVendorArt("hpe-aruba"));

  it.each(NET_TYPICALS.map((s) => [s.code, s] as const))("%s draws with no holes and passes the circuit checker", (_code, spec) => {
    const t = generateTypical(spec);
    expect(finite(t.drawing.prims)).toBe(true);
    expect(Number.isFinite(t.drawing.width) && Number.isFinite(t.drawing.height)).toBe(true);
    expect(t.report.crossings).toBe(0);
    expect(checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    for (const p of spec.parts) if (p.role !== "passThrough") for (const term of p.terminals) expect(term.role, `${spec.code} ${p.id} ${term.name}`).toBeTruthy();
  });

  it("puts the AP's PoE on its RJ45 as data over the A1 or A4 home run", () => {
    const ap = NET_W1.parts.find((p) => p.id === "AP")!;
    expect(ap.terminals.map((t) => [t.name, t.role])).toEqual([["E0", "data"], ["E1", "data"]]);
    expect(NET_W1.cables.find((c) => c.id === "A1")!.code).toBe("A1");
    expect(NET_W4.cables.find((c) => c.id === "A1")!.code).toBe("A4");
    expect(words(generateTypical(NET_W4).drawing.prims)).toContain("A4");
    expect(words(generateTypical(NET_W4).drawing.prims)).toContain("CAT6A Patch Cord");
  });

  it("copies SE-011 K2A for the wall AP with only the device swapped", () => {
    const w = words(generateTypical(NET_W2).drawing.prims);
    expect(w).toContain("Front View");
    expect(w).toContain("Side View");
    // Wall APs mount at 10 ft by default (Isaiah, 2026-10-02); K2A's 4'-11" dimension follows the AP's height.
    expect(w).toContain("10'-0\"");
    expect(w).not.toContain("4'-11\"");
    expect(w.join(" ")).toContain("HPE Aruba, Wi-Fi 6E Access Point, AP-635");
    expect(w.join(" ")).not.toContain("Aiphone");
    expect(w.join(" ")).not.toContain("Video Substation");
  });

  it("draws the outlet's box, mud ring, faceplate and one home run per jack", () => {
    for (const [spec, n] of [[NET_J1, 2], [NET_J2, 4], [NET_J3, 1]] as const) {
      expect(spec.cables.filter((c) => c.home).length).toBe(n);
      const t = generateTypical(spec);
      const tags = new Set(t.drawing.prims.map((p) => p.tag));
      for (const tag of ["outletBox", "mudRing", "faceplate", "jack", "patchCord"]) expect(tags.has(tag), `${spec.code} ${tag}`).toBe(true);
    }
    const w = words(generateTypical(NET_J2).drawing.prims);
    for (const l of ["DOA-yy-zz", "DOB-yy-zz", "DOC-yy-zz", "DOD-yy-zz"]) expect(w).toContain(l);
  });

  it("fills the racks Schneider's way and totals their current", () => {
    for (const spec of [NET_U1, NET_U2]) {
      const t = generateTypical(spec);
      const w = words(t.drawing.prims);
      // Two bars and two rows of the current table.
      expect(w.filter((s) => s === "PoE Switch, 48P").length).toBe(4);
      expect(w).toContain("Fiber Enclosure");
      expect(w).toContain("UPS");
      expect(w).toContain("PDU");
      expect(w).toContain("7.00 A");
      // Every item inside the rack, none overlapping.
      const items = spec.parts.filter((p) => p.rackU).map((p) => [p.rackU!.at, p.rackU!.at + p.rackU!.units - 1] as const);
      const used = new Set<number>();
      for (const [a, b] of items) for (let u = a; u <= b; u++) {
        expect(used.has(u), `${spec.code} unit ${u}`).toBe(false);
        used.add(u);
      }
      expect(Math.max(...used)).toBeLessThanOrEqual(spec.context.kind === "net" ? spec.context.views[0]!.units! : 0);
    }
  });

  it("draws a vendor look in its box once the bundle is loaded, and a drawn outline without it", () => {
    const plain = generateTypical(NET_W2).drawing.prims.filter((p) => p.tag === "cameraArt");
    registerVendorArt({
      format: "plot-vendor-art/1", maker: "hpe-aruba", makerName: "HPE Aruba", license: "test", source: "test",
      stencils: [{ id: "hpe-aruba/ap-635", maker: "HPE Aruba", model: "AP-635", name: "AP-635", kind: "wifi-ap", method: "vector", source: { url: "", note: "" }, published: { w: 8.66, h: 8.66 },
        views: { front: { size: [8.66, 8.66], prims: [{ t: "path", w: 0.5, segs: [["M", 0, 0], ["L", 8.66, 8.66]] }] } }, models: [{ model: "AP-635", name: "AP-635", published: {} }] }],
    });
    const vendor = generateTypical(NET_W2).drawing.prims.filter((p) => p.tag === "cameraArt");
    expect(plain.length).toBe(3);
    expect(vendor.length).toBe(1);
  });

  it("ships in the library as kind network, section D, and draws from the Typical", () => {
    expect(TYPICAL_KIND_INFO.network.section).toBe("D");
    const lib = builtinTypicalsLibrary().typicals.filter((t) => t.kind === "network");
    // #705 added W6 (#843). It ships right after the generated network set, so it lists after U2.
    expect(lib.map((t) => `${t.family}${t.number}`)).toEqual(["J1", "J2", "J3", "J4", "J5", "W1", "W2", "W3", "W4", "W5", "U1", "U2", "W6"]);
    expect(typicalGenInput(lib.find((t) => `${t.family}${t.number}` === "W6")!)!.title).toBe("Network Type W6 Detail: Outdoor Wi-Fi AP, Shielded Cat6A and Surge Protection");
    for (const t of lib) {
      const spec = typicalGenInput(t)!;
      expect(spec.title.startsWith(`Network Type ${t.family}${t.number}`)).toBe(true);
      expect(finite(generateTypical(spec).drawing.prims)).toBe(true);
    }
    const j1 = lib.find((t) => t.family === "J" && t.number === 1)!;
    expect(j1.cableLabelRule).toBe("DO-yy-zz");
    expect(words(generateTypical(typicalGenInput(j1)!).drawing.prims)).toContain("DOB-yy-zz");
  });
});

describe("where network details print (KAL-1002)", () => {
  const sample = () => sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  const letterOf = (doc: PlotDocument, id: string) => doc.sections.find((section) => section.letter === id)!;
  const network = (doc: PlotDocument) => doc.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.generated?.key.startsWith("detail:network:"));
  /** The same job as saved before the move: its network details in T. */
  const asBefore = (doc: PlotDocument, change: (sheet: Sheet) => Sheet = (sheet) => sheet): PlotDocument => ({
    ...doc,
    sections: doc.sections.map((section) => {
      if (section.letter === "D") return { ...section, title: "Schedules", sheets: section.sheets.filter((sheet) => !network(doc).includes(sheet)) };
      if (section.letter === "T") return { ...section, title: "Network Details", sheets: network(doc).map((sheet, at) => change({ ...sheet, id: `T${at + 1}` })) };
      return section;
    }),
  });
  /** An edit that lays the details out again: the access points' Typical pinned. */
  const edit = (doc: PlotDocument) => {
    const w1 = doc.typicals.find((typical) => typical.kind === "network")!;
    return withDetailSheets({ ...doc, typicals: doc.typicals.map((typical) => (typical === w1 ? { ...typical, pinned: true } : typical)) });
  };

  it("puts a new job's network details in D, after the Patching Schedule, and names both", () => {
    const doc = sample();
    const d = letterOf(doc, "D");
    expect(d.sheets.map((sheet) => sheet.name)).toEqual([expect.stringMatching(/^Patching/), expect.stringMatching(/^Patching/), "Network Details"]);
    expect(d.title).toBe("Schedules and Network Details");
    expect(letterOf(doc, "T").sheets).toEqual([]);
    const page = network(doc)[0]!;
    expect(typicalsOnDetailSheet(doc as never, page).map((typical) => `${typical.family}${typical.number}`)).toContain("W1");
  }, 60_000);

  it("leaves them in T, with their numbers, in a job that has them there", () => {
    const old = asBefore(sample());
    const sections = edit(old);
    expect(sections.find((section) => section.letter === "T")!.sheets.map((sheet) => sheet.id)).toEqual(["T1"]);
    expect(sections.find((section) => section.letter === "D")!.sheets.map((sheet) => sheet.id)).toEqual(["D1", "D2"]);
    expect(typicalsOnDetailSheet(old as never, letterOf(old, "T").sheets[0]!).length).toBeGreaterThan(0);
  }, 60_000);

  it("draws no second copy in D when he detached the one in T", () => {
    const old = asBefore(sample(), ({ generated, ...sheet }) => ({ ...sheet, kind: "plan", detachedFrom: { recipe: "detail", key: generated!.key } }) as Sheet);
    const sections = edit(old);
    expect(sections.find((section) => section.letter === "D")!.sheets.map((sheet) => sheet.id)).toEqual(["D1", "D2"]);
  }, 60_000);
});
