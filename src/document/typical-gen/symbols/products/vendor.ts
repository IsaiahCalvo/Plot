import type { ProductStencil, StencilView } from "./types.ts";

/**
 * Vendor art: makers' own Visio stencils (HPE Aruba, Panduit, Leviton, APC,
 * Fortinet, Cisco Meraki), turned into line work by scripts/typical-gen/extract-vendor.py.
 *
 * The extractor writes one bundle per maker (`<maker>.json`, format
 * "plot-vendor-art/1"). The bundles live in this private repo's `vendor-art/`
 * folder (for EDC's own drawings; the repo is never published); PLOT_VENDOR_ART
 * points the local server at another folder (src/node/vendor-art.ts). The app
 * registers the bundles here at start-up. Once registered, a vendor look resolves
 * through productStencil() / productModel() like a built-in one. Without any
 * bundles, Plot runs with no vendor looks.
 */
export const VENDOR_ART_FORMAT = "plot-vendor-art/1";

export interface VendorArtBundle {
  format: typeof VENDOR_ART_FORMAT;
  /** Maker folder, the first part of every stencil id (`hpe-aruba`). */
  maker: string;
  makerName: string;
  /** The maker's terms, in short. */
  license: string;
  source: string;
  stencils: ProductStencil[];
}

const STENCILS = new Map<string, ProductStencil>();
const MODELS = new Map<string, ProductStencil>();
const LOADED = new Map<string, VendorArtBundle>();
/** Bumped on every register or unregister, so drawings cached before the art arrived redraw. */
let generation = 0;

/** Changes whenever the loaded vendor art changes; caches of generated drawings key on it. */
export function vendorArtGeneration(): number {
  return generation;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function checkView(v: unknown, where: string): StencilView {
  if (!isRecord(v) || !Array.isArray(v.size) || v.size.length !== 2 || !Array.isArray(v.prims)) {
    throw new Error(`${where}: a view needs size [w, h] and prims`);
  }
  const [w, h] = v.size as unknown[];
  if (typeof w !== "number" || typeof h !== "number" || !(w > 0) || !(h > 0)) throw new Error(`${where}: bad size`);
  for (const p of v.prims as unknown[]) {
    if (!isRecord(p) || p.t !== "path" || !Array.isArray(p.segs) || typeof p.w !== "number") {
      throw new Error(`${where}: prims must be stroked paths`);
    }
    if ("fill" in p) throw new Error(`${where}: vendor art is line work only, no fills`);
    for (const sg of p.segs as unknown[]) {
      if (!Array.isArray(sg) || !["M", "L", "C", "Z"].includes(sg[0] as string)) throw new Error(`${where}: bad segment`);
      for (const n of sg.slice(1)) if (typeof n !== "number" || !Number.isFinite(n)) throw new Error(`${where}: bad number`);
    }
  }
  return v as unknown as StencilView;
}

/** Validate a bundle read from disk or the local API. Throws on anything malformed. */
export function parseVendorArt(raw: unknown): VendorArtBundle {
  if (!isRecord(raw) || raw.format !== VENDOR_ART_FORMAT) throw new Error(`Not a ${VENDOR_ART_FORMAT} bundle`);
  const { maker, makerName, license, source, stencils } = raw;
  if (typeof maker !== "string" || !/^[a-z0-9-]+$/.test(maker)) throw new Error("Bundle maker must be a folder name");
  if (typeof makerName !== "string" || typeof license !== "string" || typeof source !== "string" || !Array.isArray(stencils)) {
    throw new Error(`${maker}: makerName, license, source and stencils are required`);
  }
  for (const s of stencils as unknown[]) {
    if (!isRecord(s) || typeof s.id !== "string" || !s.id.startsWith(`${maker}/`)) throw new Error(`${maker}: stencil ids must start "${maker}/"`);
    if (!isRecord(s.views) || !Array.isArray(s.models) || s.models.length === 0) throw new Error(`${s.id}: views and models are required`);
    for (const [name, v] of Object.entries(s.views)) checkView(v, `${s.id} ${name}`);
    for (const m of s.models as unknown[]) {
      if (!isRecord(m) || typeof m.model !== "string" || m.model.includes("/")) throw new Error(`${s.id}: bad model`);
    }
  }
  return raw as unknown as VendorArtBundle;
}

/** Add (or replace) a maker's bundle. Returns how many looks it holds. */
export function registerVendorArt(raw: unknown): number {
  const b = parseVendorArt(raw);
  unregisterVendorArt(b.maker);
  LOADED.set(b.maker, b);
  generation += 1;
  for (const s of b.stencils) {
    STENCILS.set(s.id, s);
    for (const m of s.models) MODELS.set(`${b.maker}/${m.model}`, s);
  }
  return b.stencils.length;
}

export function unregisterVendorArt(maker: string): void {
  const old = LOADED.get(maker);
  if (!old) return;
  for (const s of old.stencils) {
    STENCILS.delete(s.id);
    for (const m of s.models) MODELS.delete(`${maker}/${m.model}`);
  }
  LOADED.delete(maker);
  generation += 1;
}

export function vendorBundles(): VendorArtBundle[] {
  return [...LOADED.values()];
}

export function vendorStencil(id: string): ProductStencil | undefined {
  return STENCILS.get(id);
}

/** `<maker>/<model>` -> the vendor look that model shares. */
export function vendorModelStencil(id: string): ProductStencil | undefined {
  return MODELS.get(id);
}

/** What the app knows about the vendor art: how many looks loaded, and why none did. */
export interface VendorArtStatus {
  looks: number;
  /** Plain words for why the makers' faces are not drawn; empty when they are. */
  why: string;
}

let status: VendorArtStatus = { looks: 0, why: "Plot has not loaded the makers' art yet." };

export function vendorArtStatus(): VendorArtStatus {
  return status;
}

/** In the app: load whatever bundles the local server found (GET /api/vendor-art). */
export async function fetchVendorArt(fetcher: typeof fetch = fetch): Promise<number> {
  let res: Response;
  try {
    res = await fetcher("/api/vendor-art");
  } catch {
    status = { looks: 0, why: "Plot could not reach its local server for the makers' art." };
    return 0;
  }
  if (!res.ok) {
    status = { looks: 0, why: "Plot's local server did not send the makers' art." };
    return 0;
  }
  const body = (await res.json()) as { dir?: string | null; bundles?: unknown[]; errors?: string[]; leftOut?: boolean };
  let n = 0;
  const bad: string[] = [...(body.errors ?? [])];
  for (const b of body.bundles ?? []) {
    try {
      n += registerVendorArt(b);
    } catch (e) {
      bad.push(e instanceof Error ? e.message : String(e));
    }
  }
  status = {
    looks: n,
    // plot.kalvoe.com leaves the makers' art out on purpose. Its Network Details page told every customer to set a
    // folder on a server they don't have (KAL-1016): there is nothing for them to do, so nothing is said.
    why: n > 0 || body.leftOut ? ""
      : !body.dir ? "Plot found no makers' art folder, so racks and devices show plain faces. Put the art in Plot's vendor-art folder, or set PLOT_VENDOR_ART to the art folder, and restart Plot."
      : bad.length ? `The makers' art in ${body.dir} did not load (${bad[0]}), so racks and devices show plain faces.`
      : `The makers' art folder ${body.dir} holds no art, so racks and devices show plain faces.`,
  };
  return n;
}

/**
 * A print of every subpath in a view: its size (to 0.01 in), point count, and a
 * hash of its shape. Used to spot known maker logos and wordmarks in loaded
 * looks (test/vendor-art.test.ts) without keeping the art itself in the repo.
 */
export function markPrints(view: StencilView): string[] {
  const out: string[] = [];
  let pts: [number, number][] = [];
  const r = (v: number) => Math.round(v * 100);
  const flush = () => {
    if (pts.length > 1) {
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const x0 = Math.min(...xs), y0 = Math.min(...ys);
      const key = pts.map((p) => `${r(p[0] - x0)},${r(p[1] - y0)}`).join(";");
      let h = 0x811c9dc5;
      for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
      out.push(`${r(Math.max(...xs) - x0)}x${r(Math.max(...ys) - y0)}/${pts.length}/${h.toString(16)}`);
    }
    pts = [];
  };
  for (const p of view.prims) {
    for (const sg of p.segs) {
      if (sg[0] === "M") {
        flush();
        pts.push([sg[1], sg[2]]);
      } else if (sg[0] === "L") pts.push([sg[1], sg[2]]);
      else if (sg[0] === "C") pts.push([sg[1], sg[2]], [sg[3], sg[4]], [sg[5], sg[6]]);
    }
    flush();
  }
  return out;
}
