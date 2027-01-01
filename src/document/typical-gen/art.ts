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

/** A few entries of one part of the art, as they go to a worker. */
export type ArtPiece = { readonly part: keyof ArtBundle; readonly list: boolean; readonly entries: readonly (readonly [string, unknown])[] };

const ENTRIES_A_PIECE = 8;

/**
 * The art to hand a worker that draws Pages (sheet/set-pictures.ts), so it does not download its own copy.
 * Empty while it is not here, and where the code carries the art: the worker's code carries it too.
 * In pieces, because copying it whole held the page still for 90 ms, and 360 ms on a slow computer.
 */
export function artToShare(): ArtPiece[] {
  if (BUNDLED_ART || !current) return [];
  return artPieces(current);
}

export function artPieces(art: ArtBundle): ArtPiece[] {
  const pieces: ArtPiece[] = [];
  for (const part of Object.keys(art) as (keyof ArtBundle)[]) {
    const entries = Object.entries(art[part]);
    for (let at = 0; at < entries.length; at += ENTRIES_A_PIECE) pieces.push({ part, list: Array.isArray(art[part]), entries: entries.slice(at, at + ENTRIES_A_PIECE) });
  }
  return pieces;
}

/** The art again from its pieces, in the order they were cut. */
export function artFromPieces(pieces: readonly ArtPiece[]): ArtBundle {
  const art: Partial<Record<keyof ArtBundle, unknown[] | Record<string, unknown>>> = {};
  for (const { part, list, entries } of pieces) {
    const into = (art[part] ??= list ? [] : {});
    if (Array.isArray(into)) for (const [, value] of entries) into.push(value);
    else for (const [key, value] of entries) into[key] = value;
  }
  return art as unknown as ArtBundle;
}

/** The worker's end of `artToShare`. */
export function takeArt(pieces: readonly ArtPiece[]): void {
  if (pieces.length > 0) install(artFromPieces(pieces));
}

if (BUNDLED_ART) install(BUNDLED_ART);
