import type { ArtBundle } from "./art-bundle.ts";

/**
 * The test site's stand-in for art-now.ts (vite.site.config.ts): no art in
 * the first scripts, so the first screen downloads much less. art.ts fetches
 * it with `loadArt()` from a file of its own.
 */
export const BUNDLED_ART: ArtBundle | null = null;
