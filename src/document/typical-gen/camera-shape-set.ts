import { backBox, bracket, bullet, cornerWedge, dome, fisheye, illuminator, multiSensor, onWall, pendantCap, poleMount, ptz, recessedCan, sensorHead, mountArt, sideArt, wallArm, xlArm } from "./camera-shapes.ts";
import { VERKADA_MOUNT_ART } from "./symbols/verkada-mount-art.ts";
import { VERKADA_AE_MOUNT_ART as AE_MNT } from "./symbols/verkada-ae-mount-art.ts";
import { VERKADA_SIDE_ART } from "./symbols/verkada-side-art.ts";
import { VERKADA_CB63TE_SIDE } from "./symbols/verkada-cb63-art.ts";
import type { PathSeg, SymbolAsset, SymbolPrim } from "./symbols/types.ts";
import CH53 from "./symbols/products/verkada/multi-ch53.ts";
import CY53 from "./symbols/products/verkada/dual-cy53.ts";
import CF83 from "./symbols/products/verkada/fisheye-cf83.ts";
import CP63 from "./symbols/products/verkada/ptz-cp63.ts";

/** Verkada's A&E view (a stencil view, base up as mounted) for sideArt: `h` tall, `d` across or its own proportions. */
function ae(view: { size: [number, number]; prims: SymbolPrim[] } | undefined, h: number, d?: number): [SymbolPrim[], number, number] {
  if (!view) throw new Error("Verkada A&E stencil view missing");
  return [view.prims, d ?? (view.size[0] * h) / view.size[1], h];
}

/**
 * A stencil view less the two full-height rules its sheet draws at the view's
 * outer edges (the CY53-E A&E end view carries them from the drawing's frame,
 * past the housing's bottom): each is a lone move and line, and both go.
 */
function dropSideRules(view: { size: [number, number]; prims: SymbolPrim[] }): { size: [number, number]; prims: SymbolPrim[] } {
  const [w, h] = view.size;
  const edge = (x: number) => Math.abs(x) < 0.01 || Math.abs(x - w) < 0.01;
  const prims = view.prims.map((p) => {
    const segs: PathSeg[] = [];
    for (const s of p.segs) {
      const prev = segs[segs.length - 1];
      if (s[0] === "L" && prev?.[0] === "M" && edge(prev[1]) && Math.abs(s[1] - prev[1]) < 0.01 && Math.abs(s[2] - prev[2]) > h / 2) segs.pop();
      else segs.push(s);
    }
    return { ...p, segs };
  });
  return { size: view.size, prims };
}

/**
 * Line art for the products whose maker publishes no vector dimension drawing
 * we can lift (camera-shapes.ts draws them from the published size). Each
 * source line says where the size comes from. Axis parts with a public
 * dimension-drawing PDF are lifted instead (symbols/camera-art.ts).
 */

const VK = "Verkada datasheet (docs.verkada.com), read 2026-10-01";
const VK_MNT = "Verkada names this mount on the camera datasheet but publishes no dimension drawing; drawn to the camera's size";
const IPRO = "i-PRO product page (i-pro.com), read 2026-09-30";
const HW = "Hanwha Vision";

export const CAMERA_SHAPES: Record<string, SymbolAsset> = {
  // Verkada (EDC Diamond Partner).
  vkCD43: dome(`${VK}: CD43 dome, Ø 6.10 in, H 4.29 in with mount plate`, 6.1, 4.29),
  vkCD43E: dome(`${VK}: CD43-E outdoor dome, Ø 6.10 in, H 4.39 in with mount plate (CD43-E datasheet p.3)`, 6.1, 4.39),
  // On ACC-MNT-LBRAC-1 the camera goes on without its mount plate (LBRAC-1 install guide p.5): H 4.11 in (CD43-E datasheet p.3).
  vkCD43Ebare: dome(`${VK}: CD43-E outdoor dome without its mount plate, Ø 6.10 in, H 4.11 in (CD43-E datasheet p.3)`, 6.1, 4.11),
  vkCD63Ebare: dome(`${VK}: CD63-E outdoor dome without its mount plate, Ø 6.10 in, H 4.11 in (the CD43-E's housing: CD43-E datasheet p.3)`, 6.1, 4.11),
  // CY53-E end on, turned onto a wall box: 5.63 in across, 4.53 in out with the box's mounting ring in place of the plate.
  vkCY53Ewall: onWall(sideArt(`${VK}: CY53-E two-camera multisensor end view, W 5.63 in, H 4.53 in (CY53-E datasheet p.3); Verkada's A&E end view (vector, 1:2), turned onto the wall`, ...ae(dropSideRules(CY53.views.end!), 4.53, 5.63))),
  vkCD63E: dome(`${VK}: CD63-E dome, Ø 6.10 in, H 4.39 in with mount plate`, 6.1, 4.39),
  vkCM42: dome(`${VK}: CM42 mini dome, Ø 4.90 in, H 2.80 in (CM42 datasheet drawing)`, 4.9, 2.8),
  vkCF83E: sideArt(`${VK}: CF83-E fisheye, Ø 6.10 in, H 3.00 in with mount plate; Verkada's A&E side view (vector, 1:4)`, ...ae(CF83.views.side, 3.0, 6.1)),
  vkCB53E: bullet(`${VK}: CB53-E bullet, L 11.85 in, Ø 3.94 in`, 11.85, 3.94, 4.6),
  // No CH52-E or CB62-E drawing is published: each is drawn as its sibling at its own size (datasheets, read 2026-11-03).
  vkCH52E: sideArt(`${VK}: CH52-E four-head multisensor, Ø 10.82 in, H 4.65 in with mount plate (datasheet); the CH53-E's A&E side view at the CH52-E's size`, ...ae(CH53.views.side, 4.65, 10.82)),
  vkCM41E: dome(`${VK}: CM41-E outdoor mini dome, Ø 4.78 in, H 2.83 in (CM41-E page, read 2026-11-03)`, 4.78, 2.83),
  vkCB62E: bullet(`${VK}: CB62-E bullet, L 10.00 in, Ø 3.35 in (CB62-E datasheet)`, 10.0, 3.35, 3.9),
  vkCH53E: sideArt(`${VK}: CH53-E four-head multisensor, Ø 10.32 in, H 4.61 in with mount plate; Verkada's A&E side view (vector, 2:3)`, ...ae(CH53.views.side, 4.61, 10.32)),
  vkCY53E: sideArt(`${VK}: CY53-E two-camera multisensor, 9.96 x 5.63 in, H 4.53 in with mount plate; Verkada's own side-view line drawing`, VERKADA_SIDE_ART.cy53, 9.96, 4.53),
  // Verkada's own side view: the built-in visor is the body's top line and slanted front, not a loose line (edc-library-reaudit, Q3).
  vkCB63TE: mountArt(`${VK}: CB63-TE telephoto bullet, L 11.85 in, Ø 3.94 in, Verkada's side view with its built-in visor (CB63-TE datasheet p.3)`, { prims: VERKADA_CB63TE_SIDE, anchors: { lens: [0, 11.74] } }),
  // The A&E sheet draws the housing 9.54 in across where the datasheet prints Ø 10.08 (its widest point): the art keeps its own proportions at the published 13.23 in.
  vkCP63E: sideArt(`${VK}: CP63-E PTZ, H 13.23 in without its pendant cap, 15.98 in with it (CP63-E datasheet p.3); Verkada's A&E front view from CP63E.dxf (1:2)`, ...ae(CP63.views.front, 13.23)),
  vkCP63Cap: pendantCap(`${VK}: CP63-E pendant cap, included with the camera; 2.75 in tall (15.98 in with the cap less 13.23 in without, datasheet p.3); width not published, drawn at 6.0 in`, 6.0, 2.75),
  vkXLArm: xlArm("Verkada ACC-MNT-XLARM-1 side view, traced from Verkada's dimension drawing (accessories catalog p.13): 215.9 mm reach, 183.4 mm plate; 1.5 in NPT hub for the pendant cap (XLARM install guide p.5)"),
  vkCM42Ssensor: sensorHead(`${VK}: CM42-S sensor unit, 1.43 x 1.87 x 1.58 in`, 1.43, 1.87),
  // Verkada accessories catalog (docs.verkada.com/docs/accessories-overview.pdf), read 2026-10-02.
  // Verkada's A&E mechanical drawings (Cameras_Accessories_AutoCad.zip), vector, at the scale each sheet prints (extract-verkada-ae-mounts.py).
  vkPend: mountArt("Verkada ACC-MNT-PEND-1 A&E drawing (1:2): Ø 155 mm, 36.4 mm tall with its male 1.5 in NPT neck", AE_MNT.pend),
  // No ACC-MNT-8 drawing is published as vectors: it is drawn with its successor's A&E view, the same Ø 155 mm cap (ACC-MNT-8 sheet, read 2026-11-10).
  vkMnt8: mountArt("Verkada ACC-MNT-8 pendant cap, Ø 155 x 35 mm (ACC-MNT-8 sheet); drawn with the ACC-MNT-PEND-1 A&E view, the same size cap", AE_MNT.pend),
  vkUPend: mountArt("Verkada ACC-MNT-UPEND-1 umbrella pendant cap, A&E drawing (1:2): Ø 171.9 mm, 67.4 mm tall with its male 1.5 in NPT neck", AE_MNT.upend),
  vkYPend: pendantCap("Verkada ACC-MNT-YPEND-1 side view (accessories catalog p.23): 254 x 140 mm, 1.4 in body under a 0.43 in male 1.5 in NPT neck", 10.0, 1.83, 1.9),
  vkArm: wallArm("Verkada ACC-MNT-ARM-1 side view (accessories catalog p.6): 235 mm reach, 128 mm plate, 1.5 in female NPT down at the arm's end", 9.25, 3.2, 5.04),
  vkCorner: mountArt("Verkada ACC-MNT-CORNER-1 side view, A&E drawing (1:4): face plate 190 mm tall, 200.8 mm out from the corner", AE_MNT.corner),
  vkPole: poleMount("Verkada ACC-MNT-POLE-1 side view, traced from Verkada's dimension drawing (accessories catalog p.15): 195 x 79.9 mm"),
  vkRec: mountArt("Verkada ACC-MNT-REC-2 recessed mount, A&E drawing (1:2): Ø 211.9 mm trim, 93.7 mm deep", AE_MNT.rec),
  vkHRec: recessedCan(`${VK_MNT} (ACC-MNT-HREC-1)`, 10.6, 4.4, 12.8),
  vkHPend: mountArt("Verkada ACC-MNT-HPEND-1 side view (accessories catalog p.24): Ø 262 x 53 mm, male 1.5 in NPT on top for the arm (HPEND-1 install guide p.8)", VERKADA_MOUNT_ART.hpend),
  vkYJBox: mountArt("Verkada ACC-MNT-YJBOX-1 end view (accessories catalog p.22): 142 mm tall, 2.6 in off the wall with its stand-up, the camera face 1.8 in off the wall", VERKADA_MOUNT_ART.yjbox),
  vkSJBox: mountArt("Verkada ACC-MNT-SJBOX-1 square junction box, A&E drawing (1:1): 128 mm square, 40 mm deep, four 3/4 in NPT entries", AE_MNT.sjbox),
  vkMRec: mountArt("Verkada ACC-MNT-MREC-1 mini recessed mount, A&E drawing (1:2): Ø 149.3 mm trim, 150.3 mm with the CM42 dome, which Plot draws on its own", AE_MNT.mrec),
  vkMPend: mountArt("Verkada ACC-MNT-MPEND-1 mini pendant cap, section from Verkada's 2023 drawing: Ø 125 mm, 30 mm tall, male 1.5 in NPT neck, female 3/4 in NPT", AE_MNT.mpend),
  vkMJBox: mountArt("Verkada ACC-MNT-MJBOX-1 mini junction box, plastic cover side view from Verkada's 2023 drawing: 128 mm square, 8 mm deep over a 7 mm metal plate", AE_MNT.mjbox),
  vkLBrac: mountArt("Verkada ACC-MNT-LBRAC-1 L-bracket, A&E drawing (1:2): 190.3 mm reach, 128 mm wall plate", AE_MNT.lbrac),
  vkAngle: mountArt("Verkada ACC-MNT-ANGLE-1 angle mount, A&E drawing (1:2): Ø 155 mm base, 81.2 mm at its tall side, two 3/4 in NPT entries", AE_MNT.angle),
  vkClip: mountArt("Verkada ACC-MNT-CLIP-1 ceiling tile clip, closed, A&E drawing (1:1): 103 mm long, 13.2 mm tall", AE_MNT.clip),
  vkCJBox: mountArt("Verkada ACC-MNT-CJBOX-1 circle junction box, A&E drawing (1:1): Ø 155 mm, 44.7 mm deep, four 3/4 in NPT entries", AE_MNT.cjbox),
  // i-PRO (EDC Sakura Elite Partner).
  iproS22500: dome(`${IPRO}: WV-S22500-V3L dome, Ø 129.5 x 102.5 mm`, 5.1, 4.04),
  iproS25500: dome(`${IPRO}: WV-S25500-V3LN dome, Ø 154 x 105 mm`, 6.06, 4.13),
  iproS35402: dome(`${IPRO}: WV-S35402-F2L compact dome, 109 W x 53 H mm`, 4.29, 2.09, 2.4),
  iproS15500: bullet(`${IPRO}: WV-S15500-V3LN bullet, Ø 133 x 383 mm`, 15.08, 5.24, 5.24),
  iproS4556: fisheye(`${IPRO}: WV-S4556L fisheye, Ø 154 x 60.3 mm with attachment plate`, 6.06, 2.37),
  iproS8544: multiSensor(`${IPRO}: WV-S8544L multi-sensor, Ø 300 x 90 mm with attachment plate`, 11.81, 3.54, 3),
  iproS4176A: fisheye(`${IPRO}: WV-S4176A indoor fisheye, Ø 150 x 49.5 mm`, 5.91, 1.95),
  iproS22500F: dome(`${IPRO}: WV-S22500-F3L dome, Ø 129.5 x 102.5 mm`, 5.1, 4.04),
  iproS8543: multiSensor(`${IPRO}: WV-S8543 multi-sensor, Ø 300 x 90 mm with attachment plate`, 11.81, 3.54, 3),
  iproWallQWL501: wallArm(`${IPRO}: WV-QWL501-W wall mount bracket (no dimension drawing read; drawn to the camera's size)`, 8.0, 2.8, 5.0),
  iproShroudQSR503: pendantCap(`${IPRO}: WV-QSR503-W 4-screw shroud mount bracket (no dimension drawing read; drawn to the camera's size)`, 11.81, 2.0),
  iproWallQWL: wallArm(`${IPRO}: WV-QWL500-W wall mount bracket (no dimension drawing read; drawn to the camera's size)`, 8.0, 2.8, 5.0),
  iproCornerQCN: bracket(`${IPRO}: WV-QCN500-W corner mount bracket (drawn to the camera's size)`, 3.0, 7.0, "corner"),
  iproPoleQPL: bracket(`${IPRO}: WV-QPL500-W pole mount bracket (drawn to the camera's size)`, 2.6, 8.0, "pole"),
  iproEmbedQEM: recessedCan(`${IPRO}: WV-QEM500-W embedded (recessed) bracket (drawn to the camera's size)`, 6.2, 3.8, 8.0),
  iproJbQJB: backBox(`${IPRO}: WV-QJB500-W junction box adapter (drawn to the camera's size)`, 6.0, 1.4),
  iproBaseQJB502A: backBox(`${IPRO}: WV-QJB502A-W base bracket, ø127 x 56.5 mm (installation guide PGQP3711XA)`, 5.0, 2.22),
  iproBaseQJB501: backBox(`${IPRO}: WV-QJB501-W base bracket (no dimension drawing read; drawn to the camera's size)`, 6.06, 1.4),
  // Hanwha Vision.
  hwXNDC6083RV: dome(`${HW} XND-C6083RV datasheet: Ø 160 x 118 mm`, 6.3, 4.65),
  hwPNM9080VQ: sideArt(`${HW} PNM-9080VQ: 12.4 in across, the size Schneider prints on 550 Madison SEC-O05; height from the same drawing. Drawn with Verkada's CH53-E side view (same look), fitted to that size`, VERKADA_SIDE_ART.ch53, 12.4, 4.6),
  hwPNM7000VD: sideArt(`${HW} PNM-7000VD: 6.3 in across, the size Schneider prints on 550 Madison SEC-O04; height from the same drawing. Drawn with Verkada's CY53-E two-lens side view, fitted to that size`, VERKADA_SIDE_ART.cy53, 6.3, 3.2),
  hwCapSBP329HM: mountArt(`${HW} SBP-329HM outdoor mounting cap, drawn with Verkada's ACC-MNT-HPEND-1 cap side view (accessories catalog p. 24) at the PNM-9080VQ's size`, VERKADA_MOUNT_ART.hpend, 12.4 / 10.32),
  hwPendSBP300HM6: mountArt(`${HW} SBP-300HM6 pendant kit, drawn with Verkada's ACC-MNT-YPEND-1 cap side view (accessories catalog p. 23) at the PNM-7000VD's size`, VERKADA_MOUNT_ART.ypend, 6.3 / 9.96),
  hwWallSBP300WM: mountArt(`${HW} SBP-300WM / WM1 wall mount, drawn with Verkada's ACC-MNT-ARM-1 side view (accessories catalog p. 6) at 13 in reach`, VERKADA_MOUNT_ART.arm, 13.0 / 9.252),
  hwCornerSBP300KM: bracket(`${HW} SBP-300KM corner mount (drawn to the arm's size)`, 3.4, 9.0, "corner"),
  hwHangSBP167HMW: pendantCap(`${HW} SBP-167HMW hanging mount (drawn to the camera's size)`, 5.6, 3.6),
  // Axis parts not yet lifted from a dimension drawing.
  axisP1445LEstanding: bullet("Drawn from the AXIS P1445-LE dimension drawing (267 mm long, Ø 95 mm body, Ø 132 mm plate), standing on a surface", 10.0, 3.74, 5.18, "standing"),
  axisQ8414Wedge: cornerWedge("AXIS Q8414-LVS corner camera, 217 mm on each wall (from the dimension drawing), seen in the cab corner", 8.56),
  axisT91D61: wallArm("AXIS T91D61 wall mount (no dimension drawing read; drawn to the T91E61's size)", 6.3, 2.2, 4.7),
  axisTQ5001E: wallArm("AXIS TQ5001-E wall mount (no dimension drawing read; drawn to the P38 camera's size)", 9.0, 3.0, 6.5),
  axisT94B02M: backBox("AXIS T94B02M J-box/gang box plate (drawn to the M30 camera's size)", 4.3, 0.4),
  axisT94K01D: pendantCap("AXIS T94K01D pendant kit (drawn to the P32 camera's size)", 5.9, 2.4),
  // AXIS T90D20 PoE IR-LED: 100 x 135 x 66 mm (Axis datasheet T10116709 M3.3, read 2026-12-08), drawn 135 mm across.
  axisT90D20: illuminator("AXIS T90D20 PoE IR-LED illuminator, 100 x 135 x 66 mm (Axis datasheet T10116709)", 5.31, 3.94),
};
