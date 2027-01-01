import { getBodyFace, r4, setBodyFace } from "./typical-gen/geometry.ts";
import { primToSvg } from "./typical-gen/svg.ts";
import type { GeneratedColumn } from "./typical-drawing.ts";

/**
 * A generated column as SVG inside a detail Sheet (whose viewBox is Viewport
 * inches): one group, moved and scaled as a whole so Schneider's proportions
 * hold, every line and word still vector. Haloed words go last, on top of
 * the wires they name, as the generator's own SVG does.
 */
export function generatedColumnSvg(item: { x: number; y: number; scale: number; column: GeneratedColumn; typicalId: string }): string {
  const { drawing, box } = item.column;
  const prev = setBodyFace(drawing.face ?? getBodyFace());
  try {
    const plain = drawing.prims.filter((p) => !(p.t === "text" && p.halo));
    const halo = drawing.prims.filter((p) => p.t === "text" && p.halo);
    const body = [...plain, ...halo].map(primToSvg).join("");
    const transform = `translate(${r4(item.x)} ${r4(item.y)}) scale(${r4(item.scale)}) translate(${r4(-box.x)} ${r4(-box.y)})`;
    return `<g class="ds-generated" data-typical-generated="${item.typicalId.replaceAll('"', "&quot;")}" data-gen-hash="${item.column.hash}" transform="${transform}" stroke="#000" fill="#000" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
  } finally {
    setBodyFace(prev);
  }
}
