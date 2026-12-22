/**
 * An SVG's units to screen pixels, right in Safari too.
 *
 * Safari's `getScreenCTM` leaves out a CSS scale on the HTML around the SVG, and the desk zooms with one: at 30% a
 * drag moved a Device under a third as far as the pointer, and a cell's edit box opened off its cell. Its answer is
 * right at the outer SVG's top-left corner and has the wrong size from there on. So the scale is put back round that
 * corner. Other browsers' answers pass through as they are.
 */

let leavesOut: boolean | null = null;

/** Ask the browser once: does a half-size box halve the matrix of the SVG in it? */
function leavesOutCssScale(): boolean {
  if (leavesOut !== null) return leavesOut;
  if (typeof document === "undefined" || !document.body) return false;
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:0;top:0;width:10px;height:10px;transform:scale(0.5);visibility:hidden;pointer-events:none";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "10");
  svg.setAttribute("height", "10");
  box.append(svg);
  document.body.append(box);
  const scale = svg.getScreenCTM?.()?.a;
  box.remove();
  if (scale === undefined) return false;
  return (leavesOut = Math.abs(scale - 1) < 0.01);
}

export function screenMatrix(el: SVGGraphicsElement | null | undefined): DOMMatrix | null {
  const told = el?.getScreenCTM?.() ?? null;
  if (!el || !told || !leavesOutCssScale()) return told;
  let outer = (el instanceof SVGSVGElement ? el : el.ownerSVGElement) as SVGSVGElement | null;
  while (outer?.ownerSVGElement) outer = outer.ownerSVGElement;
  if (!outer) return told;
  const box = outer.getBoundingClientRect();
  if (!(outer.clientWidth > 0) || !(outer.clientHeight > 0) || !(box.width > 0) || !(box.height > 0)) return told;
  return new DOMMatrix()
    .translateSelf(box.left, box.top)
    .scaleSelf(box.width / outer.clientWidth, box.height / outer.clientHeight)
    .translateSelf(-box.left, -box.top)
    .multiplySelf(told);
}
