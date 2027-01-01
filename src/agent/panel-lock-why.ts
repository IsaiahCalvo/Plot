import { lockPowerAtDoor } from "../document/device.ts";
import { hasDryLock, keepsOwnLockPower } from "../document/panel-layout/build.ts";
import type { JobDoor } from "../document/panel-layout/doors.ts";
import type { PanelBuild } from "../document/panel-layout/index.ts";
import { partsWithRowWords } from "../document/typical-gen-input.ts";

const LOCK_KINDS = new Set(["lock", "strike", "maglock", "exitDevice"]);

type Why = "byOthers" | "board" | "atDoor" | "existing" | "noLock" | "wireless";

const WORDS: Record<Why, string> = {
  byOthers: "by others",
  board: "powered by the board",
  atDoor: "powered by a supply at the door",
  existing: "existing, on its own power",
  noLock: "not there (the door has no lock)",
  wireless: "wireless, on its own batteries",
};

/** Why one door's lock takes no lock supply output, or null when it does take one. */
function doorWhy(door: JobDoor, family: PanelBuild["family"]): Why | null {
  if (door.members.some((member) => lockPowerAtDoor(member))) return "atDoor";
  const locks = door.typical ? partsWithRowWords(door.typical).filter((part) => LOCK_KINDS.has(part.kind)) : [];
  if (door.typical && locks.length === 0) return "noLock";
  if (locks.length > 0 && locks.every((part) => part.byOthers)) return "byOthers";
  if (keepsOwnLockPower(door)) return "existing";
  return hasDryLock(door, family) ? null : "board";
}

/**
 * Why a panel has no lock supply, in words `panel show` prints: the AL600 came for Alpine Learning's A1 doors and went
 * once their lock rows were marked by others, with nothing to say why (job 31 gap 15). Empty when the panel has one.
 */
export function noLockSupplyWhy(build: PanelBuild): { lockSupply?: string } {
  if (build.supplies.some((supply) => supply.role === "lock")) return {};
  const doors = build.landings.map((landing) => landing.door);
  if (doors.length === 0 && build.wireless.length === 0) return { lockSupply: "No lock supply: no doors land on this panel." };
  const each = doors.map((door) => doorWhy(door, build.family));
  if (each.includes(null)) return {};
  const whys = new Set<Why>([...(each as Why[]), ...(build.wireless.length ? ["wireless" as const] : [])]);
  return { lockSupply: `No lock supply: every lock on this panel is ${[...whys].map((why) => WORDS[why]).join(" or ")}.` };
}
