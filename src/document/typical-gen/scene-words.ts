import type { TypicalSpec } from "./types.ts";

/**
 * Words a Schneider scene draws for its own job's place, not its mount: Rock Center's P3 hangs on the hotel podium's
 * stone wall, under an outdoor panel (SE-011 Rev2, SEC-O03, page 97). An EDC swap of P3 hangs on any outside wall
 * (Del Campo's block wall, blind test 03 round 5, gap 10), so it reads as EDC's own outside details do: "Wall Mounted
 * - Exterior" (N4's family) and "Exterior Soffit" (N19). The wall says "Masonry Wall", the Wall Type the Camera
 * Schedule already reads from P3's stone wall (KAL-777). P3 itself, with no swapped part, keeps Schneider's words.
 */
const EDC_SCENE_WORDS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "rc-p3": { "Wall Mounted \u2013 Exterior (Podium)": "Wall Mounted - Exterior", "Stone Wall": "Masonry Wall", "Outdoor Panel": "Exterior Soffit" },
};

/** The new words for a scene's own words on an EDC swap (a Typical with swapped parts), or none. */
export function sceneWordsOf(spec: Pick<TypicalSpec, "scene" | "sceneSwap" | "sceneWords">): Readonly<Record<string, string>> | undefined {
  const edc = spec.scene && (spec.sceneSwap?.length ?? 0) > 0 ? EDC_SCENE_WORDS[spec.scene] : undefined;
  // A job's own words (camera-run-detail.ts) win: they are keyed by the scene's words, as the EDC words are.
  return spec.sceneWords ? { ...edc, ...spec.sceneWords } : edc;
}
