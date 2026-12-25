import type { PartKind } from "../typical-gen/types.ts";

/** Usual draw at 12 VDC, mA, for a part with no `drawMa`. */
export const ESTIMATE_MA: Partial<Record<PartKind, number>> = {
  cardReader: 150,
  rex: 65,
  strike: 450,
  lock: 300,
  maglock: 500,
  exitDevice: 900,
  intercom: 300,
  pushButton: 0,
};
