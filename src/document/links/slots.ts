import type { CableType } from "../cable-types.ts";
import type { Device } from "../device.ts";
import { OPEN_END, PATCH_SLOT, runsOf, slotKey, type CableRun, type LinkLists } from "./types.ts";

/**
 * A Device's cables are runs: one per cable in its list ("L,D1" is two,
 * "(2)E1" is two), plus a "patch" run when it has patch text and no data
 * cable. These keep in step with the list; a run that changes code keeps its
 * id, far end and pathway.
 */

export type SlotHost = LinkLists & {
  readonly devices: readonly Device[];
  readonly cableTypes: readonly CableType[];
};

type Want = { readonly slot: string; readonly cableTypeId: string | null; readonly data: boolean };

/** A data cable: A1 (CAT 6), A4 (CAT 6A), A7 (outdoor CAT 6). Its far end is the patch. */
export function isDataCode(code: string | undefined): boolean {
  return /^A\d+$/i.test(code ?? "");
}

export function hasPatchText(device: Pick<Device, "patch">): boolean {
  const patch = device.patch;
  return [patch.switch, patch.switchPort, patch.patchPanelPort].some((value) => value.trim().length > 0);
}

function wantedSlots(device: Device, codeOf: (id: string) => string | undefined): Want[] {
  const wants: Want[] = [];
  const spec = device.cable;
  if (spec?.kind === "list") {
    for (const item of spec.items) {
      for (let n = 1; n <= item.count; n += 1) wants.push({ slot: slotKey(item.cableTypeId, n), cableTypeId: item.cableTypeId, data: isDataCode(codeOf(item.cableTypeId)) });
    }
  }
  if (hasPatchText(device) && !wants.some((want) => want.data)) wants.push({ slot: PATCH_SLOT, cableTypeId: null, data: true });
  return wants;
}

function freshId(base: string, taken: Set<string>): string {
  let id = base;
  for (let n = 2; taken.has(id); n += 1) id = `${base}~${n}`;
  taken.add(id);
  return id;
}

function isDataRun(run: CableRun, codeOf: (id: string) => string | undefined): boolean {
  return run.slot === PATCH_SLOT || (run.cableTypeId !== null && isDataCode(codeOf(run.cableTypeId)));
}

/** Every Device's runs in step with its cable list. The same array back when nothing moved. */
export function syncDeviceRuns(host: SlotHost): readonly CableRun[] {
  const runs = runsOf(host);
  const codes = new Map(host.cableTypes.map((type) => [type.id, type.code]));
  const codeOf = (id: string): string | undefined => codes.get(id);
  const owned = new Map<string, CableRun[]>();
  for (const run of runs) {
    if (!run.slot || run.a.kind !== "device") continue;
    const mine = owned.get(run.a.deviceId) ?? [];
    mine.push(run);
    owned.set(run.a.deviceId, mine);
  }
  const taken = new Set(runs.map((run) => run.id));
  const next = new Map<string, CableRun | null>();
  const added: CableRun[] = [];
  for (const device of host.devices) {
    const existing = owned.get(device.id) ?? [];
    owned.delete(device.id);
    const wants = wantedSlots(device, codeOf);
    const left = existing.filter((run) => !wants.some((want) => want.slot === run.slot));
    for (const want of wants) {
      if (existing.some((run) => run.slot === want.slot)) continue;
      // Re-key a leftover run, a data run to the data slot first, so its far end and pathway stay.
      const pick = left.findIndex((run) => isDataRun(run, codeOf) === want.data);
      const reuse = pick >= 0 ? left.splice(pick, 1)[0] : left.shift();
      if (reuse) {
        // A copper run that becomes fiber (N15 to N13), or the other way, lets go of its port: a fiber on
        // copper port 16 printed on G04 while the Patching Schedule left it blank (bughunt 21). Land all
        // then puts the fiber on an SFP port. Its pathway stays.
        const swapped = isDataRun(reuse, codeOf) !== want.data && reuse.b.kind === "port";
        next.set(reuse.id, { ...reuse, slot: want.slot, cableTypeId: want.cableTypeId, ...(swapped ? { b: OPEN_END } : {}) });
      } else {
        added.push({ id: freshId(`run:${device.id}:${want.slot}`, taken), cableTypeId: want.cableTypeId, a: { kind: "device", deviceId: device.id }, b: OPEN_END, slot: want.slot });
      }
    }
    for (const run of left) next.set(run.id, null);
  }
  // Runs of a Device that is gone go with it.
  for (const gone of owned.values()) for (const run of gone) next.set(run.id, null);
  if (next.size === 0 && added.length === 0) return runs;
  const kept = runs.flatMap((run) => {
    const swap = next.get(run.id);
    return swap === undefined ? [run] : swap === null ? [] : [swap];
  });
  return [...kept, ...added];
}
