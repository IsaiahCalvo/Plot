import { reducedMotion } from "./dialog-fade.ts";

/**
 * Select mode's buttons come and go as Survey's do (utils/loadoutTransition.js,
 * KAL-988): each new one grows in from its own centre, each old one shrinks
 * out to its centre, Select and Done trade places on the same spot. 200ms, one
 * ease-in-out; nothing slides, nothing is laid out again. What leaves is a
 * still copy over the page that no key and no code finds.
 */
export const SELECT_SWAP = { ms: 200, easing: "cubic-bezier(0.45, 0, 0.55, 1)", small: "0.6" } as const;

const COUNT_LINE = ".home-count-band .home-count-tools";
const PARTS = ".home-select-btn, .home-bulk-bar .home-count-btn";

type Held = { key: string; copy: HTMLElement; box: DOMRect };

const keyOf = (button: Element): string => button.getAttribute("aria-label") ?? "";

function held(): Held[] {
  return [...document.querySelectorAll<HTMLElement>(`${COUNT_LINE} :is(${PARTS})`)].map((button) => {
    const copy = button.cloneNode(true) as HTMLElement;
    for (const { name } of [...copy.attributes]) if (name !== "class") copy.removeAttribute(name);
    // The copy keeps its look without the parents its styles are written under.
    const look = getComputedStyle(button);
    copy.style.cssText = `position:absolute;margin:0;box-sizing:border-box;width:${look.width};height:${look.height};padding:${look.padding};border:0;background:none;color:${look.color};font:${look.font};display:grid;place-items:center`;
    const glyph = copy.querySelector<SVGElement>(".ic");
    if (glyph) glyph.style.cssText = "width:16px;height:16px";
    return { key: keyOf(button), copy, box: button.getBoundingClientRect() };
  });
}

/** Paint through `paint`; when that turned Select mode on or off, its buttons swap. */
export function swapSelectButtons(paint: () => void): void {
  const was = Boolean(document.querySelector(`${COUNT_LINE} .home-bulk-bar`));
  const before = held();
  paint();
  const line = document.querySelector<HTMLElement>(COUNT_LINE);
  if (!line || before.length === 0 || reducedMotion() || was === Boolean(line.querySelector(".home-bulk-bar"))) return;
  const small = { opacity: 0, scale: SELECT_SWAP.small };
  const full = { opacity: 1, scale: "1" };
  const time = { duration: SELECT_SWAP.ms, easing: SELECT_SWAP.easing };
  const kept = new Set(before.map((each) => each.key));
  const now = [...line.querySelectorAll<HTMLElement>(PARTS)];
  for (const button of now) if (!kept.has(keyOf(button))) button.animate([small, full], time);
  const stays = new Set(now.map(keyOf));
  const layer = document.createElement("div");
  layer.className = "home-select-leaving";
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  for (const { key, copy, box } of before) {
    if (stays.has(key)) continue;
    copy.style.left = `${box.x}px`;
    copy.style.top = `${box.y}px`;
    layer.append(copy);
    copy.animate([full, small], { ...time, fill: "forwards" });
  }
  document.body.append(layer);
  window.setTimeout(() => layer.remove(), SELECT_SWAP.ms);
}
