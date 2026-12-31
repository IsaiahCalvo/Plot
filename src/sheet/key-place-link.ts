/**
 * What the Library and the keys' placing (key-place.ts) share. It stands alone so that the Library,
 * which the command line reads too, does not bring the desk and its PDF reader with it.
 */

/** A Library symbol's id among the Blocks' ids. */
export const SYMBOL = "symbol:";

export type KeyPending = {
  blockId: string;
  art: string;
  name: string;
  /** A Library symbol shows at the size it lands, and turned as R left it. A Block shows its tile's symbol. */
  shown?: { widthPx: number; heightPx: number; turn: string };
};

/** `sync` draws the keys' cross where it stands. `stop` tells it Esc was pressed, so the keys go back to the card. */
export const keyPlace = { sync: (): void => {}, stop: (): void => {} };
