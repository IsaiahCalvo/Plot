import { reducedMotion } from "./dialog-fade.ts";
import { motionMs } from "./motion-time.ts";
import { muteFoldScroll } from "./scroll-area.ts";

/**
 * The fold in fold.css glides between shut and open on its own. A fold whose
 * open height changes (a long Template group showing six tiles or all of them)
 * glides here instead: its one grid row eases from the height it had to the
 * one it gets, in pixels, on --motion-collapse, then goes back to `1fr`.
 * Only `grid-template-rows` moves; nothing writes a height.
 */
export function glideFoldRows(fold: HTMLElement, from: number, to: number, opening: boolean, done?: () => void): void {
  // A second press mid-glide starts from where the row is now; the first one's ending is run first.
  running.get(fold)?.();
  const ms = reducedMotion() ? 0 : motionMs("--motion-collapse");
  if (ms === 0 || Math.abs(from - to) < 1) {
    done?.();
    return;
  }
  muteFoldScroll(fold, ms);
  // The start is set with no transition: from 1fr it would start a discrete
  // one, and the glide to `to` that follows would then flip, not ease.
  fold.style.transition = "none";
  fold.style.gridTemplateRows = `${from}px`;
  void fold.offsetHeight;
  fold.style.removeProperty("transition");
  fold.style.transitionTimingFunction = opening ? "var(--ease-out)" : "var(--ease-in)";
  fold.style.gridTemplateRows = `${to}px`;
  let over = false;
  const end = (): void => {
    if (over) return;
    over = true;
    running.delete(fold);
    // Back to 1fr at the same height, with no second transition.
    fold.style.transition = "none";
    fold.style.removeProperty("grid-template-rows");
    fold.style.removeProperty("transition-timing-function");
    void fold.offsetHeight;
    fold.style.removeProperty("transition");
    done?.();
  };
  fold.addEventListener("transitionend", function onEnd(event) {
    if (event.target !== fold || event.propertyName !== "grid-template-rows") return;
    fold.removeEventListener("transitionend", onEnd);
    end();
  });
  window.setTimeout(end, ms + 80);
  running.set(fold, () => {
    if (over) return;
    over = true;
    running.delete(fold);
    done?.();
  });
}

const running = new WeakMap<HTMLElement, () => void>();

/**
 * The fold's top is scrolled up out of its panel. Shutting it then pulls the
 * panel's scroll back in one step at the end anyway, so a glide would only
 * sweep the rows past him first: it shuts at once instead. Read it before the
 * change, which may already pull the scroll back.
 */
export function foldTopScrolledAway(fold: HTMLElement): boolean {
  for (let at = fold.parentElement; at; at = at.parentElement) {
    if (at.scrollHeight <= at.clientHeight + 1 || !/(auto|scroll)/.test(getComputedStyle(at).overflowY)) continue;
    return fold.getBoundingClientRect().top < at.getBoundingClientRect().top - 1;
  }
  return false;
}

/** The fold's content height as it shows now, mid-glide too. */
export function foldShownHeight(fold: HTMLElement): number {
  const inner = fold.firstElementChild;
  return inner instanceof HTMLElement ? inner.getBoundingClientRect().height : 0;
}

/** The height the fold's content asks for: what its row eases to. */
export function foldContentHeight(fold: HTMLElement): number {
  const inner = fold.firstElementChild;
  return inner instanceof HTMLElement ? inner.scrollHeight : 0;
}
