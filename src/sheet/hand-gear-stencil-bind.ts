import { viewportBoxInches } from "../document/sheet.ts";
import { handScaleWords, nextTag, scaleOf, type HandScale } from "../document/hand-gear.ts";
import { freeSpot, type Landing } from "../document/hand-gear-snap.ts";
import { windowKey } from "../shell/keymap.ts";
import { cleanTyped, partOf, typedProblem, type HandPart, type HandTyped, type PartRef } from "../document/hand-parts.ts";
import { sheetHost } from "./sheet-manage.ts";
import { handSheetOf, runHand, setHandPick } from "./hand-gear-pick.ts";
import { landedWords, landingAt, landingRect, showGhost, svgPoint } from "./hand-gear-desk.ts";
import { DRAG_START_PX } from "./handle-kit.ts";

/**
 * The Equipment Stencil's hands (BUILD-PLAN slice 18): search, drag a tile
 * onto the drawing with a live picture of where it lands, click a tile to
 * put it in the first clear spot, type a part number, and pick the scale.
 */

type Sheetish = NonNullable<ReturnType<typeof handSheetOf>>;

function onDesk(): Sheetish | null {
  const host = sheetHost.peek();
  return handSheetOf(host?.document(), host?.current());
}

/** Add a part as one undo step. */
function add(sheet: Sheetish, ref: PartRef, part: HandPart, xIn: number, yIn: number, at: Landing, dropped: boolean): void {
  const rack = at.rack ? { rack: at.rack.box, u: at.rack.u } : {};
  const name = nextTag(sheet.handLayout, part.prefix) || part.label;
  // A drop shows where it landed, so it says so quietly ("Dropped", main.ts), as a Visio drop says nothing.
  // A part added with a click still says where it went, since he did not choose the spot (riser walk, 2026-10-21).
  const landed = at.rack ? landedWords(sheet, name, at).replace(" sits", "") : name;
  const said = at.said ?? (dropped ? `Dropped ${landed}` : at.rack ? landed.replace(" in ", " went in ") : `Added ${name}. Drag it where it goes.`);
  // The new box is not picked: its card would stand over the boxes beside it while he keeps dropping.
  setHandPick(null);
  runHand([{ type: "addHandBox", sheetId: sheet.id, part: ref, xIn, yIn, ...rack }], "Add a box", said);
}

function addAtFreeSpot(ref: PartRef): void {
  const sheet = onDesk();
  const part = partOf(ref);
  if (!sheet || !part) return;
  const at = freeSpot(sheet.handLayout, part, viewportBoxInches(sheet));
  add(sheet, ref, part, at.xIn, at.yIn, at, false);
}

/** The hand sheet's drawing under a point, when the desk is what shows there (not a rail or a panel over it). */
function handSvgAt(sheetId: string, x: number, y: number): SVGSVGElement | null {
  const svg = document.querySelector<SVGSVGElement>(`svg[data-hand-sheet="${CSS.escape(sheetId)}"]`);
  const r = svg?.getBoundingClientRect();
  if (!svg || !r || x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
  const top = document.elementsFromPoint(x, y).find((n) => !n.closest(".gear-drag-tag"));
  return top?.closest("[data-desk]") ? svg : null;
}

function dragTile(event: PointerEvent, ref: PartRef): void {
  const part = partOf(ref);
  const sheet = onDesk();
  if (!part || !sheet) return;
  const sx = event.clientX, sy = event.clientY;
  let moved = false;
  let drop: { svg: SVGSVGElement; real: { x: number; y: number }; at: Landing } | null = null;
  const tag = document.createElement("div");
  tag.className = "gear-drag-tag";
  tag.textContent = part.label;
  const move = (e: PointerEvent): void => {
    if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) < DRAG_START_PX) return;
    if (!moved) { moved = true; document.body.append(tag); }
    tag.style.left = `${e.clientX + 12}px`;
    tag.style.top = `${e.clientY + 12}px`;
    const svg = handSvgAt(sheet.id, e.clientX, e.clientY);
    document.querySelectorAll<SVGSVGElement>("svg[data-hand-sheet]").forEach((one) => { if (one !== svg) showGhost(one, null); });
    const p = svg ? svgPoint(svg, e.clientX, e.clientY) : null;
    if (!svg || !p) { drop = null; return; }
    const s = scaleOf(sheet.handLayout.scale);
    const hit = landingAt(sheet, part, p.x - (part.size.w * s) / 2, p.y - (part.size.h * s) / 2);
    drop = { svg, ...hit };
    showGhost(svg, landingRect(sheet, part, hit.at));
  };
  const done = (e: PointerEvent): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", done, true);
    window.removeEventListener("pointercancel", done, true);
    tag.remove();
    if (drop) showGhost(drop.svg, null);
    if (e.type === "pointercancel") return;
    if (!moved) { addAtFreeSpot(ref); return; }
    if (!drop) { sheetHost.peek()?.say("Drop it on the drawing.", "error"); return; }
    add(sheet, ref, part, drop.real.x, drop.real.y, drop.at, true);
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", done, true);
  window.addEventListener("pointercancel", done, true);
}

function readTyped(form: HTMLFormElement): HandTyped {
  const data = new FormData(form);
  const n = (name: string) => { const v = String(data.get(name) ?? "").trim(); return v === "" ? undefined : Number(v); };
  const t: HandTyped = { partNumber: String(data.get("partNumber") ?? ""), maker: String(data.get("maker") ?? ""), description: String(data.get("description") ?? ""), widthIn: n("widthIn"), heightIn: n("heightIn"), units: n("units"), amps: n("amps") };
  return cleanTyped(t);
}

export function bindEquipmentStencil(root: HTMLElement): void {
  const rail = root.querySelector<HTMLElement>("[data-gear-stencil]");
  if (!rail) return;
  const search = rail.querySelector<HTMLInputElement>("[data-gear-search]");
  search?.addEventListener("input", () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let any = false;
    rail.querySelectorAll<HTMLElement>("[data-gear-group]").forEach((group) => {
      let shown = 0;
      group.querySelectorAll<HTMLElement>(".gear-tile").forEach((tile) => {
        const hit = words.every((w) => (tile.dataset.search ?? "").includes(w));
        tile.hidden = !hit;
        if (hit) shown += 1;
      });
      group.hidden = shown === 0 && !group.querySelector("[data-gear-type]");
      any ||= shown > 0;
    });
    rail.querySelector<HTMLElement>("[data-gear-none]")!.hidden = any;
  });
  search?.addEventListener("keydown", (event) => windowKey(event) || event.stopPropagation());
  rail.querySelectorAll<HTMLButtonElement>(".gear-tile").forEach((tile) => {
    tile.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      dragTile(event, JSON.parse(tile.dataset.gearPart ?? "{}") as PartRef);
    });
    // The keyboard's Enter or Space: the first clear spot, as a click does.
    tile.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      addAtFreeSpot(JSON.parse(tile.dataset.gearPart ?? "{}") as PartRef);
    });
  });
  const form = rail.querySelector<HTMLFormElement>("[data-gear-type-form]");
  form?.addEventListener("keydown", (event) => windowKey(event) || event.stopPropagation());
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const typed = readTyped(form);
    const problem = typedProblem(typed);
    const error = form.querySelector<HTMLElement>("[data-gear-type-error]")!;
    if (problem) { error.textContent = problem; error.hidden = false; return; }
    error.hidden = true;
    addAtFreeSpot(typed);
  });
  rail.querySelector<HTMLSelectElement>("[data-gear-scale]")?.addEventListener("change", (event) => {
    const sheet = onDesk();
    const scale = (event.target as HTMLSelectElement).value as HandScale;
    if (sheet) runHand([{ type: "setHandScale", sheetId: sheet.id, scale }], "Change the layout's scale", `The layout is at ${handScaleWords(scale)} on 11x17`);
  });
}
