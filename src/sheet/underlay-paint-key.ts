import { planLayersKey } from "../document/plan-layers.ts";
import type { Underlay } from "../document/model.ts";
import { pageScaleOf } from "../document/scale.ts";
import { planMarksKey } from "../document/plan-marks.ts";

/** Stable key so a full desk re-render can reattach the same graphic instead of flashing. */
export function underlayPaintKey(underlay: Underlay): string {
  const place = underlay.placement;
  const scale = pageScaleOf(underlay);
  const source =
    underlay.source.kind === "image"
      ? `image:${underlay.source.mimeType}:${underlay.source.bytesBase64.length}:${underlay.source.fileName}`
      : `pdf:${underlay.source.page}:${underlay.source.pageCount}:${underlay.source.bytesBase64.length}:${underlay.source.fileName}`;
  return [
    underlay.layerId,
    source,
    place.xIn,
    place.yIn,
    place.widthIn,
    place.heightIn,
    scale?.worldInches ?? "",
    scale?.paperInPerWorldIn ?? "",
  ].join("|") + planMarksKey(underlay) + planLayersKey(underlay);
}
