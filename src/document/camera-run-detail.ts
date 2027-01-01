import { isWork } from "./device-status.ts";
import type { Device } from "./device.ts";
import { homeClosetOf } from "./links/index.ts";
import { sceneById } from "./typical-gen/scenes/index.ts";
import type { CableSpec, TypicalSpec } from "./typical-gen/types.ts";
import type { Typical } from "./typicals.ts";
import { homeRunsOf } from "./wall-fields/closets.ts";
import { wallFieldPlan } from "./wall-fields/columns.ts";

/**
 * A camera detail draws the run its cameras really take (blind test 5 job 01, Red Bank Marine Park, round 8 bug 1):
 *
 * - **The cable code.** O01's corner detail printed "A1" and the pole dome "A7" while every camera ran A8. The code is the
 *   one cable all its work Devices run home on; a scene's own code word ("A1", lifted from Schneider's page) and a drawn
 *   detail's home callout ("Outdoor CAT6 (A7)", "295 ft Max.") follow it. Cameras on one Typical with different codes
 *   keep the drawing's.
 * - **An outside wall fed from an outdoor enclosure.** Rock Center P3 (SE-011 Rev2, page 97), which the outdoor wall and
 *   corner mounts are drawn on, runs its cable through an outdoor panel overhead and "to above finished ceiling" inside.
 *   A camera homed to an outdoor or pole enclosure has no ceiling run: its cable leaves the enclosure underground, as each
 *   pole's does (Red Bank bid item 94: a spare 2 in. conduit from the cabinet to each pole), and climbs the outside wall in
 *   conduit to the junction box P3 keys (note 2). The overhead panel and the indoor words go, and a note says so.
 * - **The surge protector.** When the enclosure buys a Ditek for the camera and hangs it in the box (enclosure-gear.ts,
 *   not at a pole), the home words name it, as P3 itself does: "To Ditek Surge Protector in IT Room".
 */

type Host = { readonly devices: readonly Device[] };

/** Plot's outdoor CAT6 codes: the words and longest run each takes (N12's and N13's notes; Paige 258320804). */
const RUN_WORDS: Readonly<Record<string, { readonly words: string; readonly maxFt: number }>> = {
  A7: { words: "Outdoor CAT6", maxFt: 295 },
  A8: { words: "Extended-Reach Outdoor CAT6", maxFt: 656 },
};

/** A data cable's code: A1, A8, a reused A1X. */
const DATA_CODE = /^A\d+X?$/i;
/** A scene's lone cable code word ("A1"), not a key number or a bubble. */
const CODE_WORD = /^[A-Z]\d{1,2}X?$/;

/** Rock Center P3's overhead outdoor panel: its outline and inner lines (scene rc-p3 items). */
const P3_PANEL = [0, 49, 50, 51, 96, 97];

const kept = new WeakMap<Typical, { key: string; out: Typical }>();

/** The home run on a wiring: the labeled cable that goes home, else the first that goes home. */
function homeCable(spec: TypicalSpec): CableSpec | undefined {
  const homes = spec.cables.filter((cable) => cable.home?.trim() && DATA_CODE.test(cable.code ?? ""));
  return homes.find((cable) => cable.label) ?? homes[0];
}

/** The scene's one unbound cable code word, else null (none, or two different ones). */
function sceneCodeWord(spec: TypicalSpec): string | null {
  if (!spec.scene) return null;
  let scene;
  try {
    scene = sceneById(spec.scene);
  } catch {
    return null;
  }
  const words = new Set<string>();
  scene.items.forEach((item, at) => {
    if (item[0] === "t" && !item[8]?.bind && CODE_WORD.test(item[3]) && !spec.sceneDrop?.includes(at)) words.add(item[3]);
  });
  return words.size === 1 ? [...words][0]! : null;
}

/** "Outdoor CAT6 (A7)" / "In Conduit, 295 ft Max." for code A8. */
function calloutFor(lines: readonly string[], was: string, code: string): string[] {
  const run = RUN_WORDS[code];
  return lines.map((line) => {
    if (line.includes(`(${was})`)) return run ? `${run.words} (${code})` : line.replace(`(${was})`, `(${code})`);
    if (/\d[\d,]* ft Max\./.test(line)) return run ? line.replace(/\d[\d,]* ft Max\./, `${run.maxFt} ft Max.`) : line.replace(/,?\s*\d[\d,]* ft Max\./, "");
    return line;
  });
}

const NUMBERED = /^(\d+)\.\s/;

/** The note list with one more paragraph, numbered as the others are. */
function withNote(notes: readonly string[], words: string): string[] {
  if (notes.some((note) => note.endsWith(words))) return [...notes];
  const numbers = notes.map((note) => NUMBERED.exec(note)?.[1]).filter((n): n is string => !!n);
  return [...notes, numbers.length === notes.length && notes.length > 0 ? `${Math.max(...numbers.map(Number)) + 1}. ${words}` : words];
}

/** The Typical as its detail prints on this job: the same object when its cameras run what it draws. */
export function withDeviceRun(host: Host, typical: Typical): Typical {
  const wiring = typical.wiring;
  if (typical.kind !== "camera" || !wiring) return typical;
  const home = homeCable(wiring);
  if (!home) return typical;
  const on = host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));
  if (on.length === 0) return typical;
  const codes = new Set(on.map((device) => homeRunsOf(host as never, device).find((run) => DATA_CODE.test(run.code))?.code ?? ""));
  const code = codes.size === 1 && !codes.has("") ? [...codes][0]! : null;
  const closets = on.map((device) => homeClosetOf(host as never, device)?.closet);
  const outside = closets.every((closet) => closet?.kind === "outdoor" || closet?.kind === "pole");
  const closet = outside && new Set(closets.map((one) => one!.id)).size === 1 ? closets[0]! : null;
  const sceneWord = sceneCodeWord(wiring);
  const words: Record<string, string> = {};
  let cables = wiring.cables;
  let context = wiring.context;
  let drop: number[] = [];
  let notes = [...typical.notes];
  if (code && (home.code !== code || (sceneWord && sceneWord !== code))) {
    if (sceneWord && sceneWord !== code) words[sceneWord] = code;
    const callout = (context as { homeCallout?: string[] }).homeCallout;
    if (!wiring.scene && callout && home.code && home.code !== code) context = { ...context, homeCallout: calloutFor(callout, home.code, code) } as TypicalSpec["context"];
    cables = cables.map((cable) => (cable === home ? { ...cable, code } : cable));
  }
  if (closet) {
    const surgeHere = surgeInEnclosure(host, closet.id, on);
    if (wiring.scene === "rc-p3") {
      Object.assign(words, { "Outdoor Panel": "", "CAT6 Cable": code ? `Outdoor CAT6 (${code})` : "Outdoor CAT6", 'thru J-hooks or 3/4" conduit': "in conduit from the enclosure", "above finished ceiling": "the junction box" });
      drop = P3_PANEL;
      notes = withNote(notes, `The cable comes from ${closet.name} in underground conduit, then up the outside wall in conduit to the junction box.`);
    }
    // Columbia O2's pole sends its cable "To Surge Suppressor At Building Entry"; here it ends at the enclosure's switch.
    if (wiring.scene === "col-o2") Object.assign(words, { "To Surge Suppressor": "To PoE Network Switch", "At Building Entry": `in ${closet.name}` });
    if (surgeHere) cables = cables.map((cable) => (cable.id === home.id ? { ...cable, home: `To Surge Protector in ${closet.name}` } : cable));
  }
  if (Object.keys(words).length === 0 && cables === wiring.cables && context === wiring.context && drop.length === 0 && notes.length === typical.notes.length) return typical;
  const key = JSON.stringify([words, cables.map((cable) => [cable.code, cable.home]), (context as { homeCallout?: string[] }).homeCallout, drop, notes]);
  const was = kept.get(typical);
  if (was?.key === key) return was.out;
  const sceneWords = Object.keys(words).length ? { ...wiring.sceneWords, ...words } : wiring.sceneWords;
  const out: Typical = {
    ...typical,
    notes,
    wiring: { ...wiring, cables, context, ...(sceneWords ? { sceneWords } : {}), ...(drop.length ? { sceneDrop: [...new Set([...(wiring.sceneDrop ?? []), ...drop])] } : {}) },
  };
  kept.set(typical, { key, out });
  return out;
}

/** True when the enclosure hangs a surge protector in its own box for every one of these cameras (enclosure-gear.ts). */
function surgeInEnclosure(host: Host, closetId: string, on: readonly Device[]): boolean {
  let gear;
  try {
    gear = wallFieldPlan(host as never).gear.find((one) => one.closet.key === closetId);
  } catch {
    return false;
  }
  if (!gear) return false;
  const boxed = new Set(gear.wall.filter((item) => item.kind === "surge" && !item.atPole).flatMap((item) => item.lands.map((land) => land.deviceId)));
  return on.every((device) => boxed.has(device.id));
}
