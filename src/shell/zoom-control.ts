import { isTitleBlockExpanded } from "../sheet/title-block-expand.ts";
import { snapGlyphSvg } from "../sheet/canvas-feedback.ts";
import { isPolarLock } from "../sheet/draw-ui.ts";
import { viewLockNow } from "../sheet/edit-mode.ts";
import { slot } from "./paint-slots.ts";
import { PLAN_SNAP_KIND, type SnapKind } from "../document/snap.ts";
import { isSnapKindOn } from "../document/snap-curves.ts";
import { camera, cameraApi, historyFacts, statusFacts, ZOOM_CHOICES, type ZoomChoice } from "./contracts.ts";
import { chromeState } from "./chrome-state.ts";
import { icon } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";
import { TOOL_FACTS, ZOOM_EXTENTS_ALIAS, ZOOM_PREVIOUS_ALIAS } from "./tool-labels.ts";

const ZOOM_WINDOW_ALIAS = TOOL_FACTS.zoomwindow.alias;
import { minimapOn } from "../sheet/minimap.ts";
import { keyText } from "./keymap.ts";
import { cameraZoomFor, realZoom } from "./real-size.ts";
import { trackingState } from "../sheet/tracking-ui.ts";
import { POLAR_SNAP_LABELS, POLAR_STEPS } from "../document/tool-settings.ts";

/**
 * Rayon's bottom-right strip, measured: a 28px snap toggle (blue tint when on)
 * with a 20px caret, and a scale button with its own menu. Plot adds Undo and
 * Redo at the left of the strip, since the dock no longer carries them. Both
 * menus open above and fade in with the 3px slide.
 */

const CHOICE_LABEL: Readonly<Record<string, string>> = {
  "fit-sheet": "Fit page",
  "fit-width": "Fit width",
  "fit-height": "Fit height",
  actual: "100%",
};

const CHOICE_KEY: Readonly<Record<string, string>> = {
  get "fit-sheet"() { return keyText("fit-sheet"); },
  get "fit-width"() { return keyText("fit-width"); },
  get "fit-height"() { return keyText("fit-height"); },
};

export function choiceLabel(choice: ZoomChoice): string {
  return typeof choice === "number" ? `${Math.round(choice * 100)}%` : CHOICE_LABEL[choice] ?? String(choice);
}

/** The truth about zoom is W2's; until it is published, read what the desk painted. */
export function currentZoom(): number {
  const reading = camera.get();
  // Inside a Viewport 1 is the view as it prints, whatever the page's own zoom is.
  if (reading.fitted || reading.zoom !== 1 || inViewport()) {
    return reading.zoom;
  }
  if (typeof document === "undefined") {
    return reading.zoom;
  }
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const painted = desk ? Number.parseFloat(desk.style.getPropertyValue("--desk-zoom")) : Number.NaN;
  return Number.isFinite(painted) && painted > 0 ? painted : reading.zoom;
}

/** A Viewport and the big title block count from their own fit, not from the printed page. */
function countsFromItsFit(): boolean {
  return inViewport() || isTitleBlockExpanded();
}

/** Inside a Viewport the percent is the view's own; on the Page it is the printed page's real size (real-size.ts). */
export function zoomPercent(): string {
  const zoom = currentZoom();
  return `${Math.round((countsFromItsFit() ? zoom : realZoom(zoom)) * 100)}%`;
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The Undo and Redo buttons, as the `history` slot paints them (main.ts repaints the slot alone when a typed step opens). */
export function historyHtml(): string {
  const facts = historyFacts.peek();
  const canUndo = facts?.canUndo() ?? false;
  const canRedo = facts?.canRedo() ?? false;
  const undoWhy = canUndo ? `Undo ${facts?.undoLabel() ?? ""}`.trim() : "Nothing to undo yet";
  const redoWhy = canRedo ? `Redo ${facts?.redoLabel() ?? ""}`.trim() : "Nothing to redo";
  return `
    <button type="button" class="strip-btn" data-history="undo" ${canUndo ? "" : "disabled"} ${tipAttrs(undoWhy, keyText("undo"))}>${icon("undo", 14)}</button>
    <button type="button" class="strip-btn" data-history="redo" ${canRedo ? "" : "disabled"} ${tipAttrs(redoWhy, keyText("redo"))}>${icon("redo", 14)}</button>`;
}

/** The canvas's own snap glyphs, drawn at 16 px, so the menu explains them. */
const SNAP_LEGEND: readonly (readonly [SnapKind, string])[] = [
  ["endpoint", "Endpoint"],
  ["midpoint", "Midpoint"],
  ["center", "Center"],
  ["gcenter", "Geometric center"],
  ["intersection", "Intersection"],
  ["apparent", "Apparent intersection"],
  ["quadrant", "Quadrant"],
  ["perpendicular", "Perpendicular"],
  ["tangent", "Tangent"],
  ["nearest", "Nearest"],
  ["extension", "Extension"],
  ["parallel", "Parallel"],
];

/**
 * How the marks that need a rest work, on their rows' tooltips. Three paragraphs of help at the foot of
 * the menu pushed it past a 1280 x 800 window, so the last ones sat under the bar (#719).
 */
const SNAP_HOW: Partial<Record<SnapKind, string>> = {
  extension: "Rest on a line's end.",
  parallel: "Rest on a line after the first point.",
};

function legendGlyph(kind: SnapKind): string {
  const hit = { kind, point: { xIn: 8 / 96, yIn: 8 / 96 }, distance: 0 };
  return `<svg class="snap-legend-glyph" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">${snapGlyphSvg(hit, 1)}</svg>`;
}

/**
 * The Snap menu's switches written on screen before the paint that follows a
 * change: the paint then finds only what is shown already and patches. F10,
 * F11 or a click on a row rebuilt the whole app (120 to 230 ms, the open menu
 * painted again).
 */
export function syncSnapMenu(root: ParentNode = document): void {
  const track = trackingState();
  const set = (selector: string, on: boolean): void => root.querySelectorAll(selector).forEach((node) => node.setAttribute("aria-checked", String(on)));
  set('[data-polar-toggle][role="menuitemcheckbox"]', isPolarLock());
  set('[data-object-track-toggle][role="menuitemcheckbox"]', track.objectTrack);
  set('[data-polar-track-toggle][role="menuitemcheckbox"]', track.polarTrack);
  set('[data-ortho-toggle][role="menuitemcheckbox"]', track.ortho);
  set('[data-polar-relative-toggle][role="menuitemcheckbox"]', track.polarRelative);
  set('[data-polar-snap-toggle][role="menuitemcheckbox"]', track.polarSnap);
  root.querySelectorAll<HTMLElement>("[data-polar-snap-step]").forEach((node) => node.setAttribute("aria-checked", String(track.polarSnap && track.polarSnapStep === Number(node.dataset.polarSnapStep))));
  root.querySelectorAll<HTMLElement>('[data-snap-kind][role="menuitemcheckbox"]').forEach((node) => node.setAttribute("aria-checked", String(isSnapKindOn((node.dataset.snapKind ?? "") as SnapKind))));
  root.querySelectorAll<HTMLElement>("[data-polar-step]").forEach((node) => node.setAttribute("aria-checked", String(track.polarTrack && track.polarDeg === Number(node.dataset.polarStep))));
}

/**
 * One magnet and its menu, as Rayon's strip has: snap tracking and polar
 * tracking are switches in the menu (F11, F10). Two more buttons in the 263 px
 * strip cut the Drawing Scale to "3/16…" and Undo to 21 px (UI audit 25).
 */
function snapHtml(pageScaled = false): string {
  const on = statusFacts.get().snapOn;
  const open = chromeState().flyout === "snap";
  const polar = isPolarLock();
  const track = trackingState();
  const steps = POLAR_STEPS.map((deg) => {
    const picked = track.polarTrack && track.polarDeg === deg;
    return `<button type="button" class="polar-step" role="menuitemradio" data-polar-step="${deg}" aria-checked="${picked}" aria-label="Every ${deg}°">${deg}°</button>`;
  }).join("");
  // The steps read in real feet on a Page with a Drawing Scale and in paper inches without one.
  const lengths = pageScaled ? POLAR_SNAP_LABELS.feet : POLAR_SNAP_LABELS.paper;
  const snapSteps = lengths.map((label, i) => {
    const picked = track.polarSnap && track.polarSnapStep === i;
    return `<button type="button" class="polar-step" role="menuitemradio" data-polar-snap-step="${i}" aria-checked="${picked}" aria-label="Step ${escapeHtml(label)}">${escapeHtml(label)}</button>`;
  }).join("");
  return `
    <span class="strip-anchor">
      <button type="button" class="strip-btn" data-snap-toggle aria-pressed="${on}" ${tipAttrs(on ? "Snap is on" : "Snap is off", keyText("snap"))}>${icon("magnet")}</button>
      <button type="button" class="strip-caret" data-flyout="snap" aria-expanded="${open}" aria-haspopup="menu" ${tipAttrs("Snap settings")}>${icon("caret", 12)}</button>
      <div class="popover flyout strip-menu snap-menu" role="menu" aria-label="Snap" ${open ? "" : "hidden"}>
        <p class="menu-group">Snap to</p>
        <button type="button" class="menu-item is-check" role="menuitemcheckbox" data-snap-toggle aria-checked="${on}">${icon("check", 14)}<span>Snapping</span><kbd>${keyText("snap")}</kbd></button>
        <button type="button" class="menu-item is-check" role="menuitemcheckbox" data-snap-kind="${PLAN_SNAP_KIND}" aria-checked="${isSnapKindOn(PLAN_SNAP_KIND)}" data-tip="Snap to the walls and doors a CAD-made PDF plan draws. A scanned plan has none." data-tip-side="left">${icon("check", 14)}<span>Floor plan lines</span></button>
        <button type="button" class="menu-item is-check" role="menuitemcheckbox" data-polar-toggle aria-checked="${polar}" data-tip="Pulls a line onto the diagonals as well as square." data-tip-side="left">${icon("check", 14)}<span>Lock to 45°</span></button>
        <button type="button" class="menu-item is-check" role="menuitemcheckbox" data-object-track-toggle aria-checked="${track.objectTrack}" data-tip="Rest on a snap point, or press Shift on it, to track from it. On a guide, type a length." data-tip-side="left">${icon("check", 14)}<span>Snap tracking</span><kbd>${keyText("object-track")}</kbd></button>
        <button type="button" class="menu-item is-check" role="menuitemcheckbox" data-polar-track-toggle aria-checked="${track.polarTrack}">${icon("check", 14)}<span>Polar tracking</span><kbd>${keyText("polar-track")}</kbd></button>
        <button type="button" class="menu-item is-check" role="menuitemcheckbox" data-ortho-toggle aria-checked="${track.ortho}" data-tip="Holds lines and moves square. Hold Shift to flip it." data-tip-side="left">${icon("check", 14)}<span>Ortho</span><kbd>${keyText("ortho")}</kbd></button>
        <p class="menu-group">Polar angle</p>
        <div class="polar-steps" role="group" aria-label="Polar angle">${steps}</div>
        <button type="button" class="menu-item is-check" role="menuitemcheckbox" data-polar-relative-toggle aria-checked="${track.polarRelative}" data-tip="Polar guides turn with the line you just drew, for runs along an angled wall." data-tip-side="left">${icon("check", 14)}<span>From the last line</span></button>
        <button type="button" class="menu-item is-check" role="menuitemcheckbox" data-polar-snap-toggle aria-checked="${track.polarSnap}" data-tip="On a guide, the point jumps by the step below." data-tip-side="left">${icon("check", 14)}<span>Step along guides</span></button>
        <div class="polar-steps" role="group" aria-label="Step along guides">${snapSteps}</div>
        <div class="menu-rule"></div>
        <p class="menu-group">Marks to snap to</p>
        <div class="snap-legends" role="group" aria-label="Marks to snap to">${SNAP_LEGEND.map(([kind, label]) => {
          // Each mark is its own switch, AutoCAD's object snap list (curve fillet slice).
          const kindOn = isSnapKindOn(kind);
          const how = SNAP_HOW[kind];
          return `<button type="button" class="menu-item is-check snap-legend" role="menuitemcheckbox" data-snap-kind="${kind}" aria-checked="${kindOn}"${how ? ` data-tip="${escapeHtml(how)}" data-tip-side="left"` : ""}>${icon("check", 14)}${legendGlyph(kind)}<span>${label}</span></button>`;
        }).join("")}</div>
      </div>
    </span>`;
}

/**
 * A plan Sheet with no floor plan (a lot with one pole on it) picks its Drawing Scale from the standard list,
 * as printed on 11x17 like every typed scale, instead of calibrating on a blank picture (Camden gap 12).
 */
const PLAIN_SCALES = [`1/16" = 1'-0"`, `1/8" = 1'-0"`, `1" = 10'-0"`, `1" = 20'-0"`, `1" = 30'-0"`, `1" = 40'-0"`, `1" = 50'-0"`, `1" = 100'-0"`];

function plainScaleHtml(current: string | null): string {
  // Two to a row, as the Snap menu's steps: one row each ran the menu past a 1280 x 800 window (#719).
  const rows = PLAIN_SCALES.map((label) => `<button type="button" class="polar-step plain-scale" role="menuitemradio" data-plain-scale="${escapeHtml(label)}" aria-checked="${current === label}">${escapeHtml(label)}</button>`).join("");
  const clear = current ? `<button type="button" class="menu-item" role="menuitem" data-plain-scale=""><span>No scale</span></button>` : "";
  return `<p class="menu-note">No floor plan: pick the scale it prints at.</p><div class="plain-scales" role="group" aria-label="Drawing Scale">${rows}</div>${clear}`;
}

/**
 * The set zoom levels, three to a row and smallest first, as the Snap menu's steps. One row each ran the menu
 * past a 1279 x 712 window, the size issue 719 was found at.
 */
function zoomStepsHtml(): string {
  const levels = ZOOM_CHOICES.filter((choice) => typeof choice === "number" || choice === "actual")
    .map((choice) => ({ choice, level: choice === "actual" ? 1 : (choice as number) }))
    .sort((a, b) => a.level - b.level);
  const cells = levels.map(({ choice, level }) => {
    const words = `${Math.round(level * 100)}%`;
    return `<button type="button" class="polar-step zoom-step" role="menuitem" data-zoom-choice="${choice}" aria-label="Zoom to ${words}">${words}</button>`;
  }).join("");
  return `<div class="zoom-steps" role="group" aria-label="Zoom to">${cells}</div>`;
}

/**
 * The zoom menu. Minimap, the one row with a tick, sat 17 px in from every
 * other label and read as a sub-item of "Zoom to 400%". The plain rows now keep
 * the tick's room (chrome.css), and a rule sets the toggle apart (polish 3).
 */
/**
 * Keeps what the floor plan prints from moving, by the zoom (KAL-1001). It was only on the blue strip of Viewport
 * mode, and drawing no longer opens that. edit-mode.ts hears the click. A Page with no plan keeps the button, hidden:
 * without it the bar had another shape there, and each turn from a plan to such a Page built the whole app again.
 */
function viewLockHtml(lock: { readonly locked: boolean } | null): string {
  const locked = Boolean(lock?.locked);
  return `<button type="button" class="strip-btn" data-view-lock aria-pressed="${locked}" ${tipAttrs(locked ? "Unlock view" : "Lock view")}${lock ? "" : " hidden"}>${icon(locked ? "lock" : "unlock")}</button>`;
}

export function renderZoomControlHtml(input: { scaleLabel?: string; hasUnderlay?: boolean; plainScale?: { readonly current: string | null } } = {}): string {
  const open = chromeState().flyout === "zoom";
  const rows = (choices: readonly ZoomChoice[]) => choices.map((choice) => {
    const key = typeof choice === "string" ? CHOICE_KEY[choice] : undefined;
    const value = typeof choice === "number" ? String(choice) : choice;
    return `<button type="button" class="menu-item" role="menuitem" data-zoom-choice="${value}"><span>${choice === "actual" ? "Zoom to 100%" : typeof choice === "number" ? `Zoom to ${choiceLabel(choice)}` : choiceLabel(choice)}</span>${key ? `<kbd>${key}</kbd>` : ""}</button>`;
  }).join("");
  const scale = input.scaleLabel && input.scaleLabel !== "None" ? input.scaleLabel : "No scale";
  return `${viewLockHtml(viewLockNow())}
    <span class="strip-anchor strip-scale" data-zoom>
      <button type="button" class="scale-btn" data-zoom-readout data-flyout="zoom" aria-expanded="${open}" aria-haspopup="menu" ${tipAttrs("Zoom and Drawing Scale")}>
        ${slot("scale", `<span class="scale-word" data-scale-word>${escapeHtml(scale.replace(" = ", "\u2009=\u2009"))}</span>`)}${slot("zoom", `<span class="scale-zoom-in" data-zoom-in ${inViewport() ? "" : "hidden"}>View</span><span class="scale-zoom num" data-zoom-value>${zoomPercent()}</span>`)}${icon("caret", 12)}
      </button>
      <div class="popover flyout strip-menu zoom-menu" role="menu" aria-label="Zoom" ${open ? "" : "hidden"}>
        <p class="menu-group">Fit</p>
        ${rows(ZOOM_CHOICES.slice(0, 3))}
        <p class="menu-group">Zoom</p>
        <button type="button" class="menu-item" role="menuitem" data-zoom-step="1"><span>Zoom in</span><kbd>${keyText("zoom-in")}</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-zoom-step="-1"><span>Zoom out</span><kbd>${keyText("zoom-out")}</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-zoom-selection><span>Zoom to selection</span><kbd>${keyText("zoom-selection")}</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-zoom-extents><span>Zoom extents</span><kbd>${ZOOM_EXTENTS_ALIAS} ↵</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-zoom-window><span>Zoom window</span><kbd>${ZOOM_WINDOW_ALIAS} ↵</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-zoom-previous><span>Zoom previous</span><kbd>${ZOOM_PREVIOUS_ALIAS} ↵</kbd></button>
        ${zoomStepsHtml()}
        <div class="menu-rule"></div>
        <button type="button" class="menu-item is-check" role="menuitemcheckbox" data-minimap-toggle aria-checked="${minimapOn()}">${icon("check", 14)}<span>Minimap</span><kbd>${keyText("minimap")}</kbd></button>
        <div class="menu-rule"></div>
        <p class="menu-group">${slot("scale-menu", `Drawing Scale · ${escapeHtml(scale)}`)}</p>
        <button type="button" class="menu-item" role="menuitem" data-forward="[data-calibrate-start]" ${input.hasUnderlay ? "" : "disabled"}><span>Calibrate Drawing Scale…</span></button>
        ${input.plainScale && !input.hasUnderlay ? plainScaleHtml(input.plainScale.current) : ""}
      </div>
    </span>`;
}

/**
 * The whole strip. It is written at the foot of the properties panel, where the phone's drawer shows it;
 * on a desk it stands beside the tool bar at the canvas's bottom right, the same height (chrome.css).
 * Large toolbars put Undo, Redo and Snap on one row and the scale and zoom under them.
 */
export function renderBottomStripHtml(input: { scaleLabel?: string; hasUnderlay?: boolean; pageScaled?: boolean; plainScale?: { readonly current: string | null } }): string {
  return `
    <div class="bottom-strip" data-bottom-strip>
      <span class="strip-row">
        ${slot("history", historyHtml())}
        <span class="strip-sep" aria-hidden="true"></span>
        ${snapHtml(input.pageScaled === true)}
      </span>
      <span class="strip-row">${renderZoomControlHtml(input)}</span>
    </div>`;
}

/**
 * Inside a Viewport the percent is the view's own, 100% at its printed framing
 * (docs/ui/viewports/DESIGN.md). It read 100% with the whole page at 24% on
 * screen and nothing said why (KAL-798, tester B#32): it now says "View".
 * With the view locked a zoom moves the whole Page, so the percent is the Page's there too: it fell from
 * 59% to 20% as a plan was placed, with nothing moved on screen (KAL-1016).
 */
function inViewport(): boolean {
  return typeof document !== "undefined" && document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport" && !viewLockNow()?.locked;
}

/** Called after every paint and whenever the camera moves. */
export function refreshZoomReadout(root: ParentNode = document): void {
  const inView = inViewport();
  root.querySelectorAll<HTMLElement>("[data-zoom-in]").forEach((word) => {
    if (word.hidden === inView) word.hidden = !inView;
  });
  const percent = zoomPercent();
  root.querySelectorAll<HTMLElement>("[data-zoom-value]").forEach((value) => {
    if (value.textContent === percent) return;
    // Into the words that stand there: a new text node in the bars makes the browser look at every :has() rule
    // again, 9 ms on each frame of a pan (KAL-1016).
    if (value.childNodes.length === 1 && value.firstChild instanceof Text) value.firstChild.data = percent;
    else value.textContent = percent;
  });
}

export function applyZoomChoice(raw: string): void {
  const api = cameraApi.peek();
  if (!api) {
    return;
  }
  const numeric = Number.parseFloat(raw);
  const share = raw === "actual" ? 1 : numeric;
  if (!Number.isFinite(share)) {
    api.apply(raw as ZoomChoice);
    return;
  }
  api.apply(countsFromItsFit() ? (raw === "actual" ? "actual" : share) : cameraZoomFor(share));
}
