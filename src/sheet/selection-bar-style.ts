import "../styles/selection-bar-style.css";
import { glideSamples } from "../shell/sample-glide.ts";
import { canFill, FILL_PRESETS, fillOf, type FillStyle } from "../document/fill-style.ts";
import { takesCloudStyle } from "../document/cloud-border.ts";
import { DASH_PRESETS } from "../document/dash-presets.ts";
import type { Shape } from "../document/shapes.ts";
import { quickColorsFor } from "../document/tool-settings.ts";
import { customOn, installSwatchKeys, swatchGroupHtml } from "../shell/swatch-picker.ts";
import { TEXT_BACKGROUNDS, textBackgroundOf, textBordered, type TextBackground } from "../document/text-background.ts";
import { weightInOf } from "../document/line-weight.ts";
import { endsOf, type HeadChoice } from "../document/line-ends.ts";
import { textAlignButtonHtml, textAlignFacts, type TextAlignFacts } from "../shell/text-align-card.ts";
import { boldButtonHtml } from "../shell/text-side.ts";
import { endsBodyHtml, endsPress, endsSampleSvg, resetEndsView } from "../shell/line-ends-card.ts";
import { calloutHeadOf, type CalloutHead } from "../document/callout-head.ts";
import { penTypeOf, takesPenType, type PenType } from "../document/pen-type.ts";
import { polylineCurved } from "../document/polyline-curve.ts";
import { wordsInk } from "../document/word-marks.ts";
import { headHtml } from "../shell/line-card.ts";
import { penBodyHtml, penSampleSvg } from "../shell/pen-type-card.ts";
import { placedWord } from "../document/placed-marks.ts";
import { canvasPt, pt11Of } from "../document/paper-tokens.ts";
import { TEXT_SIZES_PT11, textRegular, textSizeLabel, textSizeOf } from "../document/text-size.ts";
import { applyStyleEdit, installFillStyleListeners, openColorSide } from "../shell/fill-style-bind.ts";
import { floatBeside } from "../shell/float.ts";
import { icon } from "../shell/icons.ts";
import { lineStylesFor, styleEdit } from "../shell/line-card.ts";
import { styleKeyOf } from "../shell/style-swatch.ts";
import { tipAttrs } from "../shell/tooltip.ts";
import type { MarkGroup } from "./mark-who.ts";

/**
 * The look of what is picked, on the selection bar: color, line and fill, and
 * for words their size and bold. Survey's quick bar
 * (components/SelectionQuickBar.jsx) has the same buttons with the same two
 * cards. They stay while the properties panel is open (KAL-1001).
 */

export type StyleFacts = {
  readonly ids: readonly string[];
  /** Null when the picks differ. */
  readonly color: string | null;
  readonly opacity: number | null;
  readonly line?: { readonly weightIn: number | null; readonly dash: string | null; /** Every pick can be drawn as a cloud. */ readonly canCloud?: boolean; /** Every pick is a Cloud. */ readonly onlyCloud?: boolean };
  readonly fill?: { readonly ids: readonly string[]; readonly color: string | "none" | null };
  readonly text?: { readonly sizePt: number | null; readonly bold: boolean; /** Absent for a turned line, which has no box to sit in. */ readonly align?: TextAlignFacts; /** What sits behind the words: null when the picks differ, absent for a turned line. */ readonly background?: TextBackground | null };
  /** The words' color; null when the picks differ. Absent with no words, or when it is the box's own (a Text box with no border). */
  readonly ink?: string | null;
  /** A Callout's arrowhead; null when the picks differ. */
  readonly head?: CalloutHead | null;
  /** A Pen stroke's type; null when the picks differ. */
  readonly pen?: PenType | null;
  /** Every pick is a Polyline the Curve switch can turn; false when any is straight. */
  readonly curve?: boolean;
  /** The tool whose three quick colors fit every pick: marks drawn in one color. */
  readonly quick?: "pen" | "highlighter";
  /** A Line or Arrow's two ends; null at an end where the picks differ. */
  readonly ends?: { readonly start: HeadChoice | null; readonly end: HeadChoice | null };
};

function common<T>(values: readonly T[]): T | null {
  return values.length > 0 && values.every((value) => value === values[0]) ? values[0]! : null;
}

const isHatch = (shape: Shape): boolean => shape.geom.kind === "polyline" && shape.geom.region === "hatch";
const noLine = (shape: Shape): boolean => shape.geom.kind === "text" && (!textBordered(shape.geom) || shape.geom.face !== undefined || placedWord(shape) === "Stamp");
const holdsWords = (shape: Shape): boolean => shape.geom.kind === "text" || shape.geom.kind === "callout";

/** What the bar's cards show: the pick, its look when it can be restyled, and who drew it. */
export type CardFacts = { readonly ids: readonly string[]; readonly style: StyleFacts | null; readonly people?: readonly MarkGroup[] };

const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** What the bar can restyle in this pick, or null when a pick has no line, words or fill of its own (a picture). */
export function styleFactsOf(shapes: readonly Shape[]): StyleFacts | null {
  if (shapes.length === 0 || shapes.some((shape) => shape.geom.kind === "image" || shape.sticky || shape.link || isHatch(shape))) return null;
  const strokes = shapes.map((shape) => shape.stroke);
  const weight = common(strokes.map((stroke) => stroke.weightIn.toFixed(4)));
  const fills: FillStyle[] | null = shapes.every(canFill) ? shapes.map(fillOf) : null;
  // A stamp keeps its own words and size: only its color changes here, as in Survey.
  const two = shapes.map(endsOf).filter((one) => one !== null);
  const ends = two.length === shapes.length ? two : null;
  const words = shapes.every(holdsWords) && !shapes.some((shape) => placedWord(shape) === "Stamp") ? shapes.map((shape) => shape.geom).filter((geom) => geom.kind === "text" || geom.kind === "callout") : null;
  const align = textAlignFacts(words ?? []);
  const quick = common(shapes.map(quickToolOf));
  const bends = shapes.map(polylineCurved);
  return {
    ...(quick ? { quick } : {}),
    ...(words && !shapes.some(noLine) ? { ink: common(shapes.map((shape) => (shape.geom.kind === "text" || shape.geom.kind === "callout" ? wordsInk({ geom: shape.geom, stroke: shape.stroke }).toLowerCase() : ""))) } : {}),
    ...(shapes.every((shape) => shape.geom.kind === "callout") ? { head: common(shapes.map((shape) => (shape.geom.kind === "callout" ? calloutHeadOf(shape.geom) : "solid"))) } : {}),
    ...(shapes.every(takesPenType) ? { pen: common(shapes.map(penTypeOf)) } : {}),
    ...(bends.every((bend) => bend !== null) ? { curve: bends.every(Boolean) } : {}),
    ids: shapes.map((shape) => shape.id),
    color: common(strokes.map((stroke) => stroke.color.toLowerCase())),
    opacity: common(strokes.map((stroke) => stroke.opacity ?? 1)),
    // A Text box with no border has no line of its own: its color is its words'.
    ...(shapes.some(noLine) ? {} : { line: { weightIn: weight === null ? null : Number(weight), dash: common(shapes.map(styleKeyOf)), ...(shapes.every(takesCloudStyle) ? { canCloud: true } : {}), ...(shapes.every((shape) => shape.geom.kind === "cloud") ? { onlyCloud: true } : {}) } }),
    ...(fills ? { fill: { ids: shapes.map((shape) => shape.id), color: common(fills.map((fill) => (fill.kind === "none" ? "none" : fill.color.toLowerCase()))) } } : {}),
    ...(words ? { text: { sizePt: common(words.map(textSizeOf)), bold: words.every((geom) => !textRegular(geom)), ...(align ? { align, background: common(words.map(textBackgroundOf)) } : {}) } } : {}),
    ...(ends ? { ends: { start: common(ends.map((one) => one.start)), end: common(ends.map((one) => one.end)) } } : {}),
  };
}

/** Survey's rule (selectionQuickBar.js): strokes and lines take the tool's three discs, a shape or words one swatch. */
function quickToolOf(shape: Shape): "pen" | "highlighter" | null {
  if (placedWord(shape)) return null;
  if (shape.geom.kind === "pen" && shape.stroke.blend === "multiply") return "highlighter";
  if (polylineCurved(shape) !== null) return "pen";
  return ["line", "arrow", "pen"].includes(shape.geom.kind) || (shape.geom.kind === "curve" && !shape.geom.ellipse) ? "pen" : null;
}

function dotsHtml(facts: StyleFacts, tool: "pen" | "highlighter", pct: string): string {
  installSwatchKeys();
  const quick = quickColorsFor(tool)!;
  const own = facts.color === null || quick.some((c) => c.value === facts.color);
  return `${swatchGroupHtml({ label: "Color", swatches: quick, current: facts.color, attrsOf: (c) => `data-sel-color="${c.value}" data-fs-ids="${facts.ids.join(",")}"`, groupCls: "quick-dots" })}<button type="button" class="quick-custom${own ? "" : customOn(facts.color!)}" data-fs-swatch="line" data-fs-ids="${facts.ids.join(",")}" data-fs-color="${facts.color ?? ""}" data-fs-opacity="${pct}" aria-haspopup="dialog" ${tipAttrs("Custom color", null)}${facts.color ? ` style="--swatch:${facts.color}"` : ""}>${icon("plus", 10)}</button>`;
}

const RULE = `<span class="sel-bar-rule" aria-hidden="true"></span>`;

function lineSample(dash: string): string {
  if (dash === "cloud") return `<svg class="ic sel-line" viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 15a3.5 4 0 0 1 7 0a3.5 4 0 0 1 7 0a3.5 4 0 0 1 7 0"/></svg>`;
  const pattern = DASH_PRESETS.find((preset) => preset.key === dash)?.dash ?? [];
  // Survey's samples show about three dashes; a long pattern shrinks until it fits once. Dots need more room to stand apart.
  const perIn = dash === "dotted" ? 65 : Math.min(60, 22 / Math.max(0.01, pattern.reduce((sum, part) => sum + part, 0)));
  const drawn = pattern.map((part) => Math.max(0.01, Math.round(part * perIn * 10) / 10)).join(" ");
  // A dot is a dash with no length: only a round end shows it.
  return `<svg class="ic sel-line${dash === "dotted" ? " is-dots" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12H23"${drawn ? ` stroke-dasharray="${drawn}"` : ""}/></svg>`;
}

/** The style buttons, each group after a rule of its own, as Survey draws them. */
export function styleButtonsHtml(facts: StyleFacts): string {
  installFillStyleListeners();
  const hex = facts.color ?? "";
  const pct = facts.opacity === null ? "" : String(Math.round(facts.opacity * 100));
  const color = `<button type="button" class="dock-btn sel-bar-btn sel-swatch-btn" data-fs-swatch="line" data-fs-ids="${facts.ids.join(",")}" data-fs-color="${hex}" data-fs-opacity="${pct}" ${tipAttrs(facts.text && !facts.line ? "Text color" : "Color", null)}><span class="sel-swatch is-ring${facts.color ? "" : " is-mixed"}"${hex ? ` style="--swatch:${hex}"` : ""}></span></button>`;
  const groups = [facts.quick ? dotsHtml(facts, facts.quick, pct) : color];
  if (facts.line) groups.push(`<button type="button" class="dock-btn sel-bar-btn" data-sel-style="line" aria-haspopup="dialog" ${tipAttrs("Line", null)}>${lineSample(facts.line.dash ?? "solid")}</button>`);
  if (facts.ends) groups.push(`<button type="button" class="dock-btn sel-bar-btn is-wide" data-sel-style="ends" aria-haspopup="dialog" ${tipAttrs("Start and end", null)}>${endsSampleSvg({ ...(facts.ends.start ? { start: facts.ends.start } : {}), ...(facts.ends.end ? { end: facts.ends.end } : {}) }, { width: 26, height: 16, w: 1.4 })}</button>`);
  if (facts.head !== undefined) groups.push(`<button type="button" class="dock-btn sel-bar-btn is-wide" data-sel-style="head" aria-haspopup="dialog" ${tipAttrs("Arrowhead", null)}>${endsSampleSvg({ end: facts.head ?? "none" }, { width: 26, height: 16, w: 1.4 })}</button>`);
  if (facts.pen !== undefined) groups.push(`<button type="button" class="dock-btn sel-bar-btn is-wide" data-sel-style="pen" aria-haspopup="dialog" ${tipAttrs("Pen type", null)}>${penSampleSvg(facts.pen ?? "basic", 26, 20)}</button>`);
  if (facts.curve !== undefined) groups.push(`<button type="button" role="switch" class="dock-btn sel-bar-btn${facts.curve ? " is-on" : ""}" data-fs-curve data-fs-ids="${facts.ids.join(",")}" aria-checked="${facts.curve}" ${tipAttrs(facts.curve ? "Curve on: bends through each corner" : "Curve off: straight sides", null).replace(/aria-label="[^"]*"/, 'aria-label="Curve"')}>${icon("curveSwitch")}</button>`);
  if (facts.fill) {
    const now = facts.fill.color;
    groups.push(`<button type="button" class="dock-btn sel-bar-btn sel-swatch-btn" data-sel-style="fill" data-fs-ids="${facts.fill.ids.join(",")}" data-fs-color="${now && now !== "none" ? now : ""}" data-fs-opacity="" aria-haspopup="dialog" ${tipAttrs("Fill", null)}><span class="sel-swatch${now === "none" ? " is-none" : now === null ? " is-mixed" : ""}"${now && now !== "none" ? ` style="--swatch:${now}"` : ""}></span></button>`);
  }
  if (facts.text) {
    const size = facts.text.sizePt === null ? "Mixed" : textSizeLabel(facts.text.sizePt);
    // Survey's letter over a bar of the words' color.
    const ink = facts.ink === undefined ? "" : `<button type="button" class="dock-btn sel-bar-btn" data-fs-swatch="words" data-fs-ids="${facts.ids.join(",")}" data-fs-color="${facts.ink ?? ""}" aria-haspopup="dialog" ${tipAttrs("Text color", null)}><span class="sel-ink"${facts.ink ? ` style="--swatch:${facts.ink}"` : ""} aria-hidden="true">A</span></button>`;
    groups.push(`${ink}<button type="button" class="dock-btn sel-bar-btn" data-sel-text="smaller" ${tipAttrs("Smaller text", null)}>${icon("minus")}</button><span class="sel-size" aria-label="Text size ${size}">${size}</span><button type="button" class="dock-btn sel-bar-btn" data-sel-text="larger" ${tipAttrs("Larger text", null)}>${icon("plus")}</button>${boldButtonHtml(facts.text.bold, "dock-btn sel-bar-btn", `data-sel-text="bold"`)}${facts.text.align ? textAlignButtonHtml(facts.text.align, "bar", "dock-btn sel-bar-btn", `data-fs-ids="${facts.ids.join(",")}"`) : ""}`);
    if (facts.text.background !== undefined) groups.push(backgroundHtml(facts.text.background));
  }
  return groups.join(RULE);
}

/** What sits behind the words, as on the Text tool and beside the box you type in. */
function backgroundHtml(now: TextBackground | null): string {
  const mixed = now === null ? '<option value="" selected disabled>Mixed</option>' : "";
  const options = TEXT_BACKGROUNDS.map((choice) => `<option value="${choice.value}"${choice.value === now ? " selected" : ""}>${choice.label}</option>`).join("");
  return `<label class="set-pill is-size" ${tipAttrs("Background", null)}><select data-sel-background aria-label="Background">${mixed}${options}</select>${icon("caret", 10)}</label>`;
}

/** The next size up or down the list, in canvas points; null at the end of the list. */
export function stepTextSize(sizePt: number, by: 1 | -1): number | null {
  const now = pt11Of(sizePt);
  const next = by > 0 ? TEXT_SIZES_PT11.find((size) => size > now + 0.05) : [...TEXT_SIZES_PT11].reverse().find((size) => size < now - 0.05);
  return next === undefined ? null : Math.round(canvasPt(next) * 1000) / 1000;
}

/** Survey's six widths, in points of the printed line. */
const WIDTHS_PT: readonly number[] = [1, 2, 3, 4, 6, 8];
const OPACITIES: readonly number[] = [25, 50, 75, 100];

export function lineCardHtml(facts: StyleFacts): string {
  const { weightIn, dash } = facts.line ?? { weightIn: null, dash: null };
  const pct = facts.opacity === null ? null : Math.round(facts.opacity * 100);
  const widths = WIDTHS_PT.map((pt) => {
    const on = weightIn !== null && Math.abs(weightInOf(pt) - weightIn) < 5e-4;
    return `<button type="button" class="sel-width${on ? " is-on" : ""}" data-line-pt="${pt}" aria-pressed="${on}" aria-label="Width ${pt} pt"><span class="sel-width-line" style="height:${Math.min(6, pt)}px"></span><span>${pt}</span></button>`;
  }).join("");
  const opacities = OPACITIES.map((value) => `<button type="button" class="sel-width${value === pct ? " is-on" : ""}" data-line-opacity="${value}" aria-pressed="${value === pct}" aria-label="Opacity ${value}%"><span class="sel-opacity" style="opacity:${value / 100}"></span><span>${value}%</span></button>`).join("");
  const styles = lineStylesFor(facts.line ?? {}).map((preset) => `<button type="button" class="sel-dash${preset.key === dash ? " is-on" : ""}" data-line-dash="${preset.key}" aria-pressed="${preset.key === dash}">${lineSample(preset.key)}<span>${preset.label}</span></button>`).join("");
  return `<div class="sel-widths" role="group" aria-label="Line width">${widths}</div><div class="sel-opacities" role="group" aria-label="Opacity">${opacities}</div><div class="sel-dashes" role="group" aria-label="Line style">${styles}</div>`;
}

export function fillCardHtml(facts: StyleFacts): string {
  const now = facts.fill?.color ?? null;
  const dot = (value: string, label: string): string => `<button type="button" class="sel-dot${value === "none" ? " is-none" : ""}${value === now ? " is-on" : ""}" data-fill-pick="${value}" aria-pressed="${value === now}" ${tipAttrs(label, null)}${value === "none" ? "" : ` style="--swatch:${value}"`}></button>`;
  const own = now !== null && now !== "none" && !FILL_PRESETS.some((preset) => preset.value === now);
  // The last one opens the color picker, as beside every other row of colors.
  const any = `<button type="button" class="quick-custom${own ? customOn(now) : ""}" data-fill-any aria-pressed="${own}" aria-haspopup="dialog" ${tipAttrs("Custom color", null)}${own ? ` style="--swatch:${now}"` : ""}>${icon("plus", 10)}</button>`;
  return `<div class="sel-dots" role="group" aria-label="Fill">${dot("none", "No fill")}${FILL_PRESETS.map((preset) => dot(preset.value, preset.label)).join("")}${any}</div>`;
}

type Kind = "line" | "ends" | "fill" | "head" | "pen" | "people";
const CARD_NAME: Readonly<Record<Kind, string>> = { line: "Line", ends: "Start and end", fill: "Fill", head: "Arrowhead", pen: "Pen type", people: "Who drew these" };

/** Survey's table of the pick by person, with each mark's date and Layer. */
export function peopleCardHtml(groups: readonly MarkGroup[]): string {
  const rows = groups.map(({ person, marks }) => `<tbody>${marks.map((mark, index) => `<tr><td>${index === 0 ? esc(marks.length > 1 ? `${person} (${marks.length})` : person) : ""}</td><td>${mark.date || "—"}</td><td>${esc(mark.layer) || "—"}</td></tr>`).join("")}</tbody>`);
  return `<table><thead><tr><th scope="col">Person</th><th scope="col">Date</th><th scope="col">Layer</th></tr></thead>${rows.join("")}</table>`;
}

const cardHtml = (kind: Kind, facts: CardFacts): string => (kind === "people" ? peopleCardHtml(facts.people ?? []) : !facts.style ? "" : kind === "line" ? lineCardHtml(facts.style) : kind === "ends" ? endsBodyHtml(facts.style.ends ?? { start: null, end: null }) : kind === "head" ? headHtml(facts.style.head ?? null) : kind === "pen" ? penBodyHtml(facts.style.pen ?? null) : fillCardHtml(facts.style));
let card: { readonly root: HTMLElement; readonly kind: Kind; readonly key: string; stop: () => void } | null = null;

const buttonFor = (kind: Kind): HTMLElement | null => document.querySelector<HTMLElement>(`[data-selection-bar] [data-sel-style="${kind}"]`);

export function closeStyleCard(focus = false): void {
  if (!card) return;
  const { root, kind, stop } = card;
  card = null;
  stop();
  root.remove();
  document.removeEventListener("pointerdown", onDown, true);
  const button = buttonFor(kind);
  button?.classList.remove("is-open");
  button?.setAttribute("aria-expanded", "false");
  if (focus) button?.focus();
}

function onKey(event: KeyboardEvent): void {
  if (event.key !== "Escape" || !card) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  closeStyleCard(true);
}

// On the window, from the start: an armed tool must not hear this Escape first (line-card.ts).
if (typeof window !== "undefined") window.addEventListener("keydown", onKey, true);

function onDown(event: PointerEvent): void {
  if (!card || !(event.target instanceof Node) || card.root.contains(event.target) || buttonFor(card.kind)?.contains(event.target)) return;
  closeStyleCard();
}

/** Opens a card beside its button, on the side away from the pick; a second press shuts it. */
export function toggleStyleCard(kind: Kind, facts: CardFacts, refuse: (why: string) => void): void {
  const again = card?.kind === kind;
  closeStyleCard();
  const button = buttonFor(kind);
  if (again || !button) return;
  resetEndsView();
  const root = document.createElement("div");
  // The arrowheads and the pens are the settings row's own cards.
  root.className = `sel-style-card${kind === "head" ? " line-card is-head" : ""}`;
  root.dataset.selStyleCard = kind;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", CARD_NAME[kind]);
  // applyStyleEdit reads what to restyle off the element it is given.
  root.dataset.fsIds = (kind === "fill" ? facts.style?.fill?.ids ?? [] : facts.ids).join(",");
  root.innerHTML = cardHtml(kind, facts);
  document.body.append(root);
  card = { root, kind, key: facts.ids.join(), stop: () => {} };
  shown = facts;
  hang(button);
  root.addEventListener("click", (event) => {
    const pressed = event.target instanceof Element ? event.target.closest<HTMLElement>("button") : null;
    if (!pressed) return;
    if (pressed.dataset.fillAny !== undefined) {
      // The picker takes the card's place over the same button: never one card on another.
      closeStyleCard();
      const from = buttonFor("fill");
      if (from) openColorSide(from, "fill");
      return;
    }
    const ends = endsPress(pressed);
    if (ends === "view") return glideSamples(() => refreshStyleCard(shown));
    const { linePt, lineOpacity, lineDash, lineHead, linePen, fillPick } = pressed.dataset;
    const refused = lineHead ? applyStyleEdit(root, { head: lineHead as CalloutHead }, true) : linePen ? applyStyleEdit(root, { pen: linePen as PenType }, true) : ends ? applyStyleEdit(root, { ends }, true) : linePt ? applyStyleEdit(root, { stroke: { weightIn: weightInOf(Number(linePt)) } }, true)
      : lineOpacity ? applyStyleEdit(root, { stroke: { opacity: Number(lineOpacity) / 100 } }, true)
        : lineDash ? applyStyleEdit(root, styleEdit(lineDash), true)
          : fillPick ? applyStyleEdit(root, { fill: fillPick === "none" ? { kind: "none" } : { color: fillPick } }, true) : undefined;
    if (typeof refused === "string") refuse(refused);
  });
  document.addEventListener("pointerdown", onDown, true);
}

function hang(button: HTMLElement): void {
  if (!card) return;
  card.stop();
  button.classList.add("is-open");
  button.setAttribute("aria-expanded", "true");
  const below = button.closest("[data-selection-bar]")?.classList.contains("is-below");
  card.stop = floatBeside(card.root, button, { placement: below ? "bottom" : "top", gap: 8 });
}

/** The bar was drawn again: an open card shows the new values on the new button, or shuts when the pick has changed. */
/** What the open card last showed. */
let shown: CardFacts | null = null;

export function refreshStyleCard(facts: CardFacts | null): void {
  if (!card) return;
  shown = facts;
  const button = buttonFor(card.kind);
  if (!facts || !button || facts.ids.join() !== card.key) return closeStyleCard();
  const html = cardHtml(card.kind, facts);
  if (card.root.dataset.html !== html) {
    const at = [...card.root.querySelectorAll("button")].indexOf(document.activeElement as HTMLButtonElement);
    card.root.innerHTML = html;
    card.root.dataset.html = html;
    if (at >= 0) card.root.querySelectorAll("button")[at]?.focus({ preventScroll: true });
  }
  if (!button.classList.contains("is-open")) hang(button);
}
