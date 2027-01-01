import "../styles/swatch.css";

/**
 * Every row of color swatches in Plot (the color popover's drafting and
 * recent colors, the Next shape colors, a Layer's colors), after HeroUI's
 * ColorSwatchPicker (MIT, heroui.com v3, Isaiah 2026-10-07), its square variant: rounded-square swatches
 * in a grid, the picked one ringed with a gap and checked, a small grow on
 * hover and press, and one radio group per row: Tab lands on the picked
 * swatch, the arrow keys move between them, Space or Enter picks.
 */

export type Swatch = { readonly value: string; readonly label: string };

function luminance(hex: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Relative luminance over 0.55 reads as a light color: its check is dark. */
export function isLightColor(hex: string): boolean {
  return (luminance(hex) ?? 0) > 0.55;
}

/** So near black that its own ring is lost on the dark panel. */
function isInkColor(hex: string): boolean {
  return (luminance(hex) ?? 1) < 0.045;
}

/** The Custom color button while it holds the color in use: that color fills the middle of its rainbow, under the plus. */
export function customOn(hex: string): string {
  return ` is-on${isLightColor(hex) ? " is-light" : ""}`;
}

const CHECK = `<svg class="sw-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function esc(text: string): string {
  return text.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** One swatch: a radio button. `attrs` carries the row's own data attributes (its click handler reads them). */
export function swatchHtml(swatch: Swatch, picked: boolean, attrs: string, cls = ""): string {
  const tone = isLightColor(swatch.value) ? " is-light" : isInkColor(swatch.value) ? " is-ink" : "";
  return `<button type="button" role="radio" class="sw${cls ? ` ${cls}` : ""}${tone}" aria-checked="${picked}" tabindex="${picked ? 0 : -1}" aria-label="${esc(swatch.label)}" title="${esc(swatch.label)}" style="--swatch:${esc(swatch.value)}" ${attrs}>${CHECK}</button>`;
}

/** A row of swatches as one radio group. `attrsOf` gives each swatch its data attributes. */
export function swatchGroupHtml(input: { readonly label: string; readonly swatches: readonly Swatch[]; readonly current: string | null; readonly attrsOf: (swatch: Swatch) => string; readonly cls?: string; readonly groupCls?: string; readonly extra?: string; /** Goes before the first swatch. */ readonly lead?: string }): string {
  const current = input.current?.toLowerCase() ?? null;
  const items = input.swatches.map((s) => swatchHtml(s, s.value.toLowerCase() === current, input.attrsOf(s), input.cls));
  // With nothing picked, the first swatch takes Tab.
  if (!input.swatches.some((s) => s.value.toLowerCase() === current) && items.length > 0) items[0] = items[0]!.replace('tabindex="-1"', 'tabindex="0"');
  return `<div class="sw-group${input.groupCls ? ` ${input.groupCls}` : ""}" role="radiogroup" aria-label="${esc(input.label)}">${input.lead ?? ""}${items.join("")}${input.extra ?? ""}</div>`;
}

/** The swatch to move to from `from` for one arrow key, in a wrapped grid; null for any other key. */
export function swatchStep(items: readonly HTMLElement[], from: HTMLElement, key: string): HTMLElement | null {
  const at = items.indexOf(from);
  if (at < 0) return null;
  if (key === "Home") return items[0] ?? null;
  if (key === "End") return items.at(-1) ?? null;
  const side = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
  if (side) return items[(at + side + items.length) % items.length] ?? null;
  if (key !== "ArrowUp" && key !== "ArrowDown") return null;
  // Columns: how many share the first row's top.
  const top = items[0]!.offsetTop;
  const cols = Math.max(1, items.filter((item) => item.offsetTop === top).length);
  const next = at + (key === "ArrowDown" ? cols : -cols);
  return items[next] ?? null;
}

function onKey(event: KeyboardEvent): void {
  const from = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(".sw-group > [role='radio']") : null;
  if (!from) return;
  const group = from.parentElement!;
  const items = [...group.querySelectorAll<HTMLElement>(":scope > [role='radio']")];
  const to = swatchStep(items, from, event.key);
  if (!to) return;
  event.preventDefault();
  event.stopPropagation();
  for (const item of items) item.tabIndex = item === to ? 0 : -1;
  to.focus();
}

let installed = false;

/** Arrow keys inside every swatch group; once per page. */
export function installSwatchKeys(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("keydown", onKey, true);
}

/** Mark `value` picked in a rendered group (after a pick that keeps the group open). */
export function markSwatch(group: Element, value: string | null): void {
  const want = value?.toLowerCase() ?? null;
  for (const item of group.querySelectorAll<HTMLElement>(":scope > [role='radio']")) {
    const on = (item.style.getPropertyValue("--swatch") || "").trim().toLowerCase() === want;
    item.setAttribute("aria-checked", String(on));
  }
}
