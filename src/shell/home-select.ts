/**
 * The drop-down for picking one value in a Home dialog, in place of the
 * browser's own list (Survey's ValueSelect, KAL-1001 A75): a filled 32px
 * setting with a chevron, and its list on the shared menu card. A real
 * <select> stays under it and holds the value, so whoever reads the field or
 * listens for its change needs to know nothing of this. A phone shows that
 * <select> itself, with the phone's own list.
 */
import { homeMenuPlace } from "./home-menu-place.ts";
import { icon } from "./icons.ts";

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** `select` is the <select> as it would stand alone; `label` names it for a screen reader. */
export function homeSelectHtml(select: string, label: string): string {
  watch();
  return `<span class="home-select" data-home-select-field>${select.replace("<select ", `<select aria-label="${esc(label)}" `)}<button type="button" class="home-select-btn" aria-haspopup="listbox" aria-expanded="false" data-label="${esc(label)}"><span class="home-select-word"></span>${icon("sChevDown", 10)}</button></span>`;
}

const fieldOf = (el: Element | null) => el?.closest<HTMLElement>("[data-home-select-field]") ?? null;
const listOf = (field: HTMLElement) => field.querySelector<HTMLElement>(".home-select-menu:not(.is-leaving)");

/** Write the picked option's words on each button; call it after a paint or when the options change. */
export function syncHomeSelects(root: ParentNode = document): void {
  for (const field of root.querySelectorAll<HTMLElement>("[data-home-select-field]")) {
    const select = field.querySelector("select")!;
    const button = field.querySelector<HTMLButtonElement>(".home-select-btn")!;
    const word = select.selectedOptions[0]?.textContent ?? "";
    button.querySelector(".home-select-word")!.textContent = word;
    button.setAttribute("aria-label", `${button.dataset.label}: ${word}`);
    button.disabled = select.disabled;
  }
}

function close(field: HTMLElement, refocus: boolean): void {
  const menu = listOf(field);
  const button = field.querySelector<HTMLButtonElement>(".home-select-btn")!;
  button.setAttribute("aria-expanded", "false");
  if (menu) {
    menu.classList.add("is-leaving");
    menu.inert = true;
    const gone = () => menu.remove();
    menu.addEventListener("animationend", gone, { once: true });
    window.setTimeout(gone, 200);
  }
  if (refocus) button.focus({ preventScroll: true });
}

function open(field: HTMLElement): void {
  const select = field.querySelector("select")!;
  const button = field.querySelector<HTMLButtonElement>(".home-select-btn")!;
  const menu = document.createElement("div");
  menu.className = "home-menu home-select-menu";
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", button.dataset.label ?? "");
  menu.innerHTML = [...select.options].map((option, index) =>
    `<button type="button" role="option" tabindex="-1" class="home-select-option" data-index="${index}" aria-selected="${option.selected}">${esc(option.textContent ?? "")}</button>`).join("");
  const box = button.getBoundingClientRect();
  menu.style.width = `${box.width}px`;
  field.append(menu);
  const place = homeMenuPlace({ kind: "button", top: box.top, bottom: box.bottom, right: box.right }, { width: menu.offsetWidth, height: menu.offsetHeight }, { width: window.innerWidth, height: window.innerHeight });
  menu.style.left = `${place.left}px`;
  menu.style.top = `${place.top}px`;
  if (place.maxHeight !== null) menu.style.maxHeight = `${place.maxHeight}px`;
  menu.classList.toggle("opens-up", place.up);
  button.setAttribute("aria-expanded", "true");
  menu.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: false });
}

let watching = false;
/** Once: the button opens and shuts its list, a row picks, and the keys work as a browser's list does. */
function watch(): void {
  if (watching || typeof document === "undefined") return;
  watching = true;
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const field = fieldOf(target);
    if (!field || !target) return;
    const option = target.closest<HTMLElement>(".home-select-option");
    if (option) {
      const select = field.querySelector("select")!;
      const index = Number(option.dataset.index);
      close(field, true);
      if (index === select.selectedIndex) return;
      select.selectedIndex = index;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      syncHomeSelects(field.parentElement ?? document);
    } else if (target.closest(".home-select-btn")) {
      if (listOf(field)) close(field, true);
      else open(field);
    }
  });
  document.addEventListener("pointerdown", (event) => {
    const inside = fieldOf(event.target instanceof Element ? event.target : null);
    for (const field of document.querySelectorAll<HTMLElement>("[data-home-select-field]")) if (field !== inside && listOf(field)) close(field, false);
  }, true);
  // Capture: Escape shuts the list alone, never the dialog under it.
  document.addEventListener("keydown", (event) => {
    const field = fieldOf(event.target instanceof Element ? event.target : null);
    if (!field) return;
    const menu = listOf(field);
    const stop = () => { event.preventDefault(); event.stopImmediatePropagation(); };
    if (!menu) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        stop();
        open(field);
      }
      return;
    }
    const rows = [...menu.querySelectorAll<HTMLElement>(".home-select-option")];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape" || event.key === "Tab") {
      stop();
      close(field, true);
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      stop();
      rows[event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, at + (event.key === "ArrowDown" ? 1 : -1)))]?.focus();
    }
  }, true);
}
