/**
 * Which grips a selected Shape shows, Survey's two edit states
 * (SVGAnnotationLayer `editingAnnotationEditType`): a single click on a
 * polyline, polygon, Zone, Cloud or Callout shows a grip on every vertex; a
 * double-click on it swaps to the box, whose handles scale and turn it. The two
 * sets never show at once, so they never fight for a press.
 *
 * `picked` is the vertex a press last landed on, so Delete takes that vertex
 * instead of the whole Shape (draw.io).
 */

/** The one Shape whose grips were set by hand (a double-click) or held (a turn), and which set. */
let boxShape: { readonly id: string; readonly box: boolean } | null = null;
let picked: { shapeId: string; index: number } | null = null;

export function boxModeShape(): string | null {
  return boxShape?.box ? boxShape.id : null;
}

/**
 * Whether this Shape shows its box. `byDefault`: a turned Rectangle (kept as
 * four turned corners) starts on its box, as Survey's turned rectangle does;
 * a double-click swaps it to its corner grips.
 */
export function isBoxMode(shapeId: string, byDefault = false): boolean {
  return boxShape?.id === shapeId ? boxShape.box : byDefault;
}

export function toggleBoxMode(shapeId: string, byDefault = false): boolean {
  const box = !isBoxMode(shapeId, byDefault);
  boxShape = box === byDefault ? null : { id: shapeId, box };
  picked = null;
  return box;
}

/**
 * Keep this Shape on its box. A turned Rectangle comes back as a closed
 * Polyline, and without this its box handles (and the rotate handle in his
 * hand) would swap for vertex grips halfway through the turn. Survey keeps the
 * box after a turn too.
 */
export function holdBoxMode(shapeId: string): void {
  boxShape = { id: shapeId, box: true };
  picked = null;
}

export function pickedVertex(): { shapeId: string; index: number } | null {
  return picked;
}

export function pickVertex(next: { shapeId: string; index: number } | null): void {
  picked = next;
}

/** The selection changed: a box or a picked vertex on anything else lapses. */
export function syncGripState(selectedShapeIds: readonly string[]): void {
  const only = selectedShapeIds.length === 1 ? selectedShapeIds[0]! : null;
  if (boxShape !== null && boxShape.id !== only) {
    boxShape = null;
  }
  if (picked !== null && picked.shapeId !== only) {
    picked = null;
  }
}
