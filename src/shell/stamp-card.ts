import "../styles/place-marks.css";
import { STAMPS, STAMP_INK } from "../document/placed-marks.ts";
import { armedStamp } from "../sheet/place-state.ts";
import { paintCommandPrompt } from "./command-bar.ts";
import { armTool } from "./contracts.ts";
import { icon } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * Survey's Stamp card (StampPickerCard.jsx): the preset stamps, two across, at
 * the top right of the drawing while the Stamp tool is on. A tile picked stays
 * picked, so each click on the page drops another. Esc lets go of the tile,
 * then of the tool.
 */

let card: HTMLElement | null = null;
let host: HTMLElement | null = null;

const LINE = 13.75;

export function stampTileSvg(lines: readonly string[]): string {
  const first = 30 - ((lines.length - 1) * LINE) / 2;
  const words = lines.map((line, index) => `<text x="60" y="${first + index * LINE}" fill="${STAMP_INK}" font-size="11" font-family="Helvetica, Arial" text-anchor="middle" dominant-baseline="central">${line}</text>`);
  return `<svg viewBox="-2 -2 124 64" aria-hidden="true"><rect width="120" height="60" fill="none" stroke="${STAMP_INK}" stroke-width="2"/>${words.join("")}</svg>`;
}

export function stampCardHtml(): string {
  const tiles = STAMPS.map((stamp) => `<button type="button" class="pm-stamp" role="option" aria-selected="${armedStamp.get() === stamp.key}" data-pm-stamp="${stamp.key}" ${tipAttrs(stamp.lines.join(" "))}>${stampTileSvg(stamp.lines)}</button>`);
  return `<header class="pm-card-head"><h2>Stamp</h2><button type="button" class="icon-btn" data-pm-close ${tipAttrs("Close")}>${icon("x", 16)}</button></header><div class="pm-card-body"><p class="pm-card-group">Preset</p><div class="pm-stamps" role="listbox" aria-label="Preset stamps">${tiles.join("")}</div></div>`;
}

function place(): void {
  if (!card || !host) return;
  const at = host.getBoundingClientRect();
  card.style.top = `${Math.round(at.top + 10)}px`;
  card.style.right = `${Math.round(window.innerWidth - at.right + 10)}px`;
  card.style.maxHeight = `${Math.max(160, Math.round(at.height - 80))}px`;
}

function mark(): void {
  for (const tile of card?.querySelectorAll<HTMLElement>("[data-pm-stamp]") ?? []) tile.setAttribute("aria-selected", String(tile.dataset.pmStamp === armedStamp.get()));
  if (card) paintCommandPrompt(document, "stamp", 0);
}

function onKey(event: KeyboardEvent): void {
  if (event.key !== "Escape" || !armedStamp.get() || document.querySelector("[data-home-dialog]")) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  armedStamp.set(null);
}

/** Called on each paint of the desk: the card is up while Stamp is the tool. */
export function syncStampCard(on: boolean, desk: HTMLElement | null): void {
  host = desk;
  if (!on || !desk) {
    if (!card) return;
    card.remove();
    card = null;
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", place);
    armedStamp.set(null);
    return;
  }
  if (!card) {
    card = document.createElement("section");
    card.className = "pm-card";
    card.setAttribute("aria-label", "Stamp");
    card.dataset.stampCard = "";
    card.innerHTML = stampCardHtml();
    card.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-pm-close]")) return void armTool.peek()?.("select");
      const key = target?.closest<HTMLElement>("[data-pm-stamp]")?.dataset.pmStamp;
      if (key) armedStamp.set(armedStamp.get() === key ? null : key);
    });
    document.querySelector("#app")!.after(card);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", place);
  }
  place();
}

armedStamp.onChange(mark);
