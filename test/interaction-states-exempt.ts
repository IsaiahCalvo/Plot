/**
 * Clickable-looking classes the interaction-states guard leaves alone, each
 * with its reason. Paper is not chrome: a hit area on the Sheet shows its
 * state on the drawing (a highlight, a handle), never as a hover or pressed
 * fill. Add a class here only with a reason of that kind.
 */
const PAPER = "on the paper or a canvas: its state is drawn on the drawing, not as a fill";
const FIELD = "a text field or its row: it takes the text cursor, and a press puts the caret in";

export const EXEMPT: Record<string, string> = {
  desk: PAPER,
  "device-label": PAPER,
  "device-mark": PAPER,
  "ds-hit": PAPER,
  "ds-box-hit": PAPER,
  "dxp-stage": PAPER,
  "enlarged-plan": PAPER,
  "match-line-hit": PAPER,
  minimap: PAPER,
  "opening-hit": PAPER,
  "pathway-grip": PAPER,
  "shape-mark": PAPER,
  "shape-text": PAPER,
  "space-pan": PAPER,
  "tb-expand": PAPER,
  "te-hit": PAPER,
  "te-stage": PAPER,
  "view-cone-handle": PAPER,
  "wpt-box": PAPER,
  "cp-alpha": "a colour slider: the colour is the user's, so nothing is painted over it",
  "sr-file": "the see-through file box over a label; the label shows the states",
  "home-toast": "a note: a click only puts it away, and it holds still under the pointer, as Survey's (KAL-988)",
  "nl-row": FIELD,
};
