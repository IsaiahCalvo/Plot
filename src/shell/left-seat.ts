/**
 * A left panel whose inside is not drawn by the paint: Search text keeps one
 * live node with what you typed in it, so a repaint never empties the field.
 * `applyChromeState` runs these after each paint and each time a panel opens
 * or shuts, and the panel's owner puts its node back in its seat.
 */
const seaters = new Set<() => void>();

export function onLeftPanel(seat: () => void): void {
  seaters.add(seat);
}

export function seatLeftPanels(): void {
  for (const seat of seaters) seat();
}
