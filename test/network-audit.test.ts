import { afterEach, describe, expect, it } from "vitest";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { NET_U1, NET_U2, NET_W2 } from "../src/document/typical-gen/presets/net-index.ts";
import { BUILTIN_NETWORK } from "../src/document/typicals-builtin-network.ts";
import { generatedColumn } from "../src/document/typical-drawing.ts";
import { fetchVendorArt, registerVendorArt, unregisterVendorArt, vendorArtGeneration, vendorArtStatus } from "../src/document/typical-gen/symbols/products/vendor.ts";
import type { Prim } from "../src/document/typical-gen/geometry.ts";

/** docs/ui/build-v3/typical-gen/audit/network-audit.md */

const look = (id: string, model: string, w: number, h: number) => ({
  id, maker: "x", model, name: model, kind: "rack", method: "vector", source: { url: "", note: "" }, published: { w, h },
  views: { front: { size: [w, h], prims: [{ t: "path", w: 0.5, segs: [["M", 0, 0], ["L", w, h]] }] } }, models: [{ model, name: model, published: {} }],
});
const bundle = (maker: string, stencils: unknown[]) => ({ format: "plot-vendor-art/1", maker, makerName: maker, license: "test", source: "test", stencils });
const tags = (prims: readonly Prim[], head: string) => prims.filter((p) => p.tag?.startsWith(head));

afterEach(() => {
  for (const m of ["apc", "panduit", "hpe-aruba"]) unregisterVendorArt(m);
});

describe("network audit", () => {
  it("redraws a cached rack column once the makers' art arrives", () => {
    const u1 = BUILTIN_NETWORK.find((t) => t.id === "lib-net-u1")!;
    const before = generatedColumn(u1);
    expect(before?.ok).toBe(true);
    const gen = vendorArtGeneration();
    registerVendorArt(bundle("panduit", [look("panduit/nm2", "NM2", 19.04, 3.55)]));
    expect(vendorArtGeneration()).toBeGreaterThan(gen);
    const after = generatedColumn(u1);
    expect(after).not.toBe(before);
    if (!after?.ok) throw new Error("no column");
    expect(tags(after.column.drawing.prims, "rackArt:HCM").length).toBeGreaterThan(0);
  });

  it("draws the four-post frame and the vertical managers from the makers' art", () => {
    registerVendorArt(bundle("apc", [look("apc/ar203a", "AR203A", 23.53, 83.89)]));
    registerVendorArt(bundle("panduit", [look("panduit/pr2vd06xx", "PR2VD06xx", 6.04, 83.9)]));
    expect(tags(generateTypical(NET_U2).drawing.prims, "rackArt:RACK").length).toBe(1);
    const u1 = generateTypical(NET_U1).drawing.prims;
    expect(tags(u1, "rackArt:VCM").length).toBe(2);
    expect(tags(u1, "vcm:").length).toBe(0);
  });

  it("draws every in-rack cord and leaves no conductor undrawn", () => {
    for (const spec of [NET_U1, NET_U2]) {
      const out = generateTypical(spec);
      expect(out.report.undrawn).toEqual([]);
      expect(out.report.moves).toEqual([]);
      const drawn = new Set(tags(out.drawing.prims, "cord:").map((p) => p.tag!.slice(5)));
      expect([...drawn].sort()).toEqual(["FPC", "PDUIN", "SW1AC", "SW2AC", "UPSIN"]);
    }
  });

  it("puts the wall AP on HPE's AP-MNT mounts and reports no height move", () => {
    const out = generateTypical(NET_W2);
    expect(out.report.moves).toEqual([]);
    const words = out.drawing.prims.filter((p): p is Extract<Prim, { t: "text" }> => p.t === "text").map((p) => p.s).join(" ");
    expect(words).toContain("AP-MNT-E");
    expect(words).not.toContain("AP-220");
  });

  it("says in plain words why the faces are plain", async () => {
    const reply = (body: unknown) => (async () => new Response(JSON.stringify(body))) as unknown as typeof fetch;
    expect(await fetchVendorArt(reply({ dir: null, bundles: [], errors: [] }))).toBe(0);
    expect(vendorArtStatus().why).toMatch(/^Plot found no makers' art folder/);
    // The website leaves the art out on purpose, so its customers read nothing about folders and servers (KAL-1016).
    expect(await fetchVendorArt(reply({ dir: null, bundles: [], errors: [], leftOut: true }))).toBe(0);
    expect(vendorArtStatus().why).toBe("");
    expect(await fetchVendorArt(reply({ dir: "/art", bundles: [bundle("apc", [look("apc/ar203a", "AR203A", 23.53, 83.89)])], errors: [] }))).toBe(1);
    expect(vendorArtStatus().why).toBe("");
  });
});
