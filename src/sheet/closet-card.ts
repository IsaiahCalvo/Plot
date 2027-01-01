import { floorText } from "../document/floor-label.ts";
import type { RackChoice, SwitchMaker } from "../document/wall-fields/catalog.ts";
import { closetsOf } from "../document/wall-fields/closets.ts";
import { closetGear } from "../document/wall-fields/gear.ts";
import { esc, sheetHost } from "./sheet-manage.ts";
import { placeFloating } from "../shell/float.ts";
import { focusDeskForKeys } from "../shell/tab-start.ts";
import { bindEquipment, equipmentHtml } from "./closet-equipment.ts";
import { choiceResetActions, closetChoiceOf, plotChoice, type ChoiceProp } from "../document/wall-fields/closet-choices.ts";
import { CHOICE_WORDS } from "../document/wall-fields/gear-words.ts";
import type { PlotAction } from "../document/model.ts";
import { isRedoKeyEvent, isUndoKeyEvent } from "../document/history.ts";
import { historyStep } from "../shell/contracts.ts";
import { coverPictureFromFile } from "../shell/front-picture-panel.ts";
import { PHOTO_ACCEPT } from "../shell/photo-file.ts";
import { itemsToFit } from "../document/wall-fields/draw-existing.ts";
import { feetInches, fitOnWall, tracedWall, wallPhotoFrom, wallPhotoOf } from "../document/wall-fields/wall-photo.ts";
import { openWallPhotoTrace, wallPhotoAction } from "./wall-photo-trace.ts";

/** A wall photo's longest side as kept: enough to trace a panel's edge, small enough to ride in the job. */
const WALL_PHOTO_MAX_PX = 2000;
const WALL_PHOTO_KEEP_BYTES = 900_000;

/**
 * Double-click a closet's column on a G Sheet: a small card with the two
 * things only he knows (decisions 1 and 5). Is the wall new plywood Plot can
 * lay out, or an existing wall nobody has measured? Who furnishes the rack,
 * switches, UPS and PDU? It also lists what Plot wants him to check, and
 * the Equipment table for single boxes (closet-equipment.ts). Each change is
 * one undo step and the Sheet redraws at once.
 */

let closeOpen: (() => void) | null = null;

export function closeClosetCard(): boolean {
  if (!closeOpen) return false;
  closeOpen();
  return true;
}

function cardHtml(key: string): string | null {
  const doc = sheetHost.peek()?.document();
  if (!doc) return null;
  const closets = closetsOf(doc);
  const closet = closets.find((c) => c.key === key);
  if (!closet) return null;
  const gear = closetGear(doc, closet, closets.length, closets);
  const wall = closet.setting.wall ?? "new";
  const net = closet.setting.network ?? "edc";
  const rack = closet.setting.rack ?? "auto";
  const maker = closet.setting.switchMaker ?? "aruba";
  const opt = (value: string, on: string, words: string) => `<option value="${value}" ${value === on ? "selected" : ""}>${esc(words)}</option>`;
  // A choice he made wears the override dot and offers Plot's back; Plot's own choice is never stored (closet-choices.ts).
  const mine = closetChoiceOf(doc, key);
  const own = (doc.closets ?? []).some((c) => c.id === key);
  const field = (prop: ChoiceProp, label: string, select: string): string => {
    const set = mine?.[prop === "switches" ? "switchMaker" : prop] !== undefined;
    const plot = CHOICE_WORDS[prop].values[plotChoice(prop, own, doc, key)] ?? "";
    const dot = set ? `<span class="ov-dot" aria-label="Set by you" title="Set by you"></span>` : "";
    const back = set ? `<button type="button" class="pp-btn cc-plot" data-closet-plot="${prop}" title="${esc(`Plot's choice: ${plot}`)}">Use Plot's choice</button>` : "";
    return `<div class="menu-field cc-field${set ? " is-mine" : ""}"><span class="cc-label">${dot}<label for="cc-${prop}">${esc(label)}</label>${back}</span>${select}</div>`;
  };
  const sel = (prop: ChoiceProp, attr: string, aria: string, options: string): string => `<span class="pp-select"><select id="cc-${prop}" ${attr} aria-label="${esc(aria)}">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>`;
  const count = closet.field.length;
  const checks = gear.warnings.length
    ? `<p class="closet-card-sub">Check these:</p><ul class="closet-card-checks">${gear.warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>`
    : `<p class="closet-card-sub">Nothing to check.</p>`;
  return `
    <p class="popover-head" tabindex="-1" data-closet-head>${esc(closet.name)}</p>
    <p class="closet-card-sub">${floorText(closet.floor)}. ${count === 1 ? "1 Block homes" : `${count} Blocks home`} here.</p>
    <div class="cc-fields">
    ${field("wall", "Wall", sel("wall", "data-closet-wall", "Wall", `${opt("new", wall, "New plywood, Plot lays it out")}${opt("existing", wall, "Existing wall, field verify")}`))}
    ${field("rack", "Rack", sel("rack", "data-closet-rack", "Rack", `${opt("auto", rack, "Plot picks: 12U, or 18U if it's full")}${opt("6e", rack, "6U wall rack")}${opt("6", rack, "8U wall rack")}${opt("10", rack, "10U wall rack")}${opt("12", rack, "12U wall rack")}${opt("16", rack, "16U wall rack")}${opt("18", rack, "18U wall rack")}${opt("18f", rack, "18U floor rack on wheels")}${opt("25", rack, "25U floor cabinet")}${opt("42", rack, "42U floor cabinet")}${opt("45", rack, "45U floor cabinet, 36 in deep")}${opt("existing", rack, "Existing rack, by others")}${opt("none", rack, "No rack: the gear hangs on the wall")}`))}
    ${field("switches", "Switches", sel("switches", "data-closet-switches", "Switches", `${opt("aruba", maker, "HPE Aruba CX 6100")}${opt("meraki", maker, "Cisco Meraki MS130")}${opt("eagleeye", maker, "Eagle Eye Networks")}`))}
    ${field("network", "Rack, switches, UPS and PDU", sel("network", "data-closet-network", "Who furnishes the network gear", `${opt("edc", net, "By you")}${opt("others", net, "By others")}`))}
    </div>
    ${wall === "existing" ? wallPhotoHtml(doc, key, gear) : ""}
    ${checks}
    ${equipmentHtml(gear)}
    <p class="closet-card-sub ce-say" role="status" data-ce-say></p>
    <div class="sheet-add-actions"><button type="button" class="p-btn is-primary" data-closet-done>Done</button></div>`;
}

/** An existing wall's photo row (KAL-499): add one, trace it, or take it off, and what fits. */
function wallPhotoHtml(doc: NonNullable<ReturnType<NonNullable<ReturnType<typeof sheetHost.peek>>["document"]>>, key: string, gear: ReturnType<typeof closetGear>): string {
  const photo = wallPhotoOf(doc, key);
  const pick = `<label class="pp-btn fp-attach-file cc-photo-pick">${photo ? "Replace photo" : "Add wall photo"}<input type="file" accept="${PHOTO_ACCEPT}" data-closet-photo-file aria-label="${photo ? "Replace the wall photo" : "Add a photo of the existing wall"}" /></label>`;
  if (!photo) return `<div class="menu-field cc-field cc-photo"><span class="cc-label">Wall photo</span><div class="cc-photo-row">${pick}</div><p class="closet-card-sub">Take it square on, with a plywood sheet or a door in view. Plot draws the wall to scale and fits EDC's boxes.</p></div>`;
  const wallIn = tracedWall(photo);
  const items = itemsToFit(gear.wall, gear.rack);
  const fit = wallIn ? fitOnWall(wallIn, items.map((g) => ({ id: g.key, w: g.size.w, h: g.size.h }))) : null;
  const misfit = fit ? fit.misfit.map((id) => items.find((g) => g.key === id)).map((g) => g?.tag || g?.label) : [];
  const state = !wallIn ? "Not to scale yet. Trace it to set the scale."
    : `About ${feetInches(wallIn.wIn)} wide, ${photo.boxes.length === 1 ? "1 existing box" : `${photo.boxes.length} existing boxes`}. ${misfit.length ? `Does not fit: ${misfit.join(", ")}.` : items.length ? "EDC's boxes fit." : ""}`;
  const thumb = `<img class="cc-photo-thumb" src="data:${photo.image.mimeType};base64,${photo.image.bytesBase64}" alt="Photo of the existing wall" width="${photo.image.widthPx}" height="${photo.image.heightPx}" />`;
  return `<div class="menu-field cc-field cc-photo"><span class="cc-label">Wall photo</span>${thumb}<div class="cc-photo-row"><button type="button" class="pp-btn" data-closet-photo-trace>Trace…</button>${pick}<button type="button" class="pp-btn" data-closet-photo-drop>Remove</button></div><p class="closet-card-sub${misfit.length ? " is-warn" : ""}" data-closet-photo-state>${esc(state)}</p></div>`;
}

/**
 * Open a closet's card beside a point. With a box's key, the card opens on that
 * box's row in the Equipment table, its first field focused and the row marked:
 * Visio's double-click or F2 on a shape opens the shape's own data, not the page's.
 */
export function openClosetCard(key: string, at: { x: number; y: number }, boxKey?: string): void {
  closeClosetCard();
  const host = sheetHost.peek();
  const html = cardHtml(key);
  if (!host || !html) return;
  const card = document.createElement("form");
  card.className = "popover sheet-add closet-card";
  card.dataset.closetCard = key;
  card.setAttribute("aria-label", "Closet settings");
  card.innerHTML = html;
  // In a holder of its own, not straight on body: a full repaint sweeps `body > .popover` (chrome-ui.ts), and a change
  // made here (the network gear, a box) can repaint the whole desk; the card stays open across it.
  const holder = document.createElement("div");
  holder.className = "closet-card-holder";
  holder.append(card);
  document.body.append(holder);
  // Under the page tabs, never on them: the typed-part form makes the card tall (UI audit 8), as the Issue dialog keeps clear.
  const room = (): { x: number; y: number; width: number; height: number } => {
    const tabs = document.querySelector<HTMLElement>("[data-sheet-tabs-host]")?.getBoundingClientRect();
    const y = tabs && tabs.height > 0 ? Math.round(tabs.bottom) : 0;
    return { x: 0, y, width: window.innerWidth, height: window.innerHeight - y };
  };
  card.style.maxHeight = `${room().height - 16}px`;
  // Placed once, then pinned: a change that adds a row (a dot, "Use Plot's") made the card taller, and the
  // float slid it up 34 px a frame later, under the pointer. It now stays put and scrolls inside instead,
  // as Visio's Shape Data window and Excel's dialogs stay where they opened.
  card.style.position = "fixed";
  card.style.left = `${Math.round(at.x)}px`;
  card.style.top = `${Math.round(at.y)}px`;
  void placeFloating(card, at, { placement: "bottom-start", gap: 6, room }).then(() => {
    const top = card.getBoundingClientRect().top;
    card.style.maxHeight = `${Math.max(160, Math.floor(window.innerHeight - top - 8))}px`;
  });
  const send = (patch: { wall?: "new" | "existing"; network?: "edc" | "others"; rack?: RackChoice; switchMaker?: SwitchMaker }, words: string): void => {
    host.run([{ type: "setClosetSetting", closetKey: key, ...patch }], "Closet setting", words);
    redraw();
  };
  const bind = (): void => {
    card.querySelector<HTMLSelectElement>("[data-closet-wall]")?.addEventListener("change", (event) => {
      const value = (event.target as HTMLSelectElement).value === "existing" ? "existing" : "new";
      send({ wall: value }, value === "existing" ? "The wall prints as existing conditions" : "Plot lays out the wall");
    });
    card.querySelector<HTMLSelectElement>("[data-closet-rack]")?.addEventListener("change", (event) => {
      const value = (event.target as HTMLSelectElement).value as RackChoice;
      send({ rack: value }, value === "existing" ? "The rack is the existing one, by others" : value === "none" ? "No rack: the gear hangs on the wall" : value === "auto" ? "Plot sizes the rack" : value === "25" || value === "42" ? `The rack is a ${value}U floor cabinet` : value === "18f" ? "The rack is an 18U floor rack on wheels" : `The rack is ${value === "6" ? "8" : value === "6e" ? "6" : value}U`);
    });
    card.querySelector<HTMLSelectElement>("[data-closet-switches]")?.addEventListener("change", (event) => {
      const picked = (event.target as HTMLSelectElement).value;
      const value = picked === "meraki" || picked === "eagleeye" ? picked : "aruba";
      send({ switchMaker: value }, value === "meraki" ? "The switches are Cisco Meraki" : value === "eagleeye" ? "The switches are Eagle Eye Networks" : "The switches are HPE Aruba");
    });
    card.querySelector<HTMLSelectElement>("[data-closet-network]")?.addEventListener("change", (event) => {
      const value = (event.target as HTMLSelectElement).value === "others" ? "others" : "edc";
      send({ network: value }, value === "others" ? "Others furnish the network gear" : "You furnish the network gear");
    });
    card.querySelectorAll<HTMLButtonElement>("[data-closet-plot]").forEach((button) => button.addEventListener("click", () => {
      const doc = sheetHost.peek()?.document();
      const prop = button.dataset.closetPlot as ChoiceProp;
      if (!doc) return;
      const actions = choiceResetActions(doc, key, prop) as PlotAction[];
      if (actions.length === 0) return;
      host.run(actions, "Use Plot's choice", `${CHOICE_WORDS[prop].name}: Plot's choice is back`);
      redraw();
    }));
    card.querySelector<HTMLInputElement>("[data-closet-photo-file]")?.addEventListener("change", (event) => {
      const field = event.target as HTMLInputElement;
      const file = field.files?.[0];
      if (!file) return;
      void coverPictureFromFile(file, { maxSidePx: WALL_PHOTO_MAX_PX, keepBytes: WALL_PHOTO_KEEP_BYTES }).then((picture) => {
        if (typeof picture === "string") {
          const say = card.querySelector<HTMLElement>("[data-ce-say]");
          if (say) say.textContent = picture.replace("picture", "photo");
          return;
        }
        const doc = sheetHost.peek()?.document();
        if (!doc) return;
        // A new photo starts clean: the old scale and boxes were in the old picture's pixels.
        const photo = wallPhotoFrom({ closetKey: key, image: picture, boxes: [] });
        if (!photo) return;
        close();
        openWallPhotoTrace(doc, key, (actions, label, words) => host.run(actions, label, words), photo);
      });
    });
    card.querySelector("[data-closet-photo-trace]")?.addEventListener("click", () => {
      const doc = sheetHost.peek()?.document();
      if (!doc) return;
      close();
      openWallPhotoTrace(doc, key, (actions, label, words) => host.run(actions, label, words));
    });
    card.querySelector("[data-closet-photo-drop]")?.addEventListener("click", () => {
      host.run([wallPhotoAction(key, null)], "Remove wall photo", "The wall photo is off. The wall prints as a list again");
      redraw();
      card.querySelector<HTMLElement>("[data-closet-photo-file]")?.focus({ preventScroll: true });
    });
    card.querySelector("[data-closet-done]")?.addEventListener("click", close);
    bindEquipment(card, () => sheetHost.peek()?.document() ?? null, () => {
      const doc = sheetHost.peek()?.document();
      if (!doc) return null;
      const closets = closetsOf(doc);
      const closet = closets.find((c) => c.key === key);
      return closet ? closetGear(doc, closet, closets.length, closets) : null;
    }, (actions, label, words) => {
      host.run(actions, label, words);
      redraw();
    }, (words) => {
      const say = card.querySelector<HTMLElement>("[data-ce-say]");
      if (say) say.textContent = words;
    });
  };
  const redraw = (): void => {
    const scroll = card.querySelector<HTMLElement>(".ce-wrap")?.scrollTop ?? 0;
    const cardScroll = card.scrollTop;
    // The field he just changed is drawn again: keep the keyboard on it, as it was before the change.
    const active = document.activeElement instanceof HTMLElement && card.contains(document.activeElement) ? document.activeElement : null;
    const mark = active?.getAttributeNames().find((name) => name.startsWith("data-"));
    const markValue = mark ? active!.getAttribute(mark) ?? "" : "";
    const next = cardHtml(key);
    if (next) card.innerHTML = next;
    const wrap = card.querySelector<HTMLElement>(".ce-wrap");
    if (wrap) wrap.scrollTop = scroll;
    card.scrollTop = cardScroll;
    bind();
    if (!mark) return;
    // A "Use Plot's" button goes once Plot's choice is back: the keyboard lands on the field it reset, not the page.
    const same = card.querySelector<HTMLElement>(`[${mark}="${CSS.escape(markValue)}"]`);
    const reset = mark === "data-closet-plot" ? card.querySelector<HTMLElement>(`#cc-${CSS.escape(markValue)}`)
      : mark === "data-ce-reset" ? card.querySelector<HTMLElement>(`[data-ce-model="${CSS.escape(markValue)}"], [data-ce-row="${CSS.escape(markValue)}"] input`)
      : mark === "data-ce-reset-all" ? card.querySelector<HTMLElement>("[data-closet-head]") : null;
    (same ?? reset)?.focus({ preventScroll: true });
    // "Remove" takes its own row away: the keyboard lands on "Add a box", its opposite, never on nothing.
    if (!card.contains(document.activeElement)) card.querySelector<HTMLElement>("[data-ce-add-go]")?.focus({ preventScroll: true });
  };
  const away = (event: Event): void => {
    if (event.target instanceof Node && card.contains(event.target)) return;
    close();
  };
  const close = (): void => {
    // The keyboard goes back to the Sheet it came from, not to the page.
    const had = card.contains(document.activeElement);
    holder.remove();
    if (had) focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]"));
    closeOpen = null;
    window.removeEventListener("pointerdown", away, true);
    window.removeEventListener("keydown", escAway, true);
    window.removeEventListener("plot:stepped", stepped);
  };
  // Undo or Redo with the card open: it showed the choice the step took back (round four, fault 74).
  // It draws the job as it now stands, or shuts when the closet is gone.
  const stepped = (): void => {
    if (cardHtml(key)) redraw();
    else close();
  };
  // Esc with the keys outside the card (Tab walked out of it): the card shuts first. Esc left the
  // Viewport behind it and the card stayed up, with no key left that could shut it (fault 48).
  const escAway = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || (event.target instanceof Node && card.contains(event.target))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    close();
  };
  closeOpen = close;
  window.addEventListener("pointerdown", away, true);
  window.addEventListener("keydown", escAway, true);
  window.addEventListener("plot:stepped", stepped);
  card.addEventListener("submit", (event) => { event.preventDefault(); close(); });
  card.addEventListener("keydown", (event) => {
    event.stopPropagation();
    // Undo and Redo walk the job with the card open, as in the Abbreviations window, and the card redraws (fault 76).
    // A field with words he has changed keeps the browser's own text undo first.
    if (isUndoKeyEvent(event) || isRedoKeyEvent(event)) {
      const field = event.target instanceof HTMLInputElement && !["checkbox", "radio"].includes(event.target.type) ? event.target : null;
      if (field && field.value !== field.defaultValue) return;
      event.preventDefault();
      historyStep.peek()?.(isUndoKeyEvent(event) ? "undo" : "redo");
      return;
    }
    if (event.key === "Escape") { event.preventDefault(); close(); }
  });
  bind();
  const row = boxKey ? card.querySelector<HTMLElement>(`[data-ce-row="${CSS.escape(boxKey)}"]`) : null;
  if (row) {
    row.classList.add("is-asked");
    row.scrollIntoView({ block: "nearest" });
    row.querySelector<HTMLElement>("select:not(:disabled), input:not(:disabled), button:not(:disabled)")?.focus({ preventScroll: true });
    return;
  }
  // The keyboard lands on the card, not in its first box: a ring on Wall read as a change he had not made.
  card.querySelector<HTMLElement>("[data-closet-head]")?.focus({ preventScroll: true });
}
