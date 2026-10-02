import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parseVendorArt, type VendorArtBundle } from "../document/typical-gen/symbols/products/vendor.ts";

/**
 * Vendor stencil art lives outside the repo (the makers' licences forbid shipping
 * it in Plot). PLOT_VENDOR_ART names the folder that holds the bundles written by
 * scripts/typical-gen/extract-vendor.py, one `<maker>.json` each. Unset or missing
 * means no vendor art: Plot runs with its built-in looks only.
 */
export function vendorArtDir(env: NodeJS.ProcessEnv = process.env): string | null {
  const dir = env.PLOT_VENDOR_ART?.trim();
  if (!dir) return null;
  try {
    return statSync(dir).isDirectory() ? path.resolve(dir) : null;
  } catch {
    return null;
  }
}

/** Every valid bundle in the folder; a broken file is reported, not fatal. */
export function readVendorArt(dir: string | null = vendorArtDir()): { bundles: VendorArtBundle[]; errors: string[] } {
  const bundles: VendorArtBundle[] = [];
  const errors: string[] = [];
  if (!dir || !existsSync(dir)) return { bundles, errors };
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    try {
      bundles.push(parseVendorArt(JSON.parse(readFileSync(path.join(dir, name), "utf8"))));
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { bundles, errors };
}
