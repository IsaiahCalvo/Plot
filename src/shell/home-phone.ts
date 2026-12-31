/**
 * Plot Home on a phone (KAL-907 round 5, decision 13): Survey's phone pieces
 * that have no desktop twin.
 *
 * - The Show / Sort menu (DocumentsLedger.jsx mobileSortControl): Show (All
 *   files, Shared by me, Shared with me with their counts, then the labels),
 *   Project (tick any; stays open), Edited (one pick), Sort, the list sizes
 *   and Export list (CSV). Its button names the filter that is on, else the
 *   sort.
 * - The Details bottom sheet (documents-mobile-detail-*).
 * - Swipe on a row (SwipeActionsRow + utils/swipeActions.js): one action a
 *   side, Share (or the first of Duplicate, Move, Copy) slid in from the
 *   left, Delete from the right; 76px blocks, past 56% of the row it runs.
 * - The back layer (AppShell.jsx): the phone's Back closes the top layer (a
 *   menu, a sheet, Select mode, a drilled-in project) before it leaves Home.
 */
import { icon, type IconName } from "./icons.ts";

const esc = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Survey's phone query: the device's short side is under 600px (not the window's width) and a finger is its main pointer. A laptop at 200% is not a phone (KAL-1056). */
export const PHONE_QUERY = "(max-device-width: 599px) and (pointer: coarse), (max-device-height: 599px) and (pointer: coarse)";

export function isPhone(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.(PHONE_QUERY).matches);
}

/* ------------------------------------------------------------------ */
/* Show / Sort                                                         */
/* ------------------------------------------------------------------ */

export type ShowMenuInput = {
  readonly view: string;
  readonly views: readonly (readonly [string, string])[];
  readonly viewCounts: Readonly<Record<string, number | null>>;
  readonly labels: readonly { readonly label: string; readonly count: number }[];
  readonly pickedLabel: string | null;
  readonly projects: readonly { readonly key: string; readonly name: string }[];
  readonly pickedProjects: readonly string[];
  readonly edited: string;
  readonly editedChoices: readonly (readonly [string, string])[];
  readonly sorts: readonly (readonly [string, string])[];
  readonly sort: string;
  readonly dir: "asc" | "desc";
  readonly densities: readonly (readonly [string, string])[];
  readonly density: string;
  readonly canExport: boolean;
  readonly hasDocs: boolean;
};

/** The words on the Show / Sort button: the label, view, project(s) or Edited range that is on, else the sort. */
export function phoneShowLabel(input: Pick<ShowMenuInput, "view" | "views" | "pickedLabel" | "projects" | "pickedProjects" | "edited" | "editedChoices" | "sorts" | "sort">): { text: string; filtered: boolean } {
  const view = input.view !== "all" ? input.views.find(([key]) => key === input.view)?.[1] ?? null : null;
  const project = input.pickedProjects.length === 1
    ? input.projects.find((each) => each.key === input.pickedProjects[0])?.name ?? null
    : input.pickedProjects.length > 1 ? `${input.pickedProjects.length} projects` : null;
  const edited = input.edited !== "any" ? input.editedChoices.find(([key]) => key === input.edited)?.[1] ?? null : null;
  const on = input.pickedLabel || view || project || edited;
  return { text: on || (input.sorts.find(([key]) => key === input.sort)?.[1] ?? "Sort"), filtered: Boolean(on) };
}

/** The Show / Sort button in the phone head's second row: a 28px outlined box in a 44px slot. */
export function showButtonHtml(label: { text: string; filtered: boolean }, disabled = false): string {
  return `<span class="home-show-control"><button type="button" class="home-show-btn${label.filtered ? " is-filtered" : ""}" data-home-show-button aria-haspopup="menu" aria-expanded="false"${disabled ? " disabled" : ""}><span class="home-show-visual">${icon("sFilter", 12)}<span>${esc(label.text)}</span></span></button></span>`;
}

export function showMenuHtml(input: ShowMenuInput): string {
  const mark = (on: boolean) => `<span class="home-show-mark">${on ? "✓" : ""}</span>`;
  const heading = (text: string, attr = "") => `<div class="home-show-heading" role="presentation"${attr}>${text}</div>`;
  const sep = '<div class="home-show-sep" role="separator"></div>';
  const parts: string[] = [];
  const showOn = input.hasDocs;
  if (showOn) {
    parts.push(heading("Show"));
    for (const [key, label] of input.views) {
      const on = input.view === key && !input.pickedLabel;
      const count = input.viewCounts[key];
      parts.push(`<button type="button" role="menuitemradio" aria-checked="${on}" class="home-show-item${on ? " is-active" : ""}" data-home-show-view="${esc(key)}"><span class="home-show-label">${esc(label)}<span class="home-show-count num">${count === null || count === undefined ? "" : count}</span></span>${mark(on)}</button>`);
    }
    for (const row of input.labels) {
      const on = Boolean(input.pickedLabel && input.pickedLabel.toLowerCase() === row.label.toLowerCase());
      parts.push(`<button type="button" role="menuitemradio" aria-checked="${on}" class="home-show-item${on ? " is-active" : ""}" data-home-show-tag="${esc(row.label)}"><span class="home-show-label is-tag">${icon("sTag", 11)}<span>${esc(row.label)}</span><span class="home-show-count num">${row.count}</span></span>${mark(on)}</button>`);
    }
    parts.push(sep);
  }
  if (input.hasDocs && input.projects.length) {
    parts.push(heading("Project", ' data-home-phone-filter="project"'));
    for (const project of input.projects) {
      const on = input.pickedProjects.includes(project.key);
      parts.push(`<button type="button" role="menuitemcheckbox" aria-checked="${on}" class="home-show-item${on ? " is-active" : ""}" data-home-show-project="${esc(project.key)}"><span class="home-show-label is-tag"><span>${esc(project.name)}</span></span>${mark(on)}</button>`);
    }
    parts.push(sep);
  }
  if (input.hasDocs) {
    parts.push(heading("Edited", ' data-home-phone-filter="edited"'));
    for (const [key, label] of input.editedChoices) {
      const on = input.edited === key;
      parts.push(`<button type="button" role="menuitemradio" aria-checked="${on}" class="home-show-item${on ? " is-active" : ""}" data-home-show-edited="${esc(key)}"><span>${esc(label)}</span>${mark(on)}</button>`);
    }
    parts.push(sep);
    parts.push(heading("Sort"));
  }
  for (const [key, label] of input.sorts) {
    const on = input.sort === key;
    parts.push(`<button type="button" role="menuitemradio" aria-checked="${on}" class="home-show-item${on ? " is-active" : ""}" data-home-show-sort="${esc(key)}"><span>${esc(label)}</span><span class="home-show-mark">${on ? (input.dir === "asc" ? "↑" : "↓") : ""}</span></button>`);
  }
  parts.push(sep);
  for (const [key, label] of input.densities) {
    const on = input.density === key;
    parts.push(`<button type="button" role="menuitemradio" aria-checked="${on}" class="home-show-item${on ? " is-active" : ""}" data-home-show-density="${esc(key)}"><span>${esc(label)}</span>${mark(on)}</button>`);
  }
  parts.push(sep);
  parts.push(`<button type="button" role="menuitem" class="home-show-item" data-home-show-export${input.canExport ? "" : " disabled"}><span>Export list (CSV)</span><span></span></button>`);
  return `<div class="home-show-menu" role="menu" aria-label="Show and sort" data-home-show-menu>${parts.join("")}</div>`;
}

/* ------------------------------------------------------------------ */
/* Details sheet                                                       */
/* ------------------------------------------------------------------ */

export type DetailsInput = {
  readonly name: string;
  readonly meta: string;
  readonly pageHtml: string;
  readonly facts: readonly (readonly [string, string])[];
  readonly team?: readonly { readonly name: string; readonly initials: string; readonly fill: string; readonly you: boolean }[];
  readonly labelsHtml?: string;
  readonly canShare: boolean;
};

export function detailsSheetHtml(input: DetailsInput): string {
  const team = input.team?.length
    ? `<div><span>Team</span><div class="home-details-team">${input.team.map((person) => `<div class="home-details-owner"><span class="home-avatar is-small" style="background-color:${esc(person.fill)}" aria-hidden="true">${esc(person.initials)}</span><strong>${esc(person.you ? `${person.name} (you)` : person.name)}</strong></div>`).join("")}</div></div>`
    : "";
  const facts = input.facts.map(([label, value]) => `<div><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join("");
  const labels = input.labelsHtml ? `<div><span>Labels</span>${input.labelsHtml}</div>` : "";
  return `<div class="home-details-scrim" data-home-details-scrim>
    <section class="home-details-sheet" role="dialog" aria-modal="true" aria-label="${esc(input.name)} details" tabindex="-1" data-home-details-sheet>
      <div class="home-details-head"><div><span>Document details</span><strong>${esc(input.name)}</strong></div><button type="button" class="home-dialog-x" data-home-details-close aria-label="Close details" data-tip="Close details">${icon("sClose", 13)}</button></div>
      <div class="home-details-meta">${esc(input.meta)}</div>
      <div class="home-details-page">${input.pageHtml}</div>
      <div class="home-details-facts">${team}${facts}${labels}</div>
      <div class="home-details-actions">
        <button type="button" class="p-btn is-primary" data-home-details-open>Open file</button>
        <button type="button" class="p-btn home-details-icon" data-home-details-share aria-label="Invite people or copy link" data-tip="${input.canShare ? "Invite people or copy link" : "Sign in to share"}"${input.canShare ? "" : ' aria-disabled="true"'}>${icon("sShare", 18)}</button>
        <button type="button" class="p-btn home-details-icon" data-home-details-download aria-label="Export PDF" data-tip="Export PDF">${icon("sDownload", 18)}</button>
      </div>
    </section>
  </div>`;
}

/**
 * Show the Details sheet over the page: the scrim of every dialog,
 * the card rising from the foot, Esc, the scrim and the × close it, focus
 * goes in and comes back. Resolves to what was pressed.
 */
export function openDetailsSheet(input: DetailsInput): Promise<"open" | "share" | "download" | null> {
  const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const layer = document.createElement("div");
  layer.className = "home-details-layer";
  layer.innerHTML = detailsSheetHtml(input);
  document.body.append(layer);
  const sheet = layer.querySelector<HTMLElement>("[data-home-details-sheet]")!;
  sheet.focus({ preventScroll: true });
  const unback = pushBackLayer(() => finish(null));
  let done = false;
  let resolve!: (value: "open" | "share" | "download" | null) => void;
  const result = new Promise<"open" | "share" | "download" | null>((ok) => { resolve = ok; });
  function finish(value: "open" | "share" | "download" | null): void {
    if (done) return;
    done = true;
    unback();
    document.removeEventListener("keydown", onKey, true);
    const scrim = layer.firstElementChild as HTMLElement | null;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (scrim && !reduce) {
      scrim.classList.add("is-leaving");
      window.setTimeout(() => layer.remove(), 130);
    } else {
      layer.remove();
    }
    if (back?.isConnected) back.focus({ preventScroll: true });
    resolve(value);
  }
  function onKey(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      finish(null);
    } else if (event.key === "Tab") {
      const items = [...sheet.querySelectorAll<HTMLElement>("button:not([disabled])")];
      if (!items.length) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }
  document.addEventListener("keydown", onKey, true);
  layer.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest("[data-home-details-close]")) finish(null);
    else if (target.closest("[data-home-details-open]")) finish("open");
    else if (target.closest('[data-home-details-share]:not([aria-disabled="true"])')) finish("share");
    else if (target.closest("[data-home-details-download]")) finish("download");
    else if (!target.closest("[data-home-details-sheet]")) finish(null);
  });
  return result;
}

/* ------------------------------------------------------------------ */
/* Back layer                                                          */
/* ------------------------------------------------------------------ */

type BackEntry = { readonly id: number; readonly close: () => void };
const backStack: BackEntry[] = [];
let backSeq = 0;
let backWatch = false;
// Our own steps back: each keeps the address the page had moved on to meanwhile.
const ownPops: string[] = [];

/**
 * Put a layer on the phone's Back (Survey's AppShell back layer): one history
 * entry while it is open, so Back closes it and stays on Home. The returned
 * function takes it off again when it closes some other way.
 */
export function pushBackLayer(close: () => void): () => void {
  if (typeof window === "undefined" || !isPhone()) return () => undefined;
  if (!backWatch) {
    backWatch = true;
    window.addEventListener("popstate", () => {
      const keep = ownPops.shift();
      if (keep !== undefined) {
        if (keep !== window.location.href) window.history.replaceState(window.history.state, "", keep);
        return;
      }
      const top = backStack.pop();
      top?.close();
    });
  }
  const id = ++backSeq;
  backStack.push({ id, close });
  window.history.pushState({ plotHomeLayer: id }, "");
  return () => {
    const at = backStack.findIndex((entry) => entry.id === id);
    if (at < 0) return;
    const top = at === backStack.length - 1;
    backStack.splice(at, 1);
    // Ours is the page's current history entry while it is the last one pushed
    // (Home only ever replaces the address, never pushes it), so step back off it.
    if (top) {
      ownPops.push(window.location.href);
      window.history.back();
    }
  };
}

/* ------------------------------------------------------------------ */
/* Swipe                                                               */
/* ------------------------------------------------------------------ */

export const SWIPE_ACTION_WIDTH = 76;
const SWIPE_INTENT_SLOP = 8;
const SWIPE_FLING_VELOCITY = 900;
const SWIPE_PROJECTION_S = 0.1;
const SWIPE_FULL_EXTRA = 48;
const SWIPE_FULL_ROW_SHARE = 0.56;
const SWIPE_FULL_HYSTERESIS = 20;
export const SWIPE_SPRING = { snappy: 0.26, smooth: 0.4 } as const;
const EDGE_BACK_PX = 24;

export type SwipeAction = { readonly key: string; readonly label: string; readonly glyph: IconName; readonly danger?: boolean; readonly run: () => void };

const rubberBand = (overshoot: number, dimension: number) => (1 - 1 / ((overshoot * 0.55) / dimension + 1)) * dimension;
export const fullSwipeThreshold = (rowWidth: number) => Math.max(SWIPE_ACTION_WIDTH + SWIPE_FULL_EXTRA, rowWidth * SWIPE_FULL_ROW_SHARE);

/** Where the row sits for a raw drag `x`: 1:1 up to the row's width, then a rubber band; a side with no action stays put. */
export function swipeOffset(x: number, sides: { leading: boolean; trailing: boolean }, rowWidth: number): number {
  if (!x || (x > 0 && !sides.leading) || (x < 0 && !sides.trailing)) return 0;
  const travel = Math.abs(x);
  return Math.sign(x) * (travel <= rowWidth ? travel : rowWidth + rubberBand(travel - rowWidth, rowWidth));
}

/** What a let-go does: run the side's action, sit open, or shut (Survey's settleSwipe). */
export function settleSwipe(input: { offset: number; velocity: number; rowWidth: number; armed: boolean }): "full" | "open" | "close" {
  const dir = Math.sign(input.offset) || 1;
  const travel = Math.abs(input.offset);
  const push = input.velocity * dir;
  const projected = travel + push * SWIPE_PROJECTION_S;
  if (input.armed && push > -SWIPE_FLING_VELOCITY) return "full";
  if (travel > SWIPE_ACTION_WIDTH && push > SWIPE_FLING_VELOCITY && projected > fullSwipeThreshold(input.rowWidth)) return "full";
  return projected > SWIPE_ACTION_WIDTH / 2 ? "open" : "close";
}

/** A no-bounce spring (critically damped), Survey's springAt. */
export function springAt(input: { from: number; to: number; velocity?: number; duration: number; t: number }): { value: number; velocity: number } {
  const omega = (2 * Math.PI) / (input.duration * 1.2);
  const a = input.from - input.to;
  const b = (input.velocity ?? 0) + omega * a;
  const e = Math.exp(-omega * input.t);
  return { value: input.to + (a + b * input.t) * e, velocity: (b - omega * (a + b * input.t)) * e };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

let openRow: { close: () => void; row: HTMLElement } | null = null;
let shutWatch = false;

/** Shut the row that sits open, if any. */
export function shutSwipe(): void {
  openRow?.close();
}

/**
 * Make a list's rows slide (finger, pen and mouse). `actionsFor` names the
 * row's one action a side; nothing is bound while `enabled` says no (Select
 * mode). Bound once per list element.
 */
export function bindSwipeRows(list: HTMLElement, options: { rowSelector: string; actionsFor: (row: HTMLElement) => { leading?: SwipeAction; trailing?: SwipeAction }; enabled: () => boolean }): void {
  if (list.dataset.swipeBound) return;
  list.dataset.swipeBound = "1";
  if (!shutWatch) {
    shutWatch = true;
    // A press anywhere but the open row, or Escape, shuts it (Survey's).
    document.addEventListener("pointerdown", (event) => {
      if (openRow && !(event.target instanceof Node && openRow.row.contains(event.target))) openRow.close();
    }, true);
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") openRow?.close(); });
  }
  const reduce = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  list.addEventListener("pointerdown", (start) => {
    if (!options.enabled() || start.button !== 0) return;
    const target = start.target instanceof Element ? start.target : null;
    const row = target?.closest<HTMLElement>(options.rowSelector);
    if (!row || !list.contains(row) || target?.closest(".home-menu, input, textarea")) return;
    if (start.pointerType !== "mouse" && start.clientX < EDGE_BACK_PX) return;
    if (openRow && openRow.row !== row) openRow.close();
    const actions = options.actionsFor(row);
    const sides = { leading: Boolean(actions.leading), trailing: Boolean(actions.trailing) };
    if (!sides.leading && !sides.trailing) return;
    const width = row.getBoundingClientRect().width || 320;
    const base = Number(row.dataset.swipeX ?? 0);
    let taking = false;
    let gave = false;
    let armed = false;
    let x = base;
    const samples: [number, number][] = [];
    const layers: Partial<Record<"leading" | "trailing", HTMLButtonElement>> = {};
    const ensureLayers = () => {
      for (const side of ["leading", "trailing"] as const) {
        const action = actions[side];
        if (!action || row.querySelector(`.home-swipe-layer[data-side="${side}"]`)) continue;
        const layer = document.createElement("button");
        layer.type = "button";
        layer.className = `home-swipe-layer${action.danger ? " is-danger" : ""}`;
        layer.dataset.side = side;
        layer.setAttribute("aria-label", action.label);
        layer.innerHTML = `<span class="home-swipe-anchor"><span class="home-swipe-glyph"><span class="home-swipe-icon">${icon(action.glyph, 18)}</span><span class="home-swipe-label">${esc(action.label)}</span></span></span>`;
        layer.addEventListener("click", (event) => {
          event.stopPropagation();
          run(side);
        });
        row.append(layer);
        layers[side] = layer;
      }
      for (const side of ["leading", "trailing"] as const) {
        layers[side] = row.querySelector<HTMLButtonElement>(`.home-swipe-layer[data-side="${side}"]`) ?? undefined;
      }
    };
    const paint = (offset: number, cover = 0) => {
      row.dataset.swipeX = String(offset);
      row.style.setProperty("--swipe-x", `${offset}px`);
      if (offset !== 0) row.setAttribute("data-swipe-revealed", "");
      else row.removeAttribute("data-swipe-revealed");
      for (const side of ["leading", "trailing"] as const) {
        const layer = layers[side];
        if (!layer) continue;
        const dir = side === "leading" ? 1 : -1;
        const travel = Math.max(0, offset * dir);
        const icon01 = Math.max(clamp01((travel - SWIPE_ACTION_WIDTH * 0.25) / (SWIPE_ACTION_WIDTH * 0.55)), cover);
        const label01 = Math.max(clamp01((travel - SWIPE_ACTION_WIDTH * 0.72) / (SWIPE_ACTION_WIDTH * 0.24)), cover);
        const anchor = -dir * (travel / 2 + cover * (SWIPE_ACTION_WIDTH / 2 - travel / 2));
        layer.style.transform = `translate3d(${dir * travel}px, 0, 0)`;
        layer.style.setProperty("--swipe-anchor-x", `${anchor}px`);
        layer.style.setProperty("--swipe-icon", String(icon01));
        layer.style.setProperty("--swipe-icon-scale", String(0.6 + 0.4 * icon01));
        layer.style.setProperty("--swipe-label", String(label01));
      }
    };
    const animate = (to: number, duration: number, velocity = 0, then?: () => void) => {
      const from = Number(row.dataset.swipeX ?? 0);
      if (reduce()) { paint(to); then?.(); return; }
      const t0 = performance.now();
      const step = (now: number) => {
        const t = (now - t0) / 1000;
        const at = springAt({ from, to, velocity, duration, t });
        const near = Math.abs(at.value - to) < 0.5 && Math.abs(at.velocity) < 20;
        paint(near ? to : at.value);
        if (near) { then?.(); return; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const close = () => {
      if (openRow?.row === row) openRow = null;
      animate(0, SWIPE_SPRING.snappy, 0, () => {
        row.querySelectorAll(".home-swipe-layer").forEach((layer) => layer.remove());
        row.style.removeProperty("--swipe-x");
      });
    };
    const run = (side: "leading" | "trailing") => {
      const action = actions[side];
      if (!action) return;
      if (openRow?.row === row) openRow = null;
      if (action.danger) {
        // Delete slides the row out, folds it shut, then runs the list's own delete.
        animate(side === "leading" ? width : -width, SWIPE_SPRING.smooth, 0, () => {
          const height = row.getBoundingClientRect().height;
          row.style.height = `${height}px`;
          row.classList.add("is-folding");
          requestAnimationFrame(() => { row.style.height = "0px"; });
          window.setTimeout(() => action.run(), reduce() ? 0 : 400);
        });
        return;
      }
      animate(0, SWIPE_SPRING.snappy, 0, () => {
        row.querySelectorAll(".home-swipe-layer").forEach((layer) => layer.remove());
        row.style.removeProperty("--swipe-x");
      });
      action.run();
    };
    const move = (event: PointerEvent) => {
      const dx = event.clientX - start.clientX;
      const dy = event.clientY - start.clientY;
      if (!taking) {
        if (Math.abs(dx) < SWIPE_INTENT_SLOP || Math.abs(dx) <= Math.abs(dy)) {
          if (Math.abs(dy) > SWIPE_INTENT_SLOP) finish();
          return;
        }
        taking = true;
        row.setAttribute("data-swipe-dragging", "");
        try { row.setPointerCapture(start.pointerId); } catch { /* the row may be gone */ }
        ensureLayers();
      }
      event.preventDefault();
      x = swipeOffset(base + dx, sides, width);
      samples.push([event.timeStamp, x]);
      if (samples.length > 12) samples.shift();
      const threshold = fullSwipeThreshold(width);
      const was = armed;
      armed = Math.abs(x) >= threshold || (armed && Math.abs(x) > threshold - SWIPE_FULL_HYSTERESIS);
      if (armed && !was) navigator.vibrate?.(8);
      paint(x, armed ? 1 : 0);
    };
    const up = (event: PointerEvent) => {
      finish();
      if (!taking) {
        // A tap on an open row only shuts it.
        if (base !== 0) { event.preventDefault(); close(); }
        return;
      }
      gave = true;
      const last = samples[samples.length - 1];
      const first = samples.find((s) => last && last[0] - s[0] <= 80) ?? last;
      const dt = last && first ? (last[0] - first[0]) / 1000 : 0;
      const velocity = dt > 0 && last && first ? (last[1] - first[1]) / dt : 0;
      const side = x > 0 ? "leading" : "trailing";
      const how = settleSwipe({ offset: x, velocity, rowWidth: width, armed });
      if (how === "full") run(side);
      else if (how === "open") {
        animate(Math.sign(x) * SWIPE_ACTION_WIDTH, SWIPE_SPRING.snappy, velocity);
        openRow = { row, close };
      } else close();
    };
    const finish = () => {
      row.removeAttribute("data-swipe-dragging");
      list.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
    const cancel = () => {
      finish();
      if (taking) close();
    };
    list.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    // A swipe that took the gesture is not also a click on the row.
    const block = (event: Event) => {
      if (gave || taking) { event.preventDefault(); event.stopPropagation(); }
    };
    row.addEventListener("click", block, { capture: true });
    window.addEventListener("pointerup", () => window.setTimeout(() => row.removeEventListener("click", block, { capture: true }), 350), { once: true });
  });
  list.addEventListener("scroll", () => openRow?.close(), { passive: true });
}
