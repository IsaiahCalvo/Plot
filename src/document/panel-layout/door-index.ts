import type { JobDoor } from "./doors.ts";
import type { Landing, PanelBuild } from "./build.ts";
import type { ExistingPanel, PanelJob } from "./index.ts";

/**
 * Where each Device sits in the panel layouts, found once for a job. The Cable Schedule asks it several times
 * for every cable, and each ask read through every door on every panel: on a job of 500 Devices that was a
 * sixth of the time one placed Block took (2026-12-22). The first match in the job's own order wins, as before.
 */
type DoorIndex = {
  /** The door a Device belongs to, by Device id. */
  readonly doorOf: ReadonlyMap<string, JobDoor>;
  /** The landing a Device's door takes, by Device id. */
  readonly landingOf: ReadonlyMap<string, Landing>;
  /** The panel a door lands on, by door id, and the panel a Device lands on, by Device id. */
  readonly buildOfDoor: ReadonlyMap<string, PanelBuild>;
  readonly buildOf: ReadonlyMap<string, PanelBuild>;
  /** The panel a wireless lock reaches by radio, by Device id. */
  readonly radioOf: ReadonlyMap<string, PanelBuild>;
  /** The existing panel a door stays on, by door id. */
  readonly keptOfDoor: ReadonlyMap<string, ExistingPanel>;
  /** Devices whose gateway is its own controller. */
  readonly onOwnGateway: ReadonlySet<string>;
};

const indexes = new WeakMap<PanelJob, DoorIndex>();

export function doorIndexOf(job: PanelJob): DoorIndex {
  const known = indexes.get(job);
  if (known) return known;
  const first = <T>(map: Map<string, T>, id: string, value: T): void => {
    if (!map.has(id)) map.set(id, value);
  };
  const doorOf = new Map<string, JobDoor>();
  const landingOf = new Map<string, Landing>();
  const buildOfDoor = new Map<string, PanelBuild>();
  const buildOf = new Map<string, PanelBuild>();
  const radioOf = new Map<string, PanelBuild>();
  const keptOfDoor = new Map<string, ExistingPanel>();
  const onOwnGateway = new Set<string>();
  for (const door of job.doors) for (const member of door.members) first(doorOf, member.id, door);
  for (const build of job.builds) {
    for (const landing of build.landings) {
      first(buildOfDoor, landing.door.id, build);
      for (const member of landing.door.members) {
        first(landingOf, member.id, landing);
        first(buildOf, member.id, build);
      }
    }
    for (const radio of build.wireless) for (const member of radio.door.members) first(radioOf, member.id, build);
  }
  for (const kept of job.existing) for (const door of kept.doors) first(keptOfDoor, door.id, kept);
  for (const own of job.ownGateway ?? []) for (const member of own.door.members) onOwnGateway.add(member.id);
  const made: DoorIndex = { doorOf, landingOf, buildOfDoor, buildOf, radioOf, keptOfDoor, onOwnGateway };
  indexes.set(job, made);
  return made;
}
