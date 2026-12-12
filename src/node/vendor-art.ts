import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseVendorArt, type VendorArtBundle } from "../document/typical-gen/symbols/products/vendor.ts";

/**
 * The makers' stencil art, one `<maker>.json` bundle each (format "plot-vendor-art/1",
 * written by scripts/typical-gen/extract-vendor.py). It is kept in this private repo's
 * `vendor-art/` folder (Isaiah, 2026-10-02: EDC's own drawings only; the repo is never
 * published). PLOT_VENDOR_ART, when set, names another folder to read instead (a fresh
 * build, or none: an empty folder). A folder that does not exist means no vendor art:
 * Plot runs with its built-in looks only.
 */
export const REPO_VENDOR_ART = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "vendor-art");

export function vendorArtDir(env: NodeJS.ProcessEnv = process.env): string | null {
  const dir = env.PLOT_VENDOR_ART?.trim() || REPO_VENDOR_ART;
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
