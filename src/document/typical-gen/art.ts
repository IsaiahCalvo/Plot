import type { ArtBundle } from "./art-bundle.ts";
import { BUNDLED_ART } from "./art-now.ts";

/**
 * The drawing art: Schneider's, Axis's and Bogen's symbols, the camera looks,
 * the product stencils, the lifted Schneider scenes and Verkada's board
 * fronts (art-bundle.ts). It is most of the app's script by size.
 *
 * The desk, `plot` and the tests bundle it (art-now.ts), so it is here before
 * anything draws. The test site loads it after the first screen
 * (vite.site.config.ts swaps in art-now-site.ts): `loadArt()` fetches it, and
 * until it lands `artReady()` is false, generated columns wait
 * (typical-drawing.ts) and detail Sheets say they are loading.
 *
 * The registries that hold art (symbols/index.ts, products/index.ts,
 * scenes/index.ts, panel-layout/draw-verkada.ts) fill themselves through
 * `onArt`, at once when the art is bundled.
 */

let current: ArtBundle | null = null;
let generation = 0;
let loading: Promise<void> | null = null;
const fills: ((art: ArtBundle) => void)[] = [];

function install(art: ArtBundle): void {
  if (current) return;
  current = art;
  generation += 1;
  for (const fill of fills) fill(art);
}

/** Runs `fill` with the art now if it is here, else when it lands. */
export function onArt(fill: (art: ArtBundle) => void): void {
  fills.push(fill);
  if (current) fill(current);
}

/** True once the drawing art is here: always in the desk, `plot` and the tests. */
export function artReady(): boolean {
  return current !== null;
}

/** Changes when the art lands; caches of drawings key on it. */
export function artGeneration(): number {
  return generation;
}

/** Fetches the art if it is not here yet (the test site). A failed fetch can be tried again. */
export function loadArt(): Promise<void> {
  if (current) return Promise.resolve();
  loading ??= import("./art-bundle.ts").then(
    (module) => install(module.ART),
    (error: unknown) => {
      loading = null;
      throw error;
    },
  );
  return loading;
}

/**
 * The art to hand a worker that draws Pages (sheet/set-pictures.ts), so it does not download its own copy.
 * Null while it is not here, and where the code carries the art: the worker's code carries it too.
 */
export function artToShare(): ArtBundle | null {
  return BUNDLED_ART ? null : current;
}

/** The worker's end of `artToShare`. */
export function takeArt(art: ArtBundle): void {
  install(art);
}

if (BUNDLED_ART) install(BUNDLED_ART);
