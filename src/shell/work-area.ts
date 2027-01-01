/**
 * The work area. The whole set moves the desk with its zoom by margins (whole-set.ts applyInsets), so there the
 * desk is as big as one page on screen: what lines up with the canvas asks for the room the desk stands in, not
 * the desk. The tool bar slid under the strip as he zoomed out (KAL-1001), and a Schedule opened as narrow as the
 * page over it, 131 px at its worst (KAL-1016).
 */
export function workAreaOf(desk: HTMLElement): DOMRect {
  const box = desk.getBoundingClientRect();
  const html = document.documentElement;
  if (!html.classList.contains("has-whole-set")) return box;
  const inset = (side: string): number => Number.parseFloat(html.style.getPropertyValue(`--ws-${side}`)) || 0;
  const [top, right, bottom, left] = [inset("t"), inset("r"), inset("b"), inset("l")];
  return new DOMRect(box.left - left, box.top - top, box.width + left + right, box.height + top + bottom);
}
