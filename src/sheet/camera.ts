export const PX_PER_IN = 96;
export const MIN_ZOOM = 0.04;
export const MAX_ZOOM = 8;
export const ZOOM_STEP = 1.12;

export type ContentPoint = {
  readonly x: number;
  readonly y: number;
};

export type ScrollPoint = {
  readonly scrollLeft: number;
  readonly scrollTop: number;
};

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) {
    return 1;
  }
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function nextWheelZoom(zoom: number, deltaY: number): number {
  const direction = deltaY > 0 ? 1 / ZOOM_STEP : ZOOM_STEP;
  return clampZoom(zoom * direction);
}

/** One rung of the ladder: §7.5's `Ctrl +` / `Ctrl -` and the stepper buttons. */
export function stepZoom(zoom: number, direction: 1 | -1): number {
  return clampZoom(direction === 1 ? zoom * ZOOM_STEP : zoom / ZOOM_STEP);
}

/** The whole-number percentage W1's readout paints. 0.3948 reads as `39%`. */
export function zoomPercent(zoom: number): number {
  return Math.round(clampZoom(zoom) * 100);
}

/**
 * §7.3 — the graphite margin on all four sides of the paper. It is part of the
 * scrollable content, so the bars cover it and any corner of the sheet can be
 * brought to the centre of the desk.
 */
export function overscrollMargin(viewWidth: number, viewHeight: number): number {
  const half = 0.5 * Math.min(Math.max(0, viewWidth), Math.max(0, viewHeight));
  return Math.max(48, Math.round(half));
}

/** The scrollable extent of the desk at this zoom, margin included. */
export function contentExtent(input: {
  paperWidthIn: number;
  paperHeightIn: number;
  zoom: number;
  margin: number;
}): { width: number; height: number } {
  return {
    width: input.paperWidthIn * PX_PER_IN * input.zoom + input.margin * 2,
    height: input.paperHeightIn * PX_PER_IN * input.zoom + input.margin * 2,
  };
}

export function contentPointUnderPointer(input: {
  pointerX: number;
  pointerY: number;
  scrollLeft: number;
  scrollTop: number;
  originX: number;
  originY: number;
  zoom: number;
}): ContentPoint {
  return {
    x: (input.scrollLeft + input.pointerX - input.originX) / input.zoom,
    y: (input.scrollTop + input.pointerY - input.originY) / input.zoom,
  };
}

export function scrollToKeepContentPoint(input: {
  contentX: number;
  contentY: number;
  pointerX: number;
  pointerY: number;
  originX: number;
  originY: number;
  zoom: number;
}): ScrollPoint {
  return {
    scrollLeft: input.contentX * input.zoom + input.originX - input.pointerX,
    scrollTop: input.contentY * input.zoom + input.originY - input.pointerY,
  };
}

export function fitZoom(input: {
  contentWidth: number;
  contentHeight: number;
  viewWidth: number;
  viewHeight: number;
  padding?: number;
}): number {
  const padding = input.padding ?? 48;
  const availW = Math.max(80, input.viewWidth - padding);
  const availH = Math.max(80, input.viewHeight - padding);
  if (input.contentWidth <= 0 || input.contentHeight <= 0) {
    return 1;
  }
  return clampZoom(Math.min(availW / input.contentWidth, availH / input.contentHeight));
}

export function fillZoom(input: {
  contentHeight: number;
  viewHeight: number;
  padding?: number;
}): number {
  const padding = input.padding ?? 16;
  const availH = Math.max(80, input.viewHeight - padding);
  if (input.contentHeight <= 0) {
    return 1;
  }
  return clampZoom(availH / input.contentHeight);
}

/** §7.5's `Fit width` — the paper's width fills the desk, height is free. */
export function fitWidthZoom(input: { contentWidth: number; viewWidth: number; padding?: number }): number {
  const padding = input.padding ?? 48;
  const availW = Math.max(80, input.viewWidth - padding);
  if (input.contentWidth <= 0) {
    return 1;
  }
  return clampZoom(availW / input.contentWidth);
}

/**
 * §2.9 and §6.2 — bring a box into view by the *minimum* scroll. A box already
 * on screen does not move the camera at all, which is what makes entering a
 * mode free of visual shift.
 */
export function revealScroll(input: {
  boxLeft: number;
  boxTop: number;
  boxWidth: number;
  boxHeight: number;
  scrollLeft: number;
  scrollTop: number;
  viewWidth: number;
  viewHeight: number;
  padding?: number;
}): ScrollPoint {
  const pad = input.padding ?? 0;
  return {
    scrollLeft: revealAxis(input.boxLeft, input.boxWidth, input.scrollLeft, input.viewWidth, pad),
    scrollTop: revealAxis(input.boxTop, input.boxHeight, input.scrollTop, input.viewHeight, pad),
  };
}

function revealAxis(boxStart: number, boxSize: number, offset: number, view: number, pad: number): number {
  const near = boxStart - pad;
  const far = boxStart + boxSize + pad;
  if (near < offset) {
    return near;
  }
  if (far > offset + view) {
    // Prefer showing the near edge when the box is taller or wider than the view.
    return boxSize + pad * 2 > view ? near : far - view;
  }
  return offset;
}

/** `12'-4"`. Feet and inches to the nearest inch, the way a plan is dimensioned. */
export function formatFeetInches(worldInches: number): string {
  const sign = worldInches < 0 ? "-" : "";
  const total = Math.round(Math.abs(worldInches));
  const feet = Math.floor(total / 12);
  const inches = total % 12;
  return `${sign}${feet}'-${inches}"`;
}

/**
 * §2.7's cursor readout. With a Drawing Scale it is real-world feet and inches.
 * Without one the only true thing to say is the position on the paper, so it
 * says that and labels it. `null` means the pointer is off the sheet.
 */
export function cursorReadout(input: {
  xIn: number;
  yIn: number;
  paperInPerWorldIn: number | null;
}): string {
  if (input.paperInPerWorldIn && input.paperInPerWorldIn > 0) {
    const x = formatFeetInches(input.xIn / input.paperInPerWorldIn);
    const y = formatFeetInches(input.yIn / input.paperInPerWorldIn);
    return `x ${x} y ${y}`;
  }
  return `x ${input.xIn.toFixed(2)}" y ${input.yIn.toFixed(2)}" paper`;
}

export function centerScroll(input: {
  contentWidth: number;
  contentHeight: number;
  viewWidth: number;
  viewHeight: number;
  originX: number;
  originY: number;
}): ScrollPoint {
  return {
    scrollLeft: input.originX - (input.viewWidth - input.contentWidth) / 2,
    scrollTop: input.originY - (input.viewHeight - input.contentHeight) / 2,
  };
}
