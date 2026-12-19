import type { Scene } from "./types.ts";
import { SCENE_550_N1 } from "./550-n1.ts";
import { SCENE_550_N2 } from "./550-n2.ts";
import { SCENE_550_N3 } from "./550-n3.ts";
import { SCENE_550_N4 } from "./550-n4.ts";
import { SCENE_550_N5 } from "./550-n5.ts";
import { SCENE_550_N6 } from "./550-n6.ts";
import { SCENE_550_N7 } from "./550-n7.ts";
import { SCENE_550_O1 } from "./550-o1.ts";
import { SCENE_550_O2 } from "./550-o2.ts";
import { SCENE_550_O3 } from "./550-o3.ts";
import { SCENE_550_O4 } from "./550-o4.ts";
import { SCENE_550_P1 } from "./550-p1.ts";
import { SCENE_550_P2 } from "./550-p2.ts";
import { SCENE_550_Q1 } from "./550-q1.ts";
import { SCENE_550_Q2 } from "./550-q2.ts";
import { SCENE_550_Q3 } from "./550-q3.ts";
import { SCENE_550_R1 } from "./550-r1.ts";
import { SCENE_550_S1 } from "./550-s1.ts";
import { SCENE_550_E1 } from "./550-e1.ts";
import { SCENE_550_E2 } from "./550-e2.ts";

/**
 * 550 Madison's twenty camera columns (SEC-O01 to SEC-O07, pages 66-72), each
 * with its sheet's numbered "Notes:" column set to its right.
 */
export const SCENES_550: Scene[] = [
  SCENE_550_N1, SCENE_550_N2, SCENE_550_N3, SCENE_550_N4, SCENE_550_N5, SCENE_550_N6, SCENE_550_N7,
  SCENE_550_O1, SCENE_550_O2, SCENE_550_O3, SCENE_550_O4, SCENE_550_P1, SCENE_550_P2,
  SCENE_550_Q1, SCENE_550_Q2, SCENE_550_Q3, SCENE_550_R1, SCENE_550_S1, SCENE_550_E1, SCENE_550_E2,
];
