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
