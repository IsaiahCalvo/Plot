/**
 * Keep a picked view's card on the paper (UI audit 26). The paper clips what
 * runs past its edge, so a card under a view near the paper's foot (on a phone,
 * any view) showed Lock, Pan, Layers and Delete cut in half. A card that would
 * run off the foot opens above the view; with no room there either, it slides
 * up until its foot is on the paper, as a menu does at a window's edge.
 */

const EDGE_PX = 8;
/** The least room worth opening the Layers list into: a few rows. */
const LIST_PX = 120;
/** The Layers button's top, up from the card's foot: the list stands on it. */
const LIST_FROM_PX = 40;

export function fitViewCard(card: HTMLElement): void {
  card.classList.remove("is-above", "is-over-bars", "is-list-up");
  card.style.removeProperty("--card-lift");
  card.style.removeProperty("--list-room");
  const paper = card.closest<HTMLElement>(".paper");
  const frame = card.parentElement;
  if (!paper || !frame || frame.offsetHeight === 0) return;
  const p = paper.getBoundingClientRect();
  const r = card.getBoundingClientRect();
  if (r.height === 0 || r.bottom <= p.bottom - EDGE_PX) return;
  const f = frame.getBoundingClientRect();
  // Screen px per paper px. Above the view the card keeps 12 screen px clear of its grips.
  const scale = f.height / frame.offsetHeight;
  if (f.top - 12 - r.height >= p.top + EDGE_PX) {
    card.classList.add("is-above");
    // The Layers list opens up too, off the view: under the card, the view's handles sat over its rows.
    const room = f.top - 12 - p.top - EDGE_PX - r.height + LIST_FROM_PX;
    if (room >= LIST_PX) {
      card.classList.add("is-list-up");
      card.style.setProperty("--list-room", `${Math.floor(room)}px`);
    }
    return;
  }
  const lift = Math.min(r.bottom - (p.bottom - EDGE_PX), r.top - (p.top + EDGE_PX));
  if (lift <= 0) return;
  // Its foot now sits on the paper's edge, so the Layers list opens upward.
  card.classList.add("is-over-bars");
  card.style.setProperty("--card-lift", `${lift / scale}px`);
}

/** A wheel or pinch zoom resizes the paper with no repaint: fit the open card again once it rests. */
let listening = false;
export function fitViewCardsOnZoom(): void {
  if (listening || typeof document === "undefined") return;
  listening = true;
  document.addEventListener(
    "plot-zoomed",
    () => {
      for (const card of document.querySelectorAll<HTMLElement>("[data-enlarged-card]")) fitViewCard(card);
    },
    true,
  );
}
