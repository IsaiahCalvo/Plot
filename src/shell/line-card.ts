import { watchLightMenu } from "./menu-away.ts";
import { glideSamples } from "./sample-glide.ts";
import "../styles/line-card.css";
import { DASH_PRESETS } from "../document/dash-presets.ts";
import { CALLOUT_HEADS, calloutHeadWord, isCalloutHead, type CalloutHead } from "../document/callout-head.ts";
import { ERASE_SIZES_PT, readWeightPt, sliderAtPt, sliderPtAt, stepPt, weightInOf, WEIGHTS_PT } from "../document/line-weight.ts";
import { isPenType, penTypeWord, type PenType } from "../document/pen-type.ts";
import type { ShapeStyleEdit } from "../document/fill-style-actions.ts";
import { parseLineEnds, type LineEnds } from "../document/line-ends.ts";
import { alphaBarHtml, bindAlphaDrag, paintAlphaBar } from "./color-popover-parts.ts";
import { chromeState, setErasePt } from "./chrome-state.ts";
import { repaintApp } from "./contracts.ts";
import { floatBeside } from "./float.ts";
import { icon } from "./icons.ts";
import { leaveField } from "./leave-field.ts";
import { endsBodyHtml, endsPress, endsSampleSvg, resetEndsView } from "./line-ends-card.ts";
import { penBodyHtml, penSampleSvg } from "./pen-type-card.ts";
import { focusDeskForKeys } from "./tab-start.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * A line's thickness, opacity and style, picked by eye: Survey's size card
 * (AnnotationSizeControl.jsx), opacity slider and line style list
 * (StrokeStyleCards.jsx). One card serves the armed tool's settings row, where
 * each has a button of its own, and the properties panel, where one button
 * opens the three together.
 *
 * The button carries what it shows (`data-line-*`) and what it writes to
 * (`data-fs-ids` or `data-fs-tool`), so a card still open after a repaint finds
 * its button again and shows the new values.
 */

/** "size" is the eraser's: the width card with round picks. */
export type LinePart = "weight" | "opacity" | "style" | "ends" | "head" | "pen" | "size";

export type LineFacts = {
  /** Points; null when the picks differ. */
  readonly pt: number | null;
  /** 0 to 100; null when the picks differ. */
  readonly pct: number | null;
  /** A dash choice's key (dash-presets.ts), "cloud", or null when the picks differ. */
  readonly style: string | null;
  readonly color: string;
  /** The thickness or the dash follows the Layer. */
  readonly byLayer: { readonly weight: boolean; readonly dash: boolean };
  /** The line can be drawn as a cloud. */
  readonly canCloud: boolean;
  /** It is a Cloud, so its plain line is Cloud and not Solid. */
  readonly onlyCloud?: boolean;
  /** What a Line or Arrow has at its two ends. */
  readonly ends?: LineEnds;
  /** A Callout's arrowhead; null when the picks differ. */
  readonly head?: CalloutHead | null;
  /** A Pen stroke's type; null when the picks differ. */
  readonly pen?: PenType | null;
  /** The opacity sets the fill's too. */
  readonly filled?: boolean;
};

export const LINE_STYLES: readonly { readonly key: string; readonly label: string }[] = [
  ...DASH_PRESETS.map(({ key, label }) => ({ key, label })),
  { key: "cloud", label: "Cloud" },
];

/** What the style list offers: Cloud for a closed shape, and in place of Solid for a Cloud. */
export const lineStylesFor = (facts: { readonly canCloud?: boolean; readonly onlyCloud?: boolean }): typeof LINE_STYLES =>
  facts.onlyCloud ? [LINE_STYLES.at(-1)!, ...LINE_STYLES.filter((item) => item.key !== "cloud" && item.key !== "solid")] : LINE_STYLES.filter((item) => item.key !== "cloud" || facts.canCloud);

/** Survey's Bump field: how big a cloud line's bumps are. Empty when the picks differ. */
export function bumpFieldHtml(level: number | null, target: string, off = ""): string {
  const value = level ?? "";
  return `<input type="text" inputmode="numeric" spellcheck="false" autocomplete="off" maxlength="2" data-kind="number" data-fs-bump ${target} value="${value}" data-pp-was="${value}"${level === null ? ' placeholder="Mixed"' : ""} aria-label="Cloud bump size" ${off}/>`;
}

const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

export function lineSampleSvg(style: string, width = 28): string {
  if (style === "cloud") {
    return `<svg class="line-sample" width="${width}" height="16" viewBox="0 0 28 16" aria-hidden="true"><path d="M1 11a4.33 5 0 0 1 8.67 0a4.33 5 0 0 1 8.67 0a4.33 5 0 0 1 8.67 0"/></svg>`;
  }
  const pattern = DASH_PRESETS.find((preset) => preset.key === style)?.dash ?? [];
  // Survey's samples show about three dashes; a long pattern shrinks until it fits once.
  const perIn = style === "dotted" ? 65 : Math.min(60, 26 / Math.max(0.01, pattern.reduce((sum, part) => sum + part, 0)));
  const drawn = pattern.map((part) => Math.max(0.01, Math.round(part * perIn * 10) / 10)).join(" ");
  return `<svg class="line-sample${style === "dotted" ? " is-dots" : ""}" width="${width}" height="16" viewBox="0 0 28 16" aria-hidden="true"><path d="M1 8H27"${drawn ? ` stroke-dasharray="${drawn}"` : ""}/></svg>`;
}

function factAttrs(facts: LineFacts, parts: readonly LinePart[]): string {
  const by = [facts.byLayer.weight ? "weight" : "", facts.byLayer.dash ? "dash" : ""].filter(Boolean).join(" ");
  return `data-line-open="${parts.join(" ")}" data-line-pt-now="${facts.pt ?? ""}" data-line-pct-now="${facts.pct ?? ""}" data-line-style-now="${facts.style ?? ""}"${facts.ends ? ` data-line-ends-now="${facts.ends.start} ${facts.ends.end}"` : ""}${facts.head === undefined ? "" : ` data-line-head-now="${facts.head ?? ""}"`}${facts.pen === undefined ? "" : ` data-line-pen-now="${facts.pen ?? ""}"`} data-line-color="${esc(facts.color)}" data-line-by-layer="${by}"${facts.canCloud ? ` data-line-cloud="${facts.onlyCloud ? "only" : ""}"` : ""}${facts.filled ? " data-line-filled" : ""}`;
}

function factsFrom(button: HTMLElement): LineFacts {
  const d = button.dataset;
  const by = (d.lineByLayer ?? "").split(" ");
  const [start, end] = (d.lineEndsNow ?? "").split(" ");
  const ends = parseLineEnds({ start, end });
  return {
    pt: d.linePtNow ? Number(d.linePtNow) : null,
    pct: d.linePctNow ? Number(d.linePctNow) : null,
    style: d.lineStyleNow || null,
    color: d.lineColor || "#000000",
    byLayer: { weight: by.includes("weight"), dash: by.includes("dash") },
    canCloud: d.lineCloud !== undefined,
    onlyCloud: d.lineCloud === "only",
    filled: d.lineFilled !== undefined,
    ...(ends ? { ends } : {}),
    ...(d.lineHeadNow === undefined ? {} : { head: isCalloutHead(d.lineHeadNow) ? d.lineHeadNow : null }),
    ...(d.linePenNow === undefined ? {} : { pen: isPenType(d.linePenNow) ? d.linePenNow : null }),
  };
}

const styleWord = (facts: LineFacts): string => (facts.byLayer.dash ? "By layer" : (LINE_STYLES.find((item) => item.key === facts.style)?.label ?? "Mixed"));
const ptWord = (facts: LineFacts): string => (facts.pt === null ? "Mixed" : `${facts.pt} pt`);

/** Survey's Opacity icon (OpacityMenu.jsx OpacityGlyph): a disc, half filled. */
const OPACITY_GLYPH = `<svg class="set-pill-opacity" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4.75" fill="none" stroke="currentColor" stroke-width="0.75"/><path d="M6 1.25A4.75 4.75 0 0 0 6 10.75Z" fill="currentColor"/></svg>`;

/** One of Survey's setting pills: a sample of what it sets, the value and a small arrow. */
export function linePillHtml(part: LinePart, facts: LineFacts, target: string): string {
  const word = part === "weight" ? ptWord(facts) : part === "opacity" ? (facts.pct === null ? "Mixed" : `${facts.pct}%`) : styleWord(facts);
  const name = part === "weight" ? "Width" : part === "opacity" ? "Opacity" : "Style";
  const sample = part === "opacity" ? OPACITY_GLYPH : part === "style" && facts.style ? lineSampleSvg(facts.style, 18) : "";
  return `<button type="button" class="set-pill is-${part}" ${factAttrs(facts, [part])} ${target} aria-haspopup="dialog" aria-expanded="false" ${tipAttrs(name).replace(`aria-label="${name}"`, `aria-label="${name}: ${esc(word)}"`)}>${sample}<span class="set-pill-word">${esc(word)}</span>${icon("caret", 10)}</button>`;
}

/** Survey's Ends pill: the line with its two heads. */
export function endsPillHtml(facts: LineFacts, target: string): string {
  return `<button type="button" class="set-pill is-ends" ${factAttrs(facts, ["ends"])} ${target} aria-haspopup="dialog" aria-expanded="false" ${tipAttrs("Endings")}>${endsSampleSvg(facts.ends ?? {}, { width: 22, height: 14, w: 1 })}<span class="set-pill-word">Ends</span>${icon("caret", 10)}</button>`;
}

/** Survey's Arrowhead pill, for a Callout's tip. */
export function headPillHtml(facts: LineFacts, target: string): string {
  const word = facts.head ? calloutHeadWord(facts.head) : "Mixed";
  return `<button type="button" class="set-pill is-head" ${factAttrs(facts, ["head"])} ${target} aria-haspopup="dialog" aria-expanded="false" ${tipAttrs("Arrowhead").replace('aria-label="Arrowhead"', `aria-label="Arrowhead: ${word}"`)}>${endsSampleSvg({ end: facts.head ?? "none" }, { width: 22, height: 14, w: 1 })}<span class="set-pill-word">${word}</span>${icon("caret", 10)}</button>`;
}

/** Survey's Pen type pill. */
export function penPillHtml(facts: LineFacts, target: string): string {
  const word = facts.pen ? penTypeWord(facts.pen) : "Mixed";
  return `<button type="button" class="set-pill is-pen" ${factAttrs(facts, ["pen"])} ${target} aria-haspopup="dialog" aria-expanded="false" ${tipAttrs("Pen type").replace('aria-label="Pen type"', `aria-label="Pen type: ${word}"`)}>${penSampleSvg(facts.pen ?? "basic", 22, 16)}<span class="set-pill-word">${word}</span>${icon("caret", 10)}</button>`;
}

/** Survey's eraser size pill. */
export function eraseSizePillHtml(pt: number): string {
  const facts: LineFacts = { pt, pct: null, style: null, color: "", byLayer: { weight: false, dash: false }, canCloud: false };
  return `<button type="button" class="set-pill is-weight" ${factAttrs(facts, ["size"])} aria-haspopup="dialog" aria-expanded="false" ${tipAttrs("Eraser size").replace('aria-label="Eraser size"', `aria-label="Eraser size: ${pt} pt"`)}><span class="set-pill-word">${pt} pt</span>${icon("caret", 10)}</button>`;
}

/** The properties panel's one button: the line as it is drawn, and its thickness. */
export function lineButtonHtml(facts: LineFacts, target: string, off: string): string {
  const word = `${facts.byLayer.weight ? "By layer" : ptWord(facts)}, ${styleWord(facts)}`;
  return `<button type="button" class="fs-type line-btn" ${factAttrs(facts, ["weight", "opacity", "style"])} ${target} aria-haspopup="dialog" aria-expanded="false" aria-label="Line: ${esc(word)}" title="${esc(word)}" ${off}>${lineSampleSvg(facts.style ?? "solid", 22)}<span class="fs-type-name">${facts.byLayer.weight ? "By layer" : esc(ptWord(facts))}</span><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></button>`;
}

function byLayerRow(part: "weight" | "dash", on: boolean, label: string): string {
  return `<button type="button" class="line-row${on ? " is-on" : ""}" data-line-layer="${part}" aria-pressed="${on}">${label}</button>`;
}

function weightHtml(facts: LineFacts, erase = false): string {
  const picks = erase ? ERASE_SIZES_PT : WEIGHTS_PT;
  const name = erase ? "Eraser size" : "Width";
  const at = facts.pt === null ? null : sliderAtPt(facts.pt, picks);
  const place = `calc(9px + (100% - 18px) * ${at ?? 0})`;
  const chips = picks.map((pt, index) => {
    const on = facts.pt === pt && !facts.byLayer.weight;
    const rank = index / (picks.length - 1);
    // A width shows a short line of its weight, the eraser a dot (Survey).
    const ink = erase ? `is-dot" style="--dot:${Math.round(2 + rank * 18)}px"` : `" style="height:${Math.round((1 + rank * 7) * 2) / 2}px"`;
    return `<button type="button" class="line-chip${on ? " is-on" : ""}" data-line-weight="${pt}" aria-pressed="${on}" aria-label="${pt} pt"><span class="line-chip-ink ${ink}></span><span>${pt}</span></button>`;
  }).join("");
  return `<div class="line-part" data-line-part="weight">
    <label class="line-field"><input type="text" inputmode="${erase ? "numeric" : "decimal"}" spellcheck="false" autocomplete="off" maxlength="${erase ? 3 : 5}" data-kind="number" data-line-typed aria-label="${name} in points" value="${facts.pt ?? ""}" placeholder="Mixed" /><span aria-hidden="true">pt</span></label>
    <div class="line-slider" role="slider" tabindex="0" aria-label="${name}" aria-valuemin="${picks[0]}" aria-valuemax="${picks.at(-1)}"${facts.pt === null ? "" : ` aria-valuenow="${facts.pt}"`} aria-valuetext="${ptWord(facts)}" style="--at:${place}"><span class="line-track" aria-hidden="true"></span><span class="line-thumb"${at === null ? " hidden" : ""}></span></div>
    <div class="line-chips" role="group" aria-label="${erase ? "Eraser sizes" : "Widths"}">${chips}</div>
    ${erase ? "" : byLayerRow("weight", facts.byLayer.weight, "By layer")}
  </div>`;
}

function opacityHtml(facts: LineFacts): string {
  return `<div class="line-part line-opacity" data-line-part="opacity">${alphaBarHtml(facts.color, (facts.pct ?? 100) / 100)}<output>${facts.pct === null ? "Mixed" : `${facts.pct}%`}</output></div>`;
}

function styleHtml(facts: LineFacts): string {
  const rows = lineStylesFor(facts).map((item) => {
    const on = !facts.byLayer.dash && item.key === facts.style;
    return `<button type="button" class="line-row${on ? " is-on" : ""}" data-line-style="${item.key}" aria-pressed="${on}">${lineSampleSvg(item.key)}<span>${item.label}</span></button>`;
  });
  return `<div class="line-part line-styles" data-line-part="style" role="group" aria-label="Line style">${rows.join("")}${byLayerRow("dash", facts.byLayer.dash, "By layer")}</div>`;
}

/** Survey's six arrowheads, each on a short line. */
export function headHtml(now: CalloutHead | null): string {
  const rows = CALLOUT_HEADS.map(({ value, label }) => `<button type="button" class="line-row${value === now ? " is-on" : ""}" data-line-head="${value}" aria-pressed="${value === now}">${endsSampleSvg({ end: value }, { width: 28, height: 16, w: 1.4 })}<span>${label}</span></button>`);
  return `<div class="line-part line-styles" data-line-part="head" role="group" aria-label="Arrowhead">${rows.join("")}</div>`;
}

const bodyOf = (part: LinePart, facts: LineFacts): string =>
  part === "weight" ? weightHtml(facts)
    : part === "size" ? weightHtml(facts, true)
      : part === "opacity" ? opacityHtml(facts)
        : part === "ends" ? endsBodyHtml(facts.ends ?? { start: null, end: null })
          : part === "head" ? headHtml(facts.head ?? null)
            : part === "pen" ? penBodyHtml(facts.pen ?? null)
              : styleHtml(facts);

const PART_NAMES: Readonly<Record<LinePart, string>> = { weight: "Width", opacity: "Opacity", style: "Line style", ends: "Endings", head: "Arrowhead", pen: "Pen type", size: "Eraser size" };

export function lineCardBodyHtml(facts: LineFacts, parts: readonly LinePart[]): string {
  return parts.map((part) => bodyOf(part, facts)).join("");
}

/** What fill-style-bind.ts does for a card: it owns the writes and the opacity preview. */
export type LineCardHost = {
  readonly apply: (from: HTMLElement, edit: ShapeStyleEdit) => string | void;
  readonly opacity: (from: HTMLElement) => { readonly preview: (value: number | null) => void; readonly commit: (apply: () => string | void) => string | void };
};

type Open = { readonly root: HTMLElement; readonly key: string; anchor: HTMLElement; stop: () => void; shown: string; cancel: () => void };
let open: Open | null = null;

/** The same button after a repaint: what it opens and what it writes to. */
const keyOf = (button: HTMLElement): string =>
  ["data-line-open", "data-fs-ids", "data-fs-tool"].map((name) => (button.hasAttribute(name) ? `[${name}="${CSS.escape(button.getAttribute(name)!)}"]` : "")).join("");

/** The card's button as it stands now: a paint with the card up (a Viewport entered, a save) draws the row again. */
const buttonNow = ({ anchor, key }: Open): HTMLElement | null => (anchor.isConnected ? anchor : document.querySelector<HTMLElement>(key));

/** `keep`: a width half typed is taken, as a click on the page does it. Escape drops it. */
export function closeLineCard(focus = false, keep = !focus): void {
  if (!open) return;
  leaveField(open.root, keep);
  if (!open) return;
  const { root, stop, cancel } = open;
  const button = buttonNow(open);
  open = null;
  cancel();
  stop();
  root.remove();
  document.removeEventListener("pointerdown", onDown, true);
  button?.setAttribute("aria-expanded", "false");
  if (!focus) return;
  if (button) button.focus();
  else focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)"));
}

function onKey(event: KeyboardEvent): void {
  if (event.key !== "Escape" || !open) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  closeLineCard(true);
}

// On the window, from the start: bound as the card opens it would hear Escape after an armed tool, which put the tool away and dropped the pick.
if (typeof window !== "undefined") window.addEventListener("keydown", onKey, true);

function onDown(event: PointerEvent): void {
  if (!open || !(event.target instanceof Node) || open.root.contains(event.target) || buttonNow(open)?.contains(event.target)) return;
  closeLineCard();
}

function hang(): void {
  if (!open) return;
  open.stop();
  open.anchor.setAttribute("aria-expanded", "true");
  const inBar = open.anchor.closest("[data-command-stack]") !== null;
  open.stop = floatBeside(open.root, open.anchor, { placement: inBar ? "top-start" : "left-start", gap: 8, fitHeight: true, minHeight: 200 });
}

/** After a repaint: hold on to the new button and show its values, or shut when it has gone. */
export function refreshLineCard(): void {
  if (!open) return;
  if (!open.anchor.isConnected) {
    const next = buttonNow(open);
    if (!next) return closeLineCard(false, false);
    open.anchor = next;
    hang();
  }
  paintBody();
}

let host: LineCardHost | null = null;

function paintBody(): void {
  const now = open;
  if (!now || !host) return;
  const html = lineCardBodyHtml(factsFrom(now.anchor), (now.anchor.dataset.lineOpen ?? "").split(" ") as LinePart[]);
  if (html === now.shown) return;
  now.shown = html;
  const body = now.root.querySelector<HTMLElement>(".line-body")!;
  const focusable = "button, input, [tabindex]";
  const at = [...body.querySelectorAll(focusable)].indexOf(document.activeElement as Element);
  now.cancel();
  body.innerHTML = html;
  now.cancel = bindBody(body);
  if (at >= 0) body.querySelectorAll<HTMLElement>(focusable)[at]?.focus({ preventScroll: true });
}

function send(edit: ShapeStyleEdit): boolean {
  if (!open || !host) return false;
  const error = open.root.querySelector<HTMLElement>(".fs-pop-error")!;
  const refused = host.apply(open.anchor, edit);
  error.hidden = typeof refused !== "string";
  error.textContent = typeof refused === "string" ? refused : "";
  refreshLineCard();
  // The desk may paint a frame later: hold on to the button it draws then.
  requestAnimationFrame(refreshLineCard);
  return typeof refused !== "string";
}

const erasing = (): boolean => open?.anchor.dataset.lineOpen === "size";

function sendPt(pt: number): boolean {
  if (!erasing()) return send({ stroke: { weightIn: weightInOf(pt) } });
  setErasePt(String(pt));
  open!.root.querySelector<HTMLElement>(".fs-pop-error")!.hidden = true;
  repaintApp.peek()?.();
  refreshLineCard();
  requestAnimationFrame(refreshLineCard);
  return true;
}

/** An arrow key's next: the eraser goes by whole points. */
const nextPt = (pt: number, by: 1 | -1): number => (erasing() ? chromeState().erasePt + by : stepPt(pt, by));

function bindBody(body: HTMLElement): () => void {
  const cancels = [bindSlider(body.querySelector<HTMLElement>(".line-slider")), bindOpacity(body.querySelector<HTMLElement>(".line-opacity"))];
  return () => cancels.forEach((cancel) => cancel());
}

function bindSlider(slider: HTMLElement | null): () => void {
  if (!slider) return () => {};
  const field = slider.parentElement!.querySelector<HTMLInputElement>("[data-line-typed]")!;
  const erase = erasing();
  const picks = erase ? ERASE_SIZES_PT : WEIGHTS_PT;
  let pointer: number | null = null;
  let last: number | null = null;
  const show = (pt: number): void => {
    slider.style.setProperty("--at", `calc(9px + (100% - 18px) * ${sliderAtPt(pt, picks)})`);
    slider.querySelector<HTMLElement>(".line-thumb")!.hidden = false;
    field.value = String(pt);
  };
  const at = (event: PointerEvent): number => {
    const box = slider.getBoundingClientRect();
    return sliderPtAt((event.clientX - box.left - 9) / Math.max(1, box.width - 18), picks, erase);
  };
  slider.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    slider.focus({ preventScroll: true });
    slider.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    show((last = at(event)));
  });
  slider.addEventListener("pointermove", (event) => {
    if (pointer === event.pointerId) show((last = at(event)));
  });
  const end = (event: PointerEvent): void => {
    if (pointer !== event.pointerId) return;
    pointer = null;
    const pt = last;
    last = null;
    if (pt !== null) sendPt(pt);
  };
  slider.addEventListener("pointerup", end);
  slider.addEventListener("pointercancel", end);
  slider.addEventListener("keydown", (event) => {
    const now = readWeightPt(field.value) ?? 1;
    const by = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0;
    const next = by !== 0 ? nextPt(now, by) : event.key === "Home" ? picks[0]! : event.key === "End" ? picks.at(-1)! : null;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    sendPt(next);
  });
  return () => {
    pointer = null;
  };
}

function bindOpacity(part: HTMLElement | null): () => void {
  const bar = part?.querySelector<HTMLElement>(".cp-alpha");
  if (!part || !bar || !open || !host) return () => {};
  const from = open.anchor;
  const facts = factsFrom(from);
  const value = (facts.pct ?? 100) / 100;
  const live = host.opacity(from);
  const words = part.querySelector("output")!;
  return bindAlphaDrag({
    bar,
    current: () => value,
    preview: (next) => {
      live.preview(next);
      paintAlphaBar(bar, facts.color, next ?? value);
      words.value = next === null && facts.pct === null ? "Mixed" : `${Math.round((next ?? value) * 100)}%`;
    },
    commit: (next) => {
      let ok = false;
      live.commit(() => {
        ok = send({ stroke: { opacity: next }, ...(facts.filled ? { fill: { opacity: next } } : {}) });
        return ok ? undefined : "refused";
      });
      return ok;
    },
  });
}

function typed(field: HTMLInputElement): boolean {
  if (erasing()) {
    const whole = /^\d+$/.test(field.value.trim().replace(/\s*pt$/i, ""));
    if (!whole) field.value = String(chromeState().erasePt);
    return whole && sendPt(Number.parseInt(field.value, 10));
  }
  const pt = readWeightPt(field.value);
  if (pt === null) {
    if (!open || field.value.trim() === "") return false;
    const error = open.root.querySelector<HTMLElement>(".fs-pop-error")!;
    error.hidden = false;
    error.textContent = "Type a width in points, like 2 or 2.5.";
    return false;
  }
  return pt === factsFrom(open!.anchor).pt || sendPt(pt);
}

export function toggleLineCard(anchor: HTMLElement, cardHost: LineCardHost): void {
  const again = open !== null && buttonNow(open) === anchor;
  closeLineCard();
  if (again) return;
  host = cardHost;
  resetEndsView();
  const parts = (anchor.dataset.lineOpen ?? "").split(" ");
  const root = document.createElement("div");
  root.className = `fs-pop line-card is-${parts.length > 1 ? "all" : parts[0]}`;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", parts.length > 1 ? "Line" : PART_NAMES[parts[0] as LinePart]);
  root.innerHTML = `<div class="line-body"></div><p class="fs-pop-error" role="alert" hidden></p>`;
  document.body.append(root);
  open = { root, key: keyOf(anchor), anchor, stop: () => {}, shown: "", cancel: () => {} };
  paintBody();
  hang();
  root.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("button") : null;
    if (!button) return;
    const ends = endsPress(button);
    if (ends === "view") return glideSamples(paintBody);
    // Survey keeps this card open, so both ends can be set in one go.
    if (ends) return void send({ ends });
    const { lineWeight, lineStyle, lineLayer, lineHead, linePen } = button.dataset;
    const ok = lineWeight ? sendPt(Number(lineWeight))
      : lineLayer ? send({ stroke: { byLayer: { [lineLayer]: true } } })
        : lineHead ? send({ head: lineHead as CalloutHead })
          : linePen ? send({ pen: linePen as PenType })
            : lineStyle ? send(styleEdit(lineStyle)) : false;
    // A pick in a card of one thing is the end of it, as in Survey.
    if (ok && parts.length === 1) closeLineCard(true);
  });
  root.addEventListener("keydown", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement) || !field.matches("[data-line-typed]")) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (typed(field)) closeLineCard(true);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      sendPt(nextPt(readWeightPt(field.value) ?? 1, event.key === "ArrowUp" ? 1 : -1));
    }
  });
  root.addEventListener("change", (event) => {
    if (event.target instanceof HTMLInputElement && event.target.matches("[data-line-typed]")) typed(event.target);
  });
  document.addEventListener("pointerdown", onDown, true);
  (root.querySelector<HTMLElement>(".is-on") ?? root.querySelector<HTMLElement>("[tabindex], button"))?.focus({ preventScroll: true });
}

/** A dash takes the cloud off; Cloud keeps the line solid under it. */
export function styleEdit(key: string): ShapeStyleEdit {
  if (key === "cloud") return { border: "cloud" };
  return { stroke: { dash: DASH_PRESETS.find((preset) => preset.key === key)?.dash ?? [] }, border: "line" };
}

watchLightMenu({
  isOpen: () => open !== null,
  // Its button too: that press shuts it itself (toggleLineCard), and shut here first it would only open again.
  holds: (target) => Boolean(open && (open.root.contains(target) || buttonNow(open)?.contains(target))),
  close: () => closeLineCard(),
});
