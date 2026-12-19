import type { PlotAction, PlotDocument } from "../document/model.ts";
import { closetsOf } from "../document/wall-fields/closets.ts";
import { closetGear } from "../document/wall-fields/gear.ts";
import { itemsToFit } from "../document/wall-fields/draw-existing.ts";
import { cleanBoxName, feetInches, fitOnWall, inchesPerPx, tracedWall, WALL_PHOTO_MAX_BOXES, WALL_PHOTO_NAME_MAX, wallPhotoFrom, wallPhotoOf, type WallPhoto, type WallPhotoBox, type WallPhotoScale } from "../document/wall-fields/wall-photo.ts";
import { focusDeskForKeys } from "../shell/tab-start.ts";

/**
 * Trace an existing closet wall from its photo (KAL-499). Three steps, each a
 * button along the top: Scale (click two points, say how far apart they are
 * on the wall), Wall area (drag the part EDC may use, the plywood), and
 * Existing gear (drag a box over each panel and name it). While he works, the
 * photo shows EDC's own boxes where Plot would put them, in blue, and the foot
 * says what does not fit. Save is one undo step; Cancel or Esc keeps the job
 * as it was. Everything is in photo pixels: the SVG over the picture has the
 * photo's size as its viewBox, so a point on screen is a point on the photo.
 */

type Mode = "scale" | "area" | "boxes";
type Run = (actions: PlotAction[], label: string, words: string) => void;

/** Lengths a closet photo nearly always shows, inches. */
const REFERENCES: readonly { readonly id: string; readonly words: string; readonly inches: number }[] = [
  { id: "ply-w", words: "Plywood sheet, width (4'-0\")", inches: 48 },
  { id: "ply-h", words: "Plywood sheet, height (8'-0\")", inches: 96 },
  { id: "door-w", words: "Door, width (3'-0\")", inches: 36 },
  { id: "door-h", words: "Door, height (7'-0\")", inches: 84 },
  { id: "tile", words: "Ceiling tile (2'-0\")", inches: 24 },
];

let closeOpen: (() => void) | null = null;

export function closeWallPhotoTrace(): boolean {
  if (!closeOpen) return false;
  closeOpen();
  return true;
}

/** "48", "4'", "4'-0\"", "4' 6", "4 ft 6 in", "54in": inches, or null. */
export function lengthInches(text: string): number | null {
  const s = text.trim().toLowerCase().replace(/feet|foot|ft/g, "'").replace(/inches|inch|in/g, '"').replace(/\s+/g, " ");
  if (!s) return null;
  const both = /^(\d+(?:\.\d+)?)\s*'\s*-?\s*(\d+(?:\.\d+)?)?\s*"?$/.exec(s);
  if (both) return Number(both[1]) * 12 + (both[2] ? Number(both[2]) : 0);
  const inches = /^(\d+(?:\.\d+)?)\s*"?$/.exec(s);
  return inches ? Number(inches[1]) : null;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function imageUrl(photo: WallPhoto): string {
  return `data:${photo.image.mimeType};base64,${photo.image.bytesBase64}`;
}

/** EDC's boxes for this closet, as the wall would fit them. */
function gearFor(doc: PlotDocument, key: string) {
  const closets = closetsOf(doc);
  const closet = closets.find((c) => c.key === key);
  if (!closet) return null;
  const gear = closetGear(doc, closet, closets.length, closets);
  return { name: closet.name, items: itemsToFit(gear.wall, gear.rack) };
}

/** The action that keeps the photo as traced, or takes it off. */
export function wallPhotoAction(closetKey: string, photo: WallPhoto | null): PlotAction {
  if (!photo) return { type: "setWallPhoto", closetKey, photo: null };
  const { kind: _kind, ...image } = photo.image;
  return { type: "setWallPhoto", closetKey, photo: { image, ...(photo.scale ? { scale: photo.scale } : {}), ...(photo.area ? { area: photo.area } : {}), boxes: photo.boxes } };
}

export function openWallPhotoTrace(doc: PlotDocument, closetKey: string, run: Run, given?: WallPhoto): void {
  closeWallPhotoTrace();
  const start = given ?? wallPhotoOf(doc, closetKey);
  const found = gearFor(doc, closetKey);
  if (!start || !found) return;
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let photo: WallPhoto = start;
  let mode: Mode = start.scale ? "boxes" : "scale";
  let picked = -1;
  let pending: { x: number; y: number } | null = null;
  let drag: { x: number; y: number; cx: number; cy: number } | null = null;
  const { widthPx: W, heightPx: H } = photo.image;
  const stroke = Math.max(W, H) / 400;

  const root = document.createElement("div");
  root.className = "dialog-backdrop wpt-backdrop";
  root.dataset.wallPhotoTrace = closetKey;
  root.innerHTML = `
    <div class="dialog wpt" role="dialog" aria-modal="true" aria-labelledby="wpt-title">
      <div class="dialog-head">
        <h2 id="wpt-title">Trace the wall: ${esc(found.name)}</h2>
        <button type="button" class="p-btn is-icon dialog-x" data-wpt-cancel aria-label="Close"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
      </div>
      <div class="wpt-steps" role="toolbar" aria-label="Steps">
        <button type="button" class="p-btn" data-wpt-mode="scale">1. Scale</button>
        <button type="button" class="p-btn" data-wpt-mode="area">2. Wall area</button>
        <button type="button" class="p-btn" data-wpt-mode="boxes">3. Existing gear</button>
      </div>
      <p class="dialog-sub" data-wpt-how></p>
      <div class="wpt-body">
        <div class="wpt-stage" data-wpt-stage>
          <img class="wpt-photo" src="${esc(imageUrl(photo))}" alt="Photo of the wall" width="${W}" height="${H}" draggable="false" />
          <svg class="wpt-over" data-wpt-over viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"></svg>
        </div>
        <div class="wpt-side">
          <div data-wpt-scale-form>
            <label class="p-row"><span class="p-label">The line is</span>
              <span class="pp-select"><select data-wpt-ref aria-label="What the line measures">${REFERENCES.map((r) => `<option value="${r.id}">${esc(r.words)}</option>`).join("")}<option value="typed">A length I measured</option></select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>
            </label>
            <label class="p-row"><span class="p-label">Length</span><input class="p-input" data-wpt-length data-kind="text" type="text" inputmode="decimal" aria-label="Length on the wall" placeholder="4'-0&quot; or 48" /></label>
          </div>
          <p class="pp-note" data-wpt-boxes-none>No existing gear boxed yet.</p>
          <ul class="wpt-list" data-wpt-list></ul>
          <button type="button" class="p-btn" data-wpt-area-clear hidden>Use the whole photo</button>
        </div>
      </div>
      <p class="pp-note" data-wpt-say role="status" aria-live="polite"></p>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-wpt-cancel>Cancel</button>
        <button type="button" data-wpt-save>Save</button>
      </div>
    </div>`;
  document.body.append(root);
  const q = <T extends Element>(selector: string): T => root.querySelector<T>(selector)!;
  const over = q<SVGSVGElement>("[data-wpt-over]");
  const lengthField = q<HTMLInputElement>("[data-wpt-length]");
  const refField = q<HTMLSelectElement>("[data-wpt-ref]");

  // The scale form starts from what he set before.
  if (photo.scale) {
    const ref = REFERENCES.find((r) => r.inches === photo.scale!.inches);
    refField.value = ref?.id ?? "typed";
    lengthField.value = feetInches(photo.scale.inches);
  } else {
    lengthField.value = feetInches(REFERENCES[0]!.inches);
  }

  const toPhoto = (event: PointerEvent): { x: number; y: number } => {
    const box = over.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * W;
    const y = ((event.clientY - box.top) / box.height) * H;
    return { x: Math.max(0, Math.min(W, x)), y: Math.max(0, Math.min(H, y)) };
  };

  const typedInches = (): number | null => {
    const ref = REFERENCES.find((r) => r.id === refField.value);
    return ref ? ref.inches : lengthInches(lengthField.value);
  };

  const setScale = (scale: WallPhotoScale | undefined): void => {
    const next = wallPhotoFrom({ ...photo, scale });
    if (next) photo = next;
  };

  const say = (): string => {
    const k = inchesPerPx(photo);
    if (!k) return "Set the scale first: click two points a known distance apart.";
    const wall = tracedWall(photo)!;
    const fit = fitOnWall(wall, found.items.map((g) => ({ id: g.key, w: g.size.w, h: g.size.h })));
    const size = `The wall traces about ${feetInches(wall.wIn)} wide x ${feetInches(wall.hIn)} high.`;
    if (!found.items.length) return `${size} EDC has nothing to hang here.`;
    if (!fit.misfit.length) return `${size} EDC's ${found.items.length === 1 ? "box fits" : `${found.items.length} boxes fit`}, shown in blue.`;
    const names = fit.misfit.map((id) => found.items.find((g) => g.key === id)).map((g) => g?.tag || g?.label).join(", ");
    return `${size} Does not fit: ${names}. Mount ${fit.misfit.length === 1 ? "it" : "them"} on another wall, in another room or above the ceiling.`;
  };

  const rectSvg = (r: { x: number; y: number; w: number; h: number }, cls: string, extra = ""): string =>
    `<rect class="${cls}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" stroke-width="${stroke}" ${extra}/>`;

  const paint = (): void => {
    const parts: string[] = [];
    const area = photo.area;
    if (area) parts.push(`<path class="wpt-shade" fill-rule="evenodd" d="M0 0H${W}V${H}H0Z M${area.x} ${area.y}h${area.w}v${area.h}h${-area.w}Z"/>`, rectSvg(area, "wpt-area"));
    photo.boxes.forEach((box, index) => parts.push(rectSvg(box, `wpt-box${index === picked ? " is-picked" : ""}`, `data-wpt-box="${index}"`), `<text class="wpt-label" x="${box.x + stroke * 2}" y="${box.y + stroke * 7}" font-size="${stroke * 6}">${esc(box.name)}</text>`));
    // EDC's boxes, where the wall drawing would put them.
    const k = inchesPerPx(photo);
    const wall = k ? tracedWall(photo) : null;
    if (k && wall) {
      const ax = area?.x ?? 0, ay = area?.y ?? 0;
      const fit = fitOnWall(wall, found.items.map((g) => ({ id: g.key, w: g.size.w, h: g.size.h })));
      for (const spot of fit.placed) {
        const g = found.items.find((one) => one.key === spot.id);
        const r = { x: ax + spot.x / k, y: ay + spot.y / k, w: spot.w / k, h: spot.h / k };
        parts.push(rectSvg(r, "wpt-edc"), `<text class="wpt-label is-edc" x="${r.x + stroke * 2}" y="${r.y + stroke * 7}" font-size="${stroke * 6}">${esc(g?.tag || g?.label || "")}</text>`);
      }
    }
    const s = photo.scale;
    if (s) parts.push(`<line class="wpt-scale" x1="${s.ax}" y1="${s.ay}" x2="${s.bx}" y2="${s.by}" stroke-width="${stroke * 1.5}"/>`, ...[[s.ax, s.ay], [s.bx, s.by]].map(([x, y]) => `<circle class="wpt-dot" cx="${x}" cy="${y}" r="${stroke * 3}"/>`));
    if (pending) parts.push(`<circle class="wpt-dot is-pending" cx="${pending.x}" cy="${pending.y}" r="${stroke * 3}"/>`);
    if (drag) parts.push(rectSvg({ x: Math.min(drag.x, drag.cx), y: Math.min(drag.y, drag.cy), w: Math.abs(drag.cx - drag.x), h: Math.abs(drag.cy - drag.y) }, mode === "area" ? "wpt-area is-drawing" : "wpt-box is-drawing"));
    over.innerHTML = parts.join("");
    q<HTMLElement>("[data-wpt-say]").textContent = say();
  };

  const listHtml = (): void => {
    const list = q<HTMLUListElement>("[data-wpt-list]");
    list.innerHTML = photo.boxes.map((box, index) => `<li class="wpt-row${index === picked ? " is-picked" : ""}"><input class="p-input" data-wpt-name="${index}" data-kind="name" type="text" maxlength="${WALL_PHOTO_NAME_MAX}" value="${esc(box.name)}" aria-label="Name of box ${index + 1}" /><button type="button" class="p-btn is-icon" data-wpt-drop="${index}" aria-label="Take off ${esc(box.name)}" title="Take this box off"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></li>`).join("");
    q<HTMLElement>("[data-wpt-boxes-none]").hidden = mode !== "boxes" || photo.boxes.length > 0;
    list.hidden = mode !== "boxes";
  };

  const showMode = (next: Mode): void => {
    mode = next;
    pending = null;
    root.querySelectorAll<HTMLButtonElement>("[data-wpt-mode]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.wptMode === mode)));
    q<HTMLElement>("[data-wpt-how]").textContent =
      mode === "scale" ? "Click two points a known distance apart, such as the two edges of a plywood sheet. Then say what the line measures."
      : mode === "area" ? "Drag over the part of the wall EDC may use, such as the plywood. Leave it to use the whole photo."
      : "Drag a box over each panel or piece of gear already on the wall, then name it.";
    q<HTMLElement>("[data-wpt-scale-form]").hidden = mode !== "scale";
    q<HTMLElement>("[data-wpt-area-clear]").hidden = mode !== "area" || !photo.area;
    listHtml();
    paint();
  };

  root.querySelectorAll<HTMLButtonElement>("[data-wpt-mode]").forEach((button) => button.addEventListener("click", () => showMode(button.dataset.wptMode as Mode)));

  const rescale = (): void => {
    const inches = typedInches();
    if (photo.scale && inches && inches > 0) setScale({ ...photo.scale, inches });
    paint();
  };
  refField.addEventListener("change", () => {
    const ref = REFERENCES.find((r) => r.id === refField.value);
    if (ref) lengthField.value = feetInches(ref.inches);
    else lengthField.select();
    rescale();
  });
  lengthField.addEventListener("input", () => {
    if (refField.value !== "typed") refField.value = "typed";
    rescale();
  });
  q<HTMLButtonElement>("[data-wpt-area-clear]").addEventListener("click", () => {
    const { area: _area, ...rest } = photo;
    photo = rest;
    showMode("area");
  });

  const stage = q<HTMLElement>("[data-wpt-stage]");
  stage.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const at = toPhoto(event);
    if (mode === "scale") {
      if (!pending) {
        pending = at;
      } else {
        const inches = typedInches() ?? 48;
        const before = photo.scale;
        setScale({ ax: pending.x, ay: pending.y, bx: at.x, by: at.y, inches });
        pending = null;
        // Two clicks on one spot set nothing: the old scale stays.
        if (photo.scale === before) q<HTMLElement>("[data-wpt-say]").textContent = "Those points are too close. Click two points farther apart.";
      }
      paint();
      return;
    }
    const hit = mode === "boxes" ? (event.target as Element).closest?.("[data-wpt-box]") : null;
    if (hit) {
      picked = Number((hit as SVGElement).dataset.wptBox);
      listHtml();
      paint();
      return;
    }
    drag = { x: at.x, y: at.y, cx: at.x, cy: at.y };
    stage.setPointerCapture(event.pointerId);
    paint();
  });
  stage.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const at = toPhoto(event);
    drag.cx = at.x;
    drag.cy = at.y;
    paint();
  });
  const endDrag = (): void => {
    if (!drag) return;
    const r = { x: drag.x, y: drag.y, w: drag.cx - drag.x, h: drag.cy - drag.y };
    drag = null;
    // A tap is not a box: anything under 1% of the photo across is a slip.
    if (Math.abs(r.w) < W / 100 || Math.abs(r.h) < H / 100) {
      paint();
      return;
    }
    if (mode === "area") {
      photo = wallPhotoFrom({ ...photo, area: r }) ?? photo;
      showMode("area");
      return;
    }
    if (photo.boxes.length >= WALL_PHOTO_MAX_BOXES) {
      q<HTMLElement>("[data-wpt-say]").textContent = `A wall keeps ${WALL_PHOTO_MAX_BOXES} boxes at most.`;
      return;
    }
    const next = wallPhotoFrom({ ...photo, boxes: [...photo.boxes, { name: "Existing panel", ...r }] });
    if (next && next.boxes.length > photo.boxes.length) {
      photo = next;
      picked = photo.boxes.length - 1;
      listHtml();
      paint();
      // The new box's name is ready to type over.
      const field = root.querySelector<HTMLInputElement>(`[data-wpt-name="${picked}"]`);
      field?.focus();
      field?.select();
    } else paint();
  };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", () => {
    drag = null;
    paint();
  });

  const list = q<HTMLUListElement>("[data-wpt-list]");
  list.addEventListener("input", (event) => {
    const field = event.target as HTMLInputElement;
    const index = Number(field.dataset.wptName);
    if (!Number.isInteger(index) || !photo.boxes[index]) return;
    const boxes: WallPhotoBox[] = photo.boxes.map((box, k) => (k === index ? { ...box, name: field.value } : box));
    photo = { ...photo, boxes };
    paint();
  });
  list.addEventListener("focusin", (event) => {
    const index = Number((event.target as HTMLElement).dataset.wptName ?? (event.target as HTMLElement).dataset.wptDrop);
    if (Number.isInteger(index) && index !== picked) {
      picked = index;
      root.querySelectorAll(".wpt-row").forEach((row, k) => row.classList.toggle("is-picked", k === picked));
      paint();
    }
  });
  const dropBox = (index: number): void => {
    photo = { ...photo, boxes: photo.boxes.filter((_, k) => k !== index) };
    picked = Math.min(index, photo.boxes.length - 1);
    listHtml();
    paint();
    (root.querySelector<HTMLElement>(`[data-wpt-name="${picked}"]`) ?? q<HTMLElement>("[data-wpt-mode='boxes']")).focus();
  };
  list.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLElement>("[data-wpt-drop]");
    if (button) dropBox(Number(button.dataset.wptDrop));
  });

  const close = (): void => {
    root.remove();
    closeOpen = null;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    else focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]"));
  };
  closeOpen = close;
  root.querySelectorAll("[data-wpt-cancel]").forEach((button) => button.addEventListener("click", close));
  q<HTMLButtonElement>("[data-wpt-save]").addEventListener("click", () => {
    const boxes = photo.boxes.map((box) => ({ ...box, name: cleanBoxName(box.name) }));
    const clean = wallPhotoFrom({ ...photo, closetKey, boxes });
    if (!clean) return;
    close();
    const traced = tracedWall(clean);
    run([wallPhotoAction(closetKey, clean)], "Trace wall photo", traced ? `${found.name}'s wall prints from the photo, about ${feetInches(traced.wIn)} wide` : `${found.name}'s wall photo is saved. Set the scale to draw it`);
  });
  root.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      if (pending || drag) {
        pending = null;
        drag = null;
        paint();
        return;
      }
      close();
      return;
    }
    const inField = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement;
    if ((event.key === "Delete" || event.key === "Backspace") && !inField && mode === "boxes" && picked >= 0) {
      event.preventDefault();
      dropBox(picked);
    }
  });
  showMode(mode);
  q<HTMLElement>(`[data-wpt-mode="${mode}"]`).focus();
}
