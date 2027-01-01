/**
 * Survey's MenuGlide (components/MenuGlide.jsx, KAL-907 round 5 P38): one
 * hover strip per drop-down that glides from row to row over 180ms on the
 * quint out, with a 3px bar at its left in the text colour; a danger row
 * (Delete) turns it red. It lands on the first row without flying in and
 * fades when the pointer leaves. Touch never shows it. The strip is the
 * menu's first child (.home-menu-glide).
 */
const ROWS = "[role='menuitem'], [role='menuitemradio'], [role='menuitemcheckbox']";

export function bindMenuGlide(menu: HTMLElement): void {
  const glide = menu.querySelector<HTMLElement>(":scope > .home-menu-glide");
  if (!glide || glide.dataset.bound) return;
  glide.dataset.bound = "1";
  let current: HTMLElement | null = null;
  const rowFrom = (target: EventTarget | null): HTMLElement | null => {
    const row = target instanceof Element ? target.closest<HTMLElement>(ROWS) : null;
    if (!row || row.parentElement !== menu || (row as HTMLButtonElement).disabled || row.getAttribute("aria-disabled") === "true" || row.getClientRects().length === 0) return null;
    return row;
  };
  const place = (row: HTMLElement) => {
    if (row === current) return;
    const jump = !current;
    current = row;
    glide.toggleAttribute("data-instant", jump);
    glide.toggleAttribute("data-danger", row.classList.contains("is-danger"));
    glide.style.width = `${row.offsetWidth}px`;
    glide.style.height = `${row.offsetHeight}px`;
    glide.style.transform = `translate(${row.offsetLeft}px, ${row.offsetTop}px)`;
    if (jump) void glide.offsetWidth;
    glide.setAttribute("data-on", "");
    if (jump) glide.removeAttribute("data-instant");
  };
  const hide = () => {
    current = null;
    glide.removeAttribute("data-on");
  };
  menu.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;
    const row = rowFrom(event.target);
    if (row) place(row);
  });
  menu.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "touch") return;
    // The keys keep their row lit when the mouse wanders off; a row the mouse only pointed at goes dark.
    const focused = rowFrom(document.activeElement);
    if (focused?.matches(":focus-visible")) place(focused);
    else hide();
  });
  menu.addEventListener("focusin", (event) => {
    const row = rowFrom(event.target);
    if (row && (row as HTMLElement).matches(":focus-visible")) place(row);
  });
  menu.addEventListener("focusout", (event) => {
    if (!menu.contains(event.relatedTarget as Node | null)) hide();
  });
}
