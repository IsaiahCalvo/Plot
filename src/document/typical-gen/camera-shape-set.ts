import { backBox, bracket, bullet, cornerWedge, dome, fisheye, multiSensor, pendantCap, recessedCan, sensorHead, wallArm } from "./camera-shapes.ts";
import type { SymbolAsset } from "./symbols/types.ts";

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
  vkCD63E: dome(`${VK}: CD63-E dome, Ø 6.10 in, H 4.39 in with mount plate`, 6.1, 4.39),
  vkCM42: dome(`${VK}: CM42 mini dome (size not published on the datasheet; drawn at the CD43's proportions, Ø 4.3 in)`, 4.3, 2.6),
  vkCF83E: fisheye(`${VK}: CF83-E fisheye, Ø 6.10 in, H 3.00 in with mount plate`, 6.1, 3.0),
  vkCB53E: bullet(`${VK}: CB53-E bullet, L 11.85 in, Ø 3.94 in`, 11.85, 3.94, 4.6),
  vkCH53E: multiSensor(`${VK}: CH53-E four-head multisensor, Ø 10.32 in, H 4.61 in with mount plate (three heads show in a side view)`, 10.32, 4.61, 3),
  vkCY53E: multiSensor(`${VK}: CY53-E two-camera multisensor, 9.96 x 5.63 in, H 4.53 in with mount plate`, 9.96, 4.53, 2),
  vkCM42Ssensor: sensorHead(`${VK}: CM42-S sensor unit, 1.43 x 1.87 x 1.58 in`, 1.43, 1.87),
  vkPend: pendantCap(`${VK_MNT} (ACC-MNT-PEND-1)`, 6.1, 3.2),
  vkArm: wallArm(`${VK_MNT} (ACC-MNT-ARM-1)`, 9.5, 3.2, 5.5),
  vkCorner: bracket(`${VK_MNT} (ACC-MNT-CORNER-1)`, 3.0, 7.0, "corner"),
  vkPole: bracket(`${VK_MNT} (ACC-MNT-POLE-1)`, 2.6, 8.0, "pole"),
  vkRec: recessedCan(`${VK_MNT} (ACC-MNT-REC-2)`, 6.5, 4.0, 8.3),
  vkHRec: recessedCan(`${VK_MNT} (ACC-MNT-HREC-1)`, 10.6, 4.4, 12.8),
  vkHPend: pendantCap(`${VK_MNT} (ACC-MNT-HPEND-1)`, 10.3, 3.6),
  vkSJBox: backBox(`${VK_MNT} (ACC-MNT-SJBOX-1)`, 5.0, 1.8),
  // i-PRO (EDC Sakura Elite Partner).
  iproS22500: dome(`${IPRO}: WV-S22500-V3L dome, Ø 129.5 x 102.5 mm`, 5.1, 4.04),
  iproS25500: dome(`${IPRO}: WV-S25500-V3LN dome, Ø 154 x 105 mm`, 6.06, 4.13),
  iproS35402: dome(`${IPRO}: WV-S35402-F2L compact dome, 109 W x 53 H mm`, 4.29, 2.09, 2.4),
  iproS15500: bullet(`${IPRO}: WV-S15500-V3LN bullet, Ø 133 x 383 mm`, 15.08, 5.24, 5.24),
  iproS4556: fisheye(`${IPRO}: WV-S4556L fisheye, Ø 154 x 60.3 mm with attachment plate`, 6.06, 2.37),
  iproS8544: multiSensor(`${IPRO}: WV-S8544L multi-sensor, Ø 300 x 90 mm with attachment plate`, 11.81, 3.54, 3),
  iproWallQWL: wallArm(`${IPRO}: WV-QWL500-W wall mount bracket (no dimension drawing read; drawn to the camera's size)`, 8.0, 2.8, 5.0),
  iproCornerQCN: bracket(`${IPRO}: WV-QCN500-W corner mount bracket (drawn to the camera's size)`, 3.0, 7.0, "corner"),
  iproPoleQPL: bracket(`${IPRO}: WV-QPL500-W pole mount bracket (drawn to the camera's size)`, 2.6, 8.0, "pole"),
  iproEmbedQEM: recessedCan(`${IPRO}: WV-QEM500-W embedded (recessed) bracket (drawn to the camera's size)`, 6.2, 3.8, 8.0),
  iproJbQJB: backBox(`${IPRO}: WV-QJB500-W junction box adapter (drawn to the camera's size)`, 6.0, 1.4),
  // Hanwha Vision.
  hwXNDC6083RV: dome(`${HW} XND-C6083RV datasheet: Ø 160 x 118 mm`, 6.3, 4.65),
  hwPNM9080VQ: multiSensor(`${HW} PNM-9080VQ: 12.4 in across, the size Schneider prints on 550 Madison SEC-O05; height from the same drawing`, 12.4, 4.6, 3),
  hwPNM7000VD: multiSensor(`${HW} PNM-7000VD: 6.3 in across, the size Schneider prints on 550 Madison SEC-O04; height from the same drawing`, 6.3, 3.2, 2),
  hwCapSBP329HM: pendantCap(`${HW} SBP-329HM outdoor mounting cap (drawn to the camera's size)`, 8.6, 2.4),
  hwPendSBP300HM6: pendantCap(`${HW} SBP-300HM6 pendant kit (drawn to the camera's size)`, 5.0, 4.0),
  hwWallSBP300WM: wallArm(`${HW} SBP-300WM / WM1 wall mount (16.8 in reach as Schneider dimensions it on 550 Madison SEC-O04)`, 13.0, 3.6, 7.0),
  hwCornerSBP300KM: bracket(`${HW} SBP-300KM corner mount (drawn to the arm's size)`, 3.4, 9.0, "corner"),
  hwHangSBP167HMW: pendantCap(`${HW} SBP-167HMW hanging mount (drawn to the camera's size)`, 5.6, 3.6),
  // Axis parts not yet lifted from a dimension drawing.
  axisP1445LEstanding: bullet("Drawn from the AXIS P1445-LE dimension drawing (267 mm long, Ø 95 mm body, Ø 132 mm plate), standing on a surface", 10.0, 3.74, 5.18, "standing"),
  axisQ8414Wedge: cornerWedge("AXIS Q8414-LVS corner camera, 217 mm on each wall (from the dimension drawing), seen in the cab corner", 8.56),
  axisT91D61: wallArm("AXIS T91D61 wall mount (no dimension drawing read; drawn to the T91E61's size)", 6.3, 2.2, 4.7),
  axisTQ5001E: wallArm("AXIS TQ5001-E wall mount (no dimension drawing read; drawn to the P38 camera's size)", 9.0, 3.0, 6.5),
  axisT94B02M: backBox("AXIS T94B02M J-box/gang box plate (drawn to the M30 camera's size)", 4.3, 0.4),
  axisT94K01D: pendantCap("AXIS T94K01D pendant kit (drawn to the P32 camera's size)", 5.9, 2.4),
};
