/**
 * W4 owns this file. It is the one switch that decides whether entering Title
 * block mode moves the camera.
 *
 * Version 1 flew the camera to a rotated box around the strip on the way in and
 * re-fit the whole Sheet on the way out, which is AUDIT TB-2 and TB-3 and what
 * §6.2 of `docs/ui/design-spec-v2.md` forbids: "the camera does not move. No
 * refit on entry, no refit on exit."
 *
 * The desk (W2) reads this before it fits. W4 flips the return to `hold` and the
 * refit is gone, without editing `src/sheet/desk.ts`.
 *
 * It is flipped. Entering and leaving Title block mode now holds zoom,
 * `scrollLeft` and `scrollTop` exactly where the reader left them.
 */
export type TitleBlockCameraPolicy = "fit-strip" | "hold";

export function titleBlockCameraPolicy(): TitleBlockCameraPolicy {
  return "hold";
}
