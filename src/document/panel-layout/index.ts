import { buildPanel, type PanelBuild } from "./build.ts";
import { checkPanel, type PanelFinding } from "./check.ts";
import { assignDoors, jobDoors, jobPanels, type JobDoor, type PanelHost } from "./doors.ts";

/**
 * Panel layouts (Schneider Section H), generated from the job: every ACP
 * Device, the doors that land on it, its boards, supplies and batteries, the
 * power budget and the panel-side circuit findings. Panels with the same
 * parts share one Panel Type (A, B, C), printed once with a "typical for"
 * list of every enclosure it covers.
 */

export type { PanelBuild, Landing, PlacedBoard, PlacedSupply } from "./build.ts";
export type { PanelFinding } from "./check.ts";
export type { JobDoor, JobPanel, PanelHost } from "./doors.ts";
export { powerBudget, mAText, type BudgetRow, type Load } from "./budget.ts";
export { FAMILY_WORDS, type PanelFamily } from "./catalog.ts";

export interface PanelType {
  /** A, B, C. */
  readonly letter: string;
  /** Every enclosure of this type; the first is the one the sheet draws. */
  readonly builds: readonly PanelBuild[];
}

export interface PanelJob {
  readonly builds: readonly PanelBuild[];
  readonly types: readonly PanelType[];
  readonly findings: readonly PanelFinding[];
  readonly doors: readonly JobDoor[];
}

/** Same family, enclosure, boards, supplies and batteries: same Panel Type. */
export function partsSignature(build: PanelBuild): string {
  return [
    build.family,
    build.enclosure?.model ?? "",
    build.boards.map((b) => `${b.product.model}@${b.where}`).join(","),
    build.supplies.map((s) => s.product.model).join(","),
    build.batteries.map((b) => b.model || `${b.volts}V${b.ah}Ah`).join(","),
  ].join("|");
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function typeLetter(index: number): string {
  return index < 26 ? LETTERS[index]! : `${LETTERS[Math.floor(index / 26) - 1]}${LETTERS[index % 26]}`;
}

let cache: { key: readonly unknown[]; job: PanelJob } | null = null;

export function panelJob(host: PanelHost): PanelJob {
  const key = [host.devices, host.typicals, host.sections, host.stencil, host.cableRuns, host.equipment];
  if (cache && cache.key.every((item, index) => item === key[index])) return cache.job;
  const panels = jobPanels(host);
  const doors = jobDoors(host);
  const landed = assignDoors(doors, panels);
  const builds = panels.map((panel) => buildPanel(panel, doors.filter((door) => landed.get(door.id) === panel)));
  const groups = new Map<string, PanelBuild[]>();
  for (const build of builds) {
    const sig = partsSignature(build);
    groups.set(sig, [...(groups.get(sig) ?? []), build]);
  }
  const types = [...groups.values()].map((list, index) => ({ letter: typeLetter(index), builds: list }));
  // A Panel field that names no ACP lands the door nowhere: say so, never drop it quietly.
  const lost: PanelFinding[] = doors
    .filter((door) => door.panelText && !landed.has(door.id))
    .map((door) => ({ panel: door.panelText, door: door.name, kind: "port", text: `No panel: ${door.name}'s Panel field says ${door.panelText}, and no ACP has that tag. Fix the tag, or clear the field to use the nearest ACP.` }));
  // Integration: the landed cable (model-linking) wins; a Panel field that disagrees with it is a finding.
  const torn: PanelFinding[] = doors.flatMap((door) => {
    const panel = landed.get(door.id);
    if (!door.panelText || !door.landedOnId || !panel || panel.device.id !== door.landedOnId || panel.tag.toLowerCase() === door.panelText.toLowerCase()) return [];
    return [{ panel: panel.tag, door: door.name, kind: "landing", text: `Two panels: ${door.name}'s Panel field says ${door.panelText}, but its cable lands on ${panel.tag}. Plot uses ${panel.tag}. Fix the field or land the cable again.` }];
  });
  // The circuit checks are the slow part, and only Issue and the right panel read them:
  // run them on first read, so a plain edit that only re-titles the H Sheets stays fast.
  let findings: readonly PanelFinding[] | null = null;
  const job: PanelJob = {
    builds,
    types,
    doors,
    get findings() {
      findings ??= [...lost, ...torn, ...builds.flatMap(checkPanel)];
      return findings;
    },
  };
  cache = { key, job };
  return job;
}

/** "Panel Type A", for an enclosure, or null when it has none. */
export function panelTypeOf(job: PanelJob, panelTag: string): PanelType | null {
  return job.types.find((type) => type.builds.some((build) => build.panel.tag === panelTag)) ?? null;
}

/** Where a door lands, in words: "ACP-1-01, AC42 Position A, Door 2". */
export function landingWords(job: PanelJob, doorId: string): string | null {
  for (const build of job.builds) {
    if (build.ownController.some((door) => door.id === doorId)) return `${build.panel.tag}, the intercom is its own controller`;
    const landing = build.landings.find((l) => l.door.id === doorId);
    if (!landing) continue;
    if (!landing.board) return `${build.panel.tag}, no port left`;
    const lock = landing.lockOutput ? `, lock on ${landing.lockOutput.supply.tag} ${landing.lockOutput.supply.product.outputWord} ${landing.lockOutput.output}` : "";
    return `${build.panel.tag}, ${landing.board.product.model} Position ${landing.board.position}, ${landing.board.product.portWord} ${landing.port}${lock}`;
  }
  return null;
}
