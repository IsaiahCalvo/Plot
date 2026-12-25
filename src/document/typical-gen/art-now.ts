import { ART } from "./art-bundle.ts";
import type { ArtBundle } from "./art-bundle.ts";

/**
 * The art bundled with the code (art.ts): the desk, `plot` and the tests.
 * The test site swaps this file for art-now-site.ts (vite.site.config.ts).
 */
export const BUNDLED_ART: ArtBundle | null = ART;
