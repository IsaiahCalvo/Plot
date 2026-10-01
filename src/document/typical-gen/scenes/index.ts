import type { Scene } from "./types.ts";
import { SCENE_RC_N1 } from "./rc-n1.ts";
import { SCENE_RC_N2 } from "./rc-n2.ts";
import { SCENE_RC_N3 } from "./rc-n3.ts";
import { SCENE_RC_P1 } from "./rc-p1.ts";
import { SCENE_RC_P2 } from "./rc-p2.ts";
import { SCENE_RC_P3 } from "./rc-p3.ts";
import { SCENE_RC_P4 } from "./rc-p4.ts";
import { SCENE_RC_Q1 } from "./rc-q1.ts";
import { SCENE_RC_Q2 } from "./rc-q2.ts";
import { SCENE_RC_O1 } from "./rc-o1.ts";
import { SCENE_RC_P5 } from "./rc-p5.ts";
import { SCENE_RC_R1 } from "./rc-r1.ts";
import { SCENE_COL_N1 } from "./col-n1.ts";
import { SCENE_COL_N2 } from "./col-n2.ts";
import { SCENE_COL_N3 } from "./col-n3.ts";
import { SCENE_COL_O1 } from "./col-o1.ts";
import { SCENE_COL_O2 } from "./col-o2.ts";
import { SCENES_550 } from "./index-550.ts";

/**
 * Every lifted Schneider scene, by id (<job>-<code>). Made by
 * scripts/typical-gen/lift-scene.py from scripts/typical-gen/scene-regions/*.json;
 * a new job adds its regions there, runs the lift, and imports its files here.
 */
export const SCENES: Record<string, Scene> = Object.fromEntries(
  [
    SCENE_RC_N1, SCENE_RC_N2, SCENE_RC_N3, SCENE_RC_P1, SCENE_RC_P2, SCENE_RC_P3, SCENE_RC_P4, SCENE_RC_Q1, SCENE_RC_Q2, SCENE_RC_O1, SCENE_RC_P5, SCENE_RC_R1,
    SCENE_COL_N1, SCENE_COL_N2, SCENE_COL_N3, SCENE_COL_O1, SCENE_COL_O2,
    ...SCENES_550,
  ].map((s) => [s.id, s]),
);

export function sceneById(id: string): Scene {
  const s = SCENES[id];
  if (!s) throw new Error(`No lifted scene "${id}"`);
  return s;
}
