import type { PathSeg, SymbolAsset, SymbolPrim } from "./types.ts";
import { vendorModelStencil, vendorStencil } from "./products/vendor.ts";

/**
 * Art for the network typicals (docs/ui/build-v3/typical-gen/network-typicals.md).
 *
 * The makers' own looks (HPE Aruba, Panduit, Leviton, APC, Fortinet, Cisco Meraki)
 * are vendor art: bundles in the repo's vendor-art/ folder (or PLOT_VENDOR_ART),
 * loaded at run time (symbols/products/vendor.ts). A typical names it as
 * `vendor:<maker>/<model>:<view>|<fallback>`; while the bundle is not loaded the
 * fallback, a clean outline drawn here from the maker's published size, stands in.
 *
 * Every look is stored at real size, inches, origin top left, y down.
 */

const M = (x: number, y: number): PathSeg => ["M", x, y];
const L = (x: number, y: number): PathSeg => ["L", x, y];
const K = 0.5523;

/** A rounded rectangle as one closed path. */
function rounded(x: number, y: number, w: number, h: number, r: number): PathSeg[] {
  const k = r * K;
  return [
    M(x + r, y), L(x + w - r, y), ["C", x + w - r + k, y, x + w, y + r - k, x + w, y + r],
    L(x + w, y + h - r), ["C", x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h],
    L(x + r, y + h), ["C", x + r - k, y + h, x, y + h - r + k, x, y + h - r],
    L(x, y + r), ["C", x, y + r - k, x + r - k, y, x + r, y], ["Z"],
  ];
}

const circle = (cx: number, cy: number, r: number): PathSeg[] => rounded(cx - r, cy - r, 2 * r, 2 * r, r);
const line = (x1: number, y1: number, x2: number, y2: number): PathSeg[] => [M(x1, y1), L(x2, y2)];
const path = (segs: PathSeg[], w = 0.5): SymbolPrim => ({ t: "path", segs, w });

/** HPE Aruba AP-635: 8.66 x 8.66 x 2.01 in (hpe-aruba.md). */
const AP = { w: 8.66, d: 2.01 };

const drawn = (source: string, prims: SymbolPrim[]): SymbolAsset => ({ source, anchors: {}, prims });

export const NETWORK_ART: Record<string, SymbolAsset> = {
  /** The AP's face, as seen from the room: a rounded square, its raised center and the status light. */
  netApFront: drawn("Drawn from HPE Aruba's published AP-635 size (8.66 x 8.66 in)", [
    path(rounded(0, 0, AP.w, AP.w, 1.1)),
    path(rounded(1.3, 1.3, AP.w - 2.6, AP.w - 2.6, 0.9), 0.25),
    path(circle(AP.w / 2, AP.w - 0.75, 0.12), 0.25),
  ]),
  /** The AP on a wall, from the side: its 2.01 in depth to the room (left), the mount bracket on the wall (right). */
  netApSide: drawn("Drawn from HPE Aruba's published AP-635 size (8.66 x 2.01 in)", [
    path([...rounded(0, 0, AP.d - 0.3, AP.w, 0.5)]),
    path(rounded(AP.d - 0.3, 1.6, 0.3, AP.w - 3.2, 0.05), 0.25),
  ]),
  /** The AP under a ceiling, from the side: body below, the mount bracket on top. */
  netApCeiling: drawn("Drawn from HPE Aruba's published AP-635 size (8.66 x 2.01 in)", [
    path(rounded(0, 0.3, AP.w, AP.d - 0.3, 0.5)),
    path(rounded(1.6, 0, AP.w - 3.2, 0.3, 0.05), 0.25),
  ]),
  /** A single-gang faceplate from the front with `n` jacks (Leviton 41080 size, 2.78 x 4.54 in). */
  netPlate1: plate(1),
  netPlate2: plate(2),
  netPlate4: plate(4),
};

function plate(n: number): SymbolAsset {
  const w = 2.78;
  const h = 4.54;
  const prims: SymbolPrim[] = [path(rounded(0, 0, w, h, 0.2)), path(circle(w / 2, 0.3, 0.07), 0.25), path(circle(w / 2, h - 0.3, 0.07), 0.25)];
  // One jack sits alone in the middle of the plate.
  if (n === 1) {
    const x = (w - 0.6) / 2;
    const y = (h - 0.82) / 2;
    prims.push(path(rounded(x, y, 0.6, 0.82, 0.04), 0.25), path(line(x + 0.12, y + 0.5, x + 0.48, y + 0.5), 0.25));
  }
  const rows = n === 1 ? 0 : n / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      const x = 0.62 + c * 0.94;
      const y = 0.75 + r * (rows === 1 ? 0 : (h - 1.5 - 0.82) / (rows - 1)) + (rows === 1 ? 1.11 : 0);
      prims.push(path(rounded(x, y, 0.6, 0.82, 0.04), 0.25), path(line(x + 0.12, y + 0.5, x + 0.48, y + 0.5), 0.25));
    }
  }
  return drawn(`Drawn from Leviton's published single-gang plate size (2.78 x 4.54 in), ${n} jack${n === 1 ? "" : "s"}`, prims);
}

/** The vendor look for `<maker>/<model>` in `view`, as a symbol, when its bundle is loaded. */
export function vendorAsset(model: string, view: string): SymbolAsset | null {
  const s = vendorModelStencil(model) ?? vendorStencil(model);
  const v = s?.views[view];
  if (!s || !v) return null;
  return { source: `${s.maker} ${s.name} (${view}), vendor art loaded at run time`, anchors: {}, prims: v.prims };
}

/**
 * A network symbol by id: a drawn look above, or `vendor:<maker>/<model>:<view>|<fallback>`
 * (the vendor look when loaded, else the fallback). Null when the id is not one of these.
 */
export function networkSymbol(id: string): SymbolAsset | null {
  if (NETWORK_ART[id]) return NETWORK_ART[id]!;
  const m = /^vendor:([^:|]+):([^|]+)(?:\|(.+))?$/.exec(id);
  if (!m) return null;
  return vendorAsset(m[1]!, m[2]!) ?? (m[3] ? NETWORK_ART[m[3]] ?? null : null);
}
