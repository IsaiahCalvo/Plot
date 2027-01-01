import { cornerOf, cursorForHandle } from "./handle-drag.ts";
import { KIT, kitFactor, kitTier, padBasePx, padFactor } from "./handle-kit.ts";
import { CORNER_IDS, EDGE_IDS, type HandleId } from "./handles.ts";
import { tileHits } from "./kit-tile.ts";

/**
 * The shared handle kit on an HTML box: the Note: box, an added view's frame,
 * a placed schedule and the title block. Survey's eight grabbers (round
 * corners, a pill on each edge) placed in percent of the box, so they ride its
 * size. handles.css draws them. `cullKitBoxes` runs Survey's tiers and its
 * never-collide pads on each box after a paint and after a zoom: pills go
 * first, then every corner but the bottom right one.
 */

export const KIT_BOX_IDS: readonly HandleId[] = [...CORNER_IDS, ...EDGE_IDS];

const UNIT = { xIn: 0, yIn: 0, widthIn: 100, heightIn: 100 };

/** What a tier hides: pills hide from "corners" down, three corners at "single". */
function hideAt(id: HandleId): string {
  if ((EDGE_IDS as readonly string[]).includes(id)) return "corners";
  return id === "br" ? "" : "single";
}

/** The grabbers, each carrying `own(id)`: the attribute its drag code reads. */
export function kitHandlesHtml(own: (id: HandleId) => string, cls = "kit-box-handle", ids: readonly HandleId[] = KIT_BOX_IDS): string {
  return ids
    .map((id) => {
      const at = cornerOf(id, UNIT);
      const edge = (EDGE_IDS as readonly string[]).includes(id);
      const across = id === "mt" || id === "mb";
      const w = edge ? (across ? KIT.pillLong : KIT.pillShort) : KIT.cornerR * 2;
      const h = edge ? (across ? KIT.pillShort : KIT.pillLong) : KIT.cornerR * 2;
      const look = edge ? "kit-html-pill" : "kit-html-dot";
      const hide = hideAt(id);
      return `<span class="${cls} kit-html ${look}" ${own(id)} data-kit-handle="${id}"${hide ? ` data-kit-tier-hide="${hide}"` : ""} style="left:${at.xIn}%;top:${at.yIn}%;cursor:${cursorForHandle(id).replaceAll('"', "&quot;")};--hw:${w};--hh:${h}" aria-hidden="true"></span>`;
    })
    .join("");
}

function coarse(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

/** Survey's tiers and pads on every `[data-kit-box]` under `root`, at the desk's zoom. */
export function cullKitBoxes(root: ParentNode, zoom: number): void {
  const k = kitFactor(zoom);
  const base = padBasePx(coarse(), KIT.cornerR * 2) * padFactor(zoom);
  for (const box of root.querySelectorAll<HTMLElement>("[data-kit-box]")) {
    const rect = box.getBoundingClientRect();
    if (!(rect.width > 0)) continue;
    const tier = kitTier(rect.width, rect.height, zoom);
    if (box.dataset.kitTier !== tier) box.dataset.kitTier = tier;
    const shown = [...box.querySelectorAll<HTMLElement>(":scope > [data-kit-handle]")].filter((el) => {
      const hide = el.dataset.kitTierHide;
      return !(hide === "corners" ? tier !== "all" : hide === "single" ? tier === "single" : false);
    });
    const items = shown.map((el) => {
      const id = el.dataset.kitHandle as HandleId;
      const at = cornerOf(id, { xIn: 0, yIn: 0, widthIn: rect.width, heightIn: rect.height });
      const w = Number(el.style.getPropertyValue("--hw")) * k;
      const h = Number(el.style.getPropertyValue("--hh")) * k;
      return { id, x: at.xIn, y: at.yIn, visW: w, visH: h, pad: base };
    });
    for (const hit of tileHits(items).rects) {
      const el = shown.find((node) => node.dataset.kitHandle === hit.id);
      el?.style.setProperty("--pw", String(Math.round(hit.w * 100) / 100));
      el?.style.setProperty("--ph", String(Math.round(hit.h * 100) / 100));
    }
  }
}

/**
 * The live size under a box on the paper while a grabber drags it, as a Shape's width and height
 * pills (canvas-feedback.ts boxPillsSvg) and Survey's readout: one chip, in paper inches.
 * `null` takes it off.
 */
export function showKitSize(frame: HTMLElement, size: { widthIn: number; heightIn: number } | null): void {
  let chip = frame.querySelector<HTMLElement>(":scope > .kit-size");
  if (!size) {
    chip?.remove();
    return;
  }
  if (!chip) {
    chip = frame.ownerDocument.createElement("span");
    chip.className = "kit-size";
    chip.setAttribute("aria-hidden", "true");
    frame.append(chip);
  }
  chip.textContent = `${size.widthIn.toFixed(2)}" × ${size.heightIn.toFixed(2)}"`;
}
