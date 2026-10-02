import type { TypicalSpec } from "../typical-gen/types.ts";
import { DOOR_A1, DOOR_A1_OSDP, withWiegandReader } from "../typical-gen/presets/door-a1.ts";
import { DOOR_STRIKE } from "../typical-gen/presets/door-strike.ts";
import { DOOR_MAGLOCK, DOOR_STRIKE_MOTION } from "../typical-gen/presets/door-separate.ts";
import { DOOR_PAIR_EXIT } from "../typical-gen/presets/door-pair.ts";
import { DOOR_CAGE, DOOR_OVERHEAD, DOOR_SLIDER } from "../typical-gen/presets/openings.ts";
import { TURNSTILE } from "../typical-gen/presets/turnstile.ts";
import { CAMERA_N1 } from "../typical-gen/presets/camera-n1.ts";
import { ROCK_CENTER_CAMERAS } from "../typical-gen/presets/camera-rock-center.ts";
import { MADISON_550_CAMERAS } from "../typical-gen/presets/camera-550-madison.ts";
import { COLUMBIA_CAMERAS } from "../typical-gen/presets/camera-columbia.ts";
import { GALAXY_CAMERAS } from "../typical-gen/presets/camera-galaxy.ts";
import { EDC_CAMERAS } from "../typical-gen/presets/camera-library.ts";
import { AV_TYPICALS } from "../typical-gen/presets/av-index.ts";
import { NET_TYPICALS } from "../typical-gen/presets/net-index.ts";
import { builtinTypicalsLibrary } from "../typicals-builtin.ts";

/**
 * Every Typical wiring Plot ships, named the way the checker reports them:
 * the generator presets (doors, cameras, AV) and the built-in library's own
 * copies (A1, A2, A3, A5, N1, V1–V10). The circuit test runs the checker over
 * each one so a preset that shorts or leaves a device unpowered fails the build.
 */
export interface BuiltinWiring {
  readonly name: string;
  readonly spec: TypicalSpec;
}

export function builtinWirings(): BuiltinWiring[] {
  const out: BuiltinWiring[] = [];
  const add = (group: string, specs: readonly TypicalSpec[]) => {
    for (const spec of specs) out.push({ name: `${group} ${spec.code}`, spec });
  };
  add("Door", [DOOR_A1, DOOR_A1_OSDP, withWiegandReader(DOOR_A1), DOOR_STRIKE, DOOR_MAGLOCK, DOOR_STRIKE_MOTION, DOOR_PAIR_EXIT, DOOR_CAGE, DOOR_OVERHEAD, DOOR_SLIDER, TURNSTILE]);
  add("Camera", [CAMERA_N1]);
  add("Camera Rock Center", ROCK_CENTER_CAMERAS);
  add("Camera 550 Madison", MADISON_550_CAMERAS);
  add("Camera Columbia", COLUMBIA_CAMERAS);
  add("Camera Galaxy", GALAXY_CAMERAS);
  add("Camera EDC library", EDC_CAMERAS);
  add("AV", AV_TYPICALS);
  add("Network", NET_TYPICALS);
  for (const typical of builtinTypicalsLibrary().typicals) {
    if (typical.wiring) out.push({ name: `Library ${typical.id}`, spec: typical.wiring });
  }
  return out;
}
