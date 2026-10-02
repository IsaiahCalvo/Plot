import { fetchVendorArt } from "../document/typical-gen/symbols/products/vendor.ts";

/**
 * The makers' art (vendor-art/ or PLOT_VENDOR_ART, docs/ui/build-v3/stencils/vendor-import.md)
 * loads once at boot, beside the jobs, so a large bundle never holds the desk
 * up. When it lands the app repaints: generated columns key their caches on
 * the art's generation and draw again with the faces. The Issue waits for it,
 * so a PDF never prints plain faces that the desk is about to show.
 */

let loading: Promise<void> | null = null;

export function loadVendorArt(repaint: () => void, fetcher: typeof fetch = fetch): Promise<void> {
  loading ??= fetchVendorArt(fetcher)
    .then((looks) => {
      if (looks > 0) repaint();
    })
    .catch(() => undefined);
  return loading;
}

/** Resolves once the boot load has finished (at once when it never started). */
export function vendorArtReady(): Promise<void> {
  return loading ?? Promise.resolve();
}
