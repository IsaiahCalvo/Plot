/**
 * One Page at a time, a wheel past the Page's end turns to the next one, as
 * Survey's Page by page does (PdfjsViewerContainer.jsx, KAL-712). While the
 * Page can still scroll that way the wheel scrolls it. One notch turns one
 * Page; a touchpad swipe turns one, and its coasting tail turns nothing.
 */
export type WheelPage = { lockUntil: number; swept: number };

export function createWheelPage(): WheelPage {
  return { lockUntil: 0, swept: 0 };
}

export type WheelStep = {
  /** Down the Page in px; up is negative. */
  readonly dy: number;
  readonly dx: number;
  /** Sent in pixels, as a touchpad does, not in lines. */
  readonly pixels: boolean;
  readonly at: number;
  /** How much of the Page is still out of sight that way, in px. */
  readonly hidden: number;
  /** There is a Page that way. */
  readonly more: boolean;
};

/** "scroll" leaves the wheel to the Page, "hold" swallows it, "turn" goes to the next Page. */
export function wheelPage(state: WheelPage, step: WheelStep): "scroll" | "hold" | "turn" {
  if (step.dy === 0 || Math.abs(step.dx) > Math.abs(step.dy)) return "scroll";
  const touchpad = step.pixels && Math.abs(step.dy) < 50;
  // The tail of the swipe that turned the Page comes in over the new one.
  if (step.at < state.lockUntil) {
    if (touchpad) state.lockUntil = step.at + 220;
    return "hold";
  }
  if (step.hidden > 1 || !step.more) {
    state.swept = 0;
    return "scroll";
  }
  state.swept = Math.sign(state.swept) === Math.sign(step.dy) ? state.swept + step.dy : step.dy;
  if (touchpad && Math.abs(state.swept) < 60) return "hold";
  state.swept = 0;
  state.lockUntil = step.at + (touchpad ? 220 : 120);
  return "turn";
}
