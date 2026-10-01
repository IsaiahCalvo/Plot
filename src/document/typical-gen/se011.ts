import { pt } from "./geometry.ts";

/**
 * Spacing measured on Schneider's SE-011 wiring diagrams (SEC-L01 page 81,
 * SEC-O01 page 95) with PyMuPDF `get_drawings()` / `get_text("dict")`.
 * Values are paper inches, converted from the points in the comments.
 */
export const SE = {
  /** Terminal pitch on devices and the hinge strip: 6.75 pt. */
  pitch: pt(6.75),
  /** Device box side padding: pigtail devices 6.75 pt, screw-terminal devices 4.5 pt. */
  padLead: pt(6.75),
  padScrew: pt(4.5),
  /** Device box height: 54 pt. */
  deviceH: pt(54),
  /** Screw-terminal words end 5.74 pt under the box top; baseline 1.52 pt right of the pin. */
  termTextTop: pt(5.74),
  termTextDx: pt(1.52),
  /**
   * Printed terminal blocks (SEC-L07 G1, Bosch DS160): a 0.25 pt strip 3.38 to
   * 10.12 pt under the box top, half a pitch past the end terminals; terminal
   * centres 6.75 pt down; words (Calibri) from 11.08 pt down; two pitches
   * between blocks.
   */
  blockTop: pt(3.38),
  blockH: pt(6.75),
  blockPinY: pt(6.75),
  blockTextTop: pt(11.08),
  /** Device name: first baseline 7.51 pt under the box, 7.2 pt line pitch. */
  nameGap: pt(7.51),
  nameLine: pt(7.2),
  /** Box note ("When the door is open"): baseline 2.47 pt left of the box, 1.9 pt above its bottom. */
  noteDx: pt(2.47),
  noteDy: pt(1.9),
  /** Contacts without a coil in the box: plates 24.75 pt down, bus 45 pt down. */
  plateY: pt(24.75),
  busY: pt(45),
  /** Contacts beside a coil: plates 18 pt down, bus 31.5 pt; coil loops at 27 pt. */
  plateYCompact: pt(18),
  busYCompact: pt(31.5),
  coilY: pt(27),
  /** Plate gap 4.5 pt. */
  plateGap: pt(4.5),
  /** Captions under internals: "Lock" baseline 44.66 pt, "REX / Switch" 41.06 and 48.26 pt. */
  captionOne: pt(44.66),
  captionTwo: pt(41.06),

  // Vertical bands, measured from the junction box top (SEC-L01: JB top at 360 pt).
  /** Home run top 49.5 pt above the box; its words end 3.4 pt higher. */
  homeTop: pt(49.5),
  homeTextGap: pt(3.42),
  /** Home words: first line baseline 2.02 pt right of the cable, next lines 6 pt further. */
  homeTextDx: pt(2.02),
  homeLine: pt(6),
  /** Label box: 6.75 x 40.5 pt, 4.5 pt under the home run top, 4.5 pt above the box. */
  labelW: pt(6.75),
  labelH: pt(40.5),
  labelGap: pt(4.5),
  /** Cable label legend: last line 28.35 pt left of the first home run, bottom at the label box bottom. */
  legendDx: pt(28.35),
  legendLine: pt(6),
  /** Top code tag centre 6.75 pt into the box. */
  tagTop: pt(6.75),
  /** Breakout 85.5 pt into the box; fan 4.5 pt tall; colour words centred 18.1 pt under the breakout. */
  breakout: pt(85.5),
  fan: pt(4.5),
  colorBelow: pt(18.1),
  /**
   * Colour words at a breakout are centred 13.6 pt under the fan's end: in the
   * box (18.1 - 4.5), at a resistor assembly's breakout (Galaxy SEC-L03/L05)
   * and at the door position cable's (L3) fan to its device (SE-011 pages 81,
   * 83, 87). Other device fans centre theirs 15.8 pt down (`fanColor`).
   */
  breakWords: pt(13.6),
  /**
   * Galaxy B3 (page 127): a hinge cable that breaks out at the foot of the box,
   * 20.25 pt over the strip's pin dots, centres its words 8.5 pt under the fan.
   */
  breakWordsTight: pt(8.5),
  /** Unused conductors stop 40.5 pt under the breakout. */
  spare: pt(40.5),
  /** Box height 180 pt; left/right 11.25 pt beyond the outermost device or strip. */
  jbH: pt(180),
  jbPad: pt(11.25),
  /** Hinge strip: pin dots 18 pt under the box; rectangle 4.5 to 27 pt; lower dots 31.5 pt. */
  stripDots: pt(18),
  stripRectTop: pt(4.5),
  stripRectH: pt(22.5),
  stripSpan: pt(31.5),
  stripPad: pt(4.5),
  /**
   * A cable through the strip that is not the last one comes down 3.03 pt left
   * of its first pin, so its conductors slant into the strip (SEC-L01: L4's
   * line at 249.19 pt, its pins at 252.22 and 258.97 pt). The last cable drops straight.
   */
  stripLead: pt(3.03),
  /** Short names under the strip, centred 11 pt below the lower dots. */
  abbrBelow: pt(11),
  /** Strip bottom to the regroup: straight 18 pt, converge 4.5 pt. */
  regroupStraight: pt(18),
  /** Regroup tag stub (0.72 pt) 4.5 pt tall; fan below it 4.5 pt. */
  stub: pt(4.5),
  /** Fan top 256.5 pt under the box top (616.5 - 360). */
  fanTop: pt(256.5),
  /** Colour words under the fan centred 15.8 pt below its end; splice 31.5 pt below; device top 31.5 pt below that. */
  fanColor: pt(15.8),
  splice: pt(31.5),
  devGap: pt(31.5),
  /** Colour word baseline sits 1.53 pt right of the wire. */
  colorDx: pt(1.53),
  stubW: 0.72,
  stripW: 0.72,
} as const;
