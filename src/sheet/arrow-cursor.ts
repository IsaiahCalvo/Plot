/**
 * Survey's resize cursor (handleCursors.js, read off Drawboard): a black double arrow with a
 * white edge, turned to the exact way the grabber pulls, so a box turned 30 degrees gets arrows
 * turned 30 degrees and not the nearest of the browser's four. The browser's own cursor stays
 * behind it for when the picture can't be used.
 */
const SIZE = 18;
const ARROW = "M3 15H27M3 15L8.5 10M3 15L8.5 20M27 15L21.5 10M27 15L21.5 20";
const made = new Map<string, string>();

function arrowSvg(deg: number): string {
  const stroke = (color: string, width: number): string =>
    `<path d='${ARROW}' stroke='${color}' stroke-width='${width}' stroke-linecap='round' stroke-linejoin='round' fill='none' transform='rotate(${deg} 15 15)'/>`;
  return `<svg xmlns='http://www.w3.org/2000/svg' width='${SIZE}' height='${SIZE}' viewBox='0 0 30 30'>${stroke("white", 6)}${stroke("black", 2.5)}</svg>`;
}

/** The CSS cursor for a pull `deg` clockwise from straight right. Half a circle on, the arrow looks the same. */
export function resizeArrowCursor(deg: number, fallback: string): string {
  const folded = ((Math.round(deg) % 180) + 180) % 180;
  const key = `${folded}|${fallback}`;
  let cursor = made.get(key);
  if (!cursor) {
    // encodeURIComponent leaves ' and ( ) alone; both are safe between the double quotes.
    cursor = `url("data:image/svg+xml,${encodeURIComponent(arrowSvg(folded))}") ${SIZE / 2} ${SIZE / 2}, ${fallback}`;
    made.set(key, cursor);
  }
  return cursor;
}
