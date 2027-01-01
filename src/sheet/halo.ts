import { HALO_RATIO, HALO_COLOR } from "../document/halo.ts";

/**
 * A white halo under SVG text: a round-joined stroke painted before the fill,
 * `HALO_RATIO` of the type size wide, as the PDF prints it (pdf-write.ts
 * `haloTextIn`). It keeps dimension text and room names readable where they
 * cross plan lines or sit on a dark aerial, and is invisible on white paper.
 */
export function haloAttrs(fontSize: number): string {
  const width = Math.round(fontSize * HALO_RATIO * 1000) / 1000;
  return `stroke="${HALO_COLOR}" stroke-width="${width}" stroke-linejoin="round" paint-order="stroke"`;
}
