import { headingTo } from "../document/camera-gaps.ts";
import type { Device } from "../document/device.ts";
import { ArgsError, bool, flag, parsePairArg, type Args } from "./args.ts";

/**
 * The aim each Device takes from `device aim`: one --deg for all, or one each worked out from where it stands. Blind test
 * set 7 jobs 03 and 04 aimed 148 and 190 cameras one at a time or by a hand-made action file ("Plot can't aim a run of
 * cameras down a corridor at once"):
 * - `--along` aims each Device at the next one named, the last back at the one before it: a corridor's cameras in order
 *   look down the corridor, as Schneider's and EDC's corridor cameras do (camera-room-rules.ts).
 * - `--at x,y` aims each at one spot, such as a room's middle or a corridor's far end.
 * - `--away x,y` aims each away from one spot: give the building's middle and the cameras on its walls face out.
 */
export function aimTurns(devices: readonly Device[], args: Args): number[] {
  const given = (["deg", "at", "away"] as const).filter((name) => flag(args, name) !== undefined);
  const along = bool(args, "along");
  if (given.length + (along ? 1 : 0) !== 1) throw new ArgsError("Give one of --deg 90, --at x,y, --away x,y or --along.");
  if (given[0] === "deg") {
    const deg = Number(flag(args, "deg"));
    if (!Number.isFinite(deg)) throw new ArgsError("--deg takes a number of degrees, like 90.");
    const turn = ((Math.round(deg) % 360) + 360) % 360;
    return devices.map(() => turn);
  }
  const spots = devices.map((device) => {
    if (device.placement.kind !== "placed") throw new ArgsError(`${device.name} is not on a plan, so it has no spot to aim from. Use --deg.`);
    return { sheetId: device.placement.sheetId, xIn: device.placement.xIn, yIn: device.placement.yIn };
  });
  if (new Set(spots.map((spot) => spot.sheetId)).size > 1) throw new ArgsError("These Devices are on more than one Sheet. Aim one Sheet's at a time, or use --deg.");
  if (along) {
    if (spots.length < 2) throw new ArgsError("--along aims each Device at the next one named, so name two or more in order down the corridor.");
    return spots.map((spot, i) => headingTo(spot, i < spots.length - 1 ? spots[i + 1]! : spots[i - 1]!));
  }
  const name = given[0]!;
  const p = parsePairArg(args, name, "the spot, x,y in Viewport inches");
  const target = { xIn: p.x, yIn: p.y };
  return spots.map((spot, i) => {
    if (Math.hypot(spot.xIn - target.xIn, spot.yIn - target.yIn) < 0.01) throw new ArgsError(`${devices[i]!.name} stands on ${p.x},${p.y}, so it has no way to face. Give another spot.`);
    const toward = headingTo(spot, target);
    return name === "at" ? toward : (toward + 180) % 360;
  });
}
