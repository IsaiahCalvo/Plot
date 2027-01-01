/**
 * Survey's halo (SVGAnnotationLayer `data-hover-glow`): a wide, faint blue line behind a mark says
 * "a click picks this", and the mark keeps its own color. The same halo shows on what a box select
 * would take, and on each member of a pick of several. A lone picked mark has its frame and handles
 * instead. draw.css paints it.
 */
const HALO = "shape-halo";

/** Put the halo behind this mark; once is enough. */
export function addHalo(mark: Element): void {
  if (mark.querySelector(`:scope > .${HALO}`)) return;
  const lines = [...mark.querySelectorAll<SVGElement>(":scope .shape-stroke, :scope .symbol-hit, :scope .zone-hit")];
  for (const line of lines.reverse()) {
    const halo = line.cloneNode(false) as SVGElement;
    const ink = line.style.getPropertyValue("--ink-w");
    for (const name of [...halo.getAttributeNames()]) {
      if (name === "class" || name === "style" || name.startsWith("data-") || name.startsWith("stroke") || name === "fill" || name.startsWith("marker") || name.startsWith("clip")) halo.removeAttribute(name);
    }
    halo.setAttribute("class", HALO);
    if (ink) halo.style.setProperty("--ink-w", ink);
    mark.prepend(halo);
  }
}

export function dropHalo(mark: Element): void {
  mark.querySelectorAll(`:scope > .${HALO}`).forEach((node) => node.remove());
}

const wantsHalo = (mark: Element): boolean => mark.matches(".is-prehover") || (mark.matches(".is-selected") && mark.closest(".desk")?.querySelector("[data-selection-box]") != null);

/** Each member of a pick of several wears the halo, and a mark that lost its reason loses it. Run after a paint. */
export function haloPicked(desk: Element): void {
  desk.querySelectorAll(`.${HALO}`).forEach((halo) => {
    const mark = halo.parentElement;
    if (mark && !wantsHalo(mark) && (mark.matches(".is-selected") || !mark.matches(":hover"))) dropHalo(mark);
  });
  if (!desk.querySelector("[data-selection-box]")) return;
  desk.querySelectorAll(".shape-mark.is-selected").forEach(addHalo);
}

/** The mark under the mouse wears the halo while Select is the tool. A Text box or Callout is its line and its words: either lights both. */
export function bindHoverHalo(desk: HTMLElement): void {
  let over: string | null = null;
  const parts = (id: string): Element[] => [...desk.querySelectorAll(`.shape-mark[data-shape-id="${CSS.escape(id)}"], [data-text-shape="${CSS.escape(id)}"]`)];
  const leave = (): void => {
    for (const part of over ? parts(over) : []) {
      if (!part.matches(".shape-mark")) part.classList.remove("is-hovered");
      else if (!wantsHalo(part)) dropHalo(part);
    }
    over = null;
  };
  desk.addEventListener("pointerover", (event) => {
    const under = event.pointerType === "touch" || desk.dataset.tool !== "select" || event.buttons !== 0 ? null : (event.target as Element).closest<HTMLElement>(".shape-mark, [data-text-shape]");
    const id = under?.dataset.shapeId ?? under?.dataset.textShape ?? null;
    if (id === over) return;
    leave();
    if (!id || under?.matches(".is-selected")) return;
    over = id;
    for (const part of parts(id)) {
      if (part.matches(".shape-mark")) addHalo(part);
      else part.classList.add("is-hovered");
    }
  });
  desk.addEventListener("pointerleave", leave);
}
