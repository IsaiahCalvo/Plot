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
