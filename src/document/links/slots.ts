import { isExistingCable, type CableType } from "../cable-types.ts";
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

/**
 * Data cable the job reuses, under a code of its own ("A1X", a copy of A1 marked existing: Englewood). It is no
 * plain A-number, yet it is the Device's data cable all the same: its far end is the patch.
 */
export function isReusedDataType(type: Pick<CableType, "code" | "existing"> & { readonly description?: string; readonly application?: string } | undefined): boolean {
  return isExistingCable(type) && (/^A\d+[A-Z]+$/i.test(type?.code ?? "") || isCoaxReuseType(type));
}

/**
 * Existing coax a camera reuses through an Ethernet-over-coax adapter (NVT EC-Link at the camera, the coax switch's
 * port in the closet): Collier NYC and Hardyston (hub jobs 125, 129, 135). It is the camera's data cable, so it takes
 * a switch port; it needs no patch panel.
 */
export function isCoaxReuseType(type: Pick<CableType, "existing"> & { readonly description?: string; readonly application?: string } | undefined): boolean {
  return isExistingCable(type) && /\bcoax|\bRG-?59\b|\bRG-?6\b|\bEC-?Link\b|\bsiamese\b/i.test(`${type?.description ?? ""} ${type?.application ?? ""}`);
}

/** A Device's data cable: a plain A-number, or the job's reused copy of one. */
export function isDataType(type: Pick<CableType, "code" | "existing"> & { readonly description?: string; readonly application?: string } | undefined): boolean {
  return isDataCode(type?.code) || isReusedDataType(type);
}

export function hasPatchText(device: Pick<Device, "patch">): boolean {
  const patch = device.patch;
  return [patch.switch, patch.switchPort, patch.patchPanelPort].some((value) => value.trim().length > 0);
}

function wantedSlots(device: Device, dataOf: (id: string) => boolean): Want[] {
  const wants: Want[] = [];
  const spec = device.cable;
  if (spec?.kind === "list") {
    for (const item of spec.items) {
      for (let n = 1; n <= item.count; n += 1) wants.push({ slot: slotKey(item.cableTypeId, n), cableTypeId: item.cableTypeId, data: dataOf(item.cableTypeId) });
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

function isDataRun(run: CableRun, dataOf: (id: string) => boolean): boolean {
  return run.slot === PATCH_SLOT || (run.cableTypeId !== null && dataOf(run.cableTypeId));
}

/** Every Device's runs in step with its cable list. The same array back when nothing moved. */
export function syncDeviceRuns(host: SlotHost): readonly CableRun[] {
  const runs = runsOf(host);
  const data = new Map(host.cableTypes.map((type) => [type.id, isDataType(type)]));
  const dataOf = (id: string): boolean => data.get(id) === true;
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
    const wants = wantedSlots(device, dataOf);
    const left = existing.filter((run) => !wants.some((want) => want.slot === run.slot));
    for (const want of wants) {
      if (existing.some((run) => run.slot === want.slot)) continue;
      // Re-key a leftover run, a data run to the data slot first, so its far end and pathway stay.
      const pick = left.findIndex((run) => isDataRun(run, dataOf) === want.data);
      const reuse = pick >= 0 ? left.splice(pick, 1)[0] : left.shift();
      if (reuse) {
        // A copper run that becomes fiber (N15 to N13), or the other way, lets go of its port: a fiber on
        // copper port 16 printed on G04 while the Patching Schedule left it blank (bughunt 21). Land all
        // then puts the fiber on an SFP port. Its pathway stays.
        const swapped = isDataRun(reuse, dataOf) !== want.data && reuse.b.kind === "port";
        next.set(reuse.id, { ...reuse, slot: want.slot, cableTypeId: want.cableTypeId, ...(swapped ? { b: OPEN_END } : {}) });
      } else {
        added.push({ id: freshId(`run:${device.id}:${want.slot}`, taken), cableTypeId: want.cableTypeId, a: { kind: "device", deviceId: device.id }, b: OPEN_END, slot: want.slot });
      }
    }
    // A "patch" run that goes because the Device has a data cable after all (a reused cable Plot once did not
    // read as data: Englewood's Snack Shop) hands that cable the port he typed. The cable had landed by itself
    // on the next free ports, 7 to 10 of an eight-port switch, while his 3 to 6 stood on runs with no cable.
    const typed = left.find((run) => run.slot === PATCH_SLOT && run.b.kind !== "open");
    const cable = typed ? existing.find((run) => run.slot !== PATCH_SLOT && run.cableTypeId !== null && dataOf(run.cableTypeId) && !next.has(run.id)) : undefined;
    if (typed && cable) next.set(cable.id, { ...cable, b: typed.b });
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
