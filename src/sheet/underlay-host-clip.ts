import type { Underlay } from "../document/model.ts";
import { shownPlacement } from "../document/underlay-clip.ts";
import { PX_PER_IN } from "./camera.ts";

/**
 * Crop plan (underlay-clip.ts): the host cuts the plan to its boundary with a
 * clip-path, so the same drawn canvas stays and nothing is drawn again. The
 * desk's HTML carries it inline (desk.ts) and each paint sets it again, so no
 * frame ever shows the whole page.
 */
export function underlayHostClip(underlay: Underlay | null): string {
  if (!underlay?.clip) return "none";
  const s = shownPlacement(underlay);
  const [x0, y0, x1, y1] = [s.xIn, s.yIn, s.xIn + s.widthIn, s.yIn + s.heightIn].map((v) => `${Math.round(v * PX_PER_IN * 100) / 100}px`);
  return `polygon(${x0} ${y0}, ${x1} ${y0}, ${x1} ${y1}, ${x0} ${y1})`;
}
