import "../styles/place-marks.css";
import { cleanWebAddress, LINK_COLORS, LINK_STYLES, type LinkStyle, type MarkLink } from "../document/placed-marks.ts";
import { drawingNumber } from "../document/sheet.ts";
import { bindDotRow, bindRadios, dotRowHtml } from "./note-dialog.ts";
import { homeDialogEsc as esc, openHomeDialog } from "./home-dialog.ts";

/** Survey's "New hyperlink" and "Edit hyperlink" dialog (HyperlinkDialog.jsx): a Page, a website or an area, and the look. */

const LAST_LOOK = "plot.link.look";
type Target = "page" | "url" | "area";
const TARGETS: readonly { readonly id: Target; readonly label: string }[] = [
  { id: "page", label: "Page" },
  { id: "url", label: "Website" },
  { id: "area", label: "Area" },
];

export type LinkChoice = { readonly link: MarkLink | null; readonly pendingArea: boolean; readonly style: LinkStyle; readonly color: string };

function lastLook(): { style: LinkStyle; color: string } {
  try {
    const kept = JSON.parse(localStorage.getItem(LAST_LOOK) ?? "null") as { style?: unknown; color?: unknown } | null;
    return {
      style: LINK_STYLES.find((style) => style.value === kept?.style)?.value ?? "box",
      color: typeof kept?.color === "string" && /^#[0-9a-f]{6}$/i.test(kept.color) ? kept.color : LINK_COLORS[0]!.hex,
    };
  } catch {
    return { style: "box", color: LINK_COLORS[0]!.hex };
  }
}

/** The Page a person typed: its place in the set (3), or the number on its title block (B03). Null when there is none. */
export function pageOfTyped(typed: string, sheetIds: readonly string[]): string | null {
  const said = typed.trim();
  if (/^\d+$/.test(said)) {
    const byPlace = sheetIds[Number(said) - 1];
    if (byPlace) return byPlace;
  }
  const want = said.toLowerCase();
  return sheetIds.find((id) => drawingNumber(id).toLowerCase() === want || id.toLowerCase() === want) ?? null;
}

const radio = (attr: string, value: string, label: string, on: boolean): string => `<button type="button" role="radio" ${attr}="${value}" aria-checked="${on}" tabindex="${on ? 0 : -1}">${esc(label)}</button>`;

function startValue(link: MarkLink | undefined): string {
  if (link?.kind === "url") return link.href;
  if (link?.kind === "page") return link.sheetId ? drawingNumber(link.sheetId) : "";
  return "";
}

export function openLinkDialog(input: { readonly sheetIds: readonly string[]; readonly link?: MarkLink; readonly look?: { readonly style: LinkStyle; readonly color: string }; readonly save: (choice: LinkChoice) => void; readonly onCancel?: () => void }): void {
  const editing = Boolean(input.link);
  const pages = input.sheetIds.length;
  let kind: Target = input.link?.kind ?? "page";
  let { style, color } = input.look ?? lastLook();
  let done = false;
  const dialog = openHomeDialog({
    title: editing ? "Edit hyperlink" : "New hyperlink",
    width: 380,
    form: true,
    scrimCloses: () => field.value === startValue(input.link?.kind === kind ? input.link : undefined),
    onClose: () => {
      if (!done) input.onCancel?.();
    },
    bodyHtml: `<span class="home-dialog-label" id="pm-link-to">Link to</span><div class="home-seg pm-gap" role="radiogroup" aria-labelledby="pm-link-to" data-pm-targets>${TARGETS.map((target) => radio("data-pm-target", target.id, target.label, target.id === kind)).join("")}</div>
      <label class="pm-gap" data-pm-value-row><span class="home-dialog-label" data-pm-value-label></span><input class="home-dialog-field" data-kind="name" type="text" autocomplete="off" spellcheck="false" data-pm-value /></label>
      <p class="pm-area-line pm-gap" data-pm-area></p>
      <p class="pm-error" role="alert" data-pm-error hidden></p>
      <span class="home-dialog-label" id="pm-link-style">Style</span><div class="home-seg pm-gap" role="radiogroup" aria-labelledby="pm-link-style" data-pm-styles>${LINK_STYLES.map((each) => radio("data-pm-style", each.value, each.label, each.value === style)).join("")}</div>
      ${dotRowHtml({ label: "Color", name: "pm-link-color", colors: LINK_COLORS, on: color, size: "link" })}`,
    footerHtml: `<button type="button" class="home-dialog-btn" data-pm-cancel>Cancel</button><button type="submit" class="home-dialog-btn is-primary" data-pm-save></button>`,
  });
  const card = dialog.card;
  const at = <T extends HTMLElement>(name: string): T => card.querySelector<T>(`[data-pm-${name}]`)!;
  const field = at<HTMLInputElement>("value");
  const error = at("error");
  const keepsArea = (): boolean => kind === "area" && input.link?.kind === "area";
  const ready = (): boolean => kind === "area" || field.value.trim() !== "";
  const say = (words: string): void => {
    error.textContent = words;
    error.hidden = words === "";
  };
  const sync = (): void => {
    at("value-row").hidden = kind === "area";
    at("area").hidden = kind !== "area";
    at("area").textContent = keepsArea() ? "Keeps the area it opens now." : "Next, drag a box round the area this link should open.";
    const first = drawingNumber(input.sheetIds[0] ?? "");
    at("value-label").textContent = kind === "page" ? `Page number (1 to ${pages}${first && first !== "1" ? `, or its own, such as ${first}` : ""})` : "Web address";
    field.placeholder = kind === "url" ? "https://example.com" : "";
    field.inputMode = kind === "url" ? "url" : "text";
    const go = at<HTMLButtonElement>("save");
    go.textContent = kind === "area" && !keepsArea() ? "Choose Area" : editing ? "Save" : "Create";
    go.disabled = !ready();
  };
  field.value = startValue(input.link);
  sync();
  bindRadios(at("targets"), "[data-pm-target]", (button) => {
    kind = button.dataset.pmTarget as Target;
    field.value = startValue(input.link?.kind === kind ? input.link : undefined);
    say("");
    sync();
  });
  bindRadios(at("styles"), "[data-pm-style]", (button) => (style = button.dataset.pmStyle as LinkStyle));
  bindDotRow(at("dots"), color, (hex) => (color = hex));
  field.addEventListener("input", () => {
    say("");
    sync();
  });
  at("cancel").addEventListener("click", () => dialog.close());
  card.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!ready() || !dialog.isOpen()) return;
    let link: MarkLink | null = null;
    if (kind === "url") {
      const href = cleanWebAddress(field.value);
      if (!href) return say("Enter a web address, like example.com.");
      link = { kind: "url", href };
    } else if (kind === "page") {
      const sheetId = pageOfTyped(field.value, input.sheetIds);
      if (!sheetId) return say(pages === 1 ? "Enter page 1." : `Enter a page from 1 to ${pages}.`);
      link = { kind: "page", sheetId };
    } else if (keepsArea()) link = input.link!;
    try {
      if (!editing) localStorage.setItem(LAST_LOOK, JSON.stringify({ style, color }));
    } catch {
      // Not kept; the link still saves.
    }
    done = true;
    dialog.close();
    input.save({ link, pendingArea: link === null, style, color });
  });
  field.focus();
}
