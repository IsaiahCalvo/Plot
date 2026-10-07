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

let boxShape: string | null = null;
let picked: { shapeId: string; index: number } | null = null;

export function boxModeShape(): string | null {
  return boxShape;
}

export function isBoxMode(shapeId: string): boolean {
  return boxShape === shapeId;
}

export function toggleBoxMode(shapeId: string): boolean {
  boxShape = boxShape === shapeId ? null : shapeId;
  picked = null;
  return boxShape === shapeId;
}

/**
 * Keep this Shape on its box. A turned Rectangle comes back as a closed
 * Polyline, and without this its box handles (and the rotate handle in his
 * hand) would swap for vertex grips halfway through the turn. Survey keeps the
 * box after a turn too.
 */
export function holdBoxMode(shapeId: string): void {
  boxShape = shapeId;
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
  if (boxShape !== null && boxShape !== only) {
    boxShape = null;
  }
  if (picked !== null && picked.shapeId !== only) {
    picked = null;
  }
}
