import type { Scene } from "./types.ts";
import { onArt } from "../art.ts";

/**
 * Every lifted Schneider scene, by id (<job>-<code>). The scenes themselves
 * are in all.ts, part of the drawing art (../art.ts): this record fills when
 * the art is here, at once in the desk, `plot` and the tests.
 */
export const SCENES: Record<string, Scene> = {};

onArt((art) => {
  for (const scene of art.scenes) SCENES[scene.id] = scene;
});

export function sceneById(id: string): Scene {
  const s = SCENES[id];
  if (!s) throw new Error(`No lifted scene "${id}"`);
  return s;
}
