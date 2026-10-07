import type { Device } from "./device.ts";
import { isWork, statusOf, STATUS_WORDS } from "./device-status.ts";
import type { SetIssue } from "./front-matter.ts";
import { withPlainTagNumbers } from "./links/tag-number.ts";
import { cableRunsOf } from "./set-schedules/cable.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";

/**
 * The cable tags a set went out with, so the next Issue can say which ones changed and need new
 * labels (cable tag slice). Each issue keeps every Device's tags as the Cable Schedule printed them.
 * An issue recorded before Plot kept them is read as Plot tagged cables then: every Device on its
 * own number (tag-number.ts), so a job whose tags clashed then lists the ones that moved.
 */

export type TagSnapshot = Readonly<Record<string, readonly string[]>>;

export type TagChange = {
  readonly deviceId: string;
  /** The Device's tag now, for the words. */
  readonly device: string;
  readonly from: string;
  /** "" when the tag is gone with no new one in its place. */
  readonly to: string;
  /** "Existing to remain": the Device is no longer EDC's new work, so its cable left the schedule (no new label). */
  readonly off?: string;
};

type Host = Partial<SetScheduleHost> & { readonly devices: readonly Device[] };

const isFull = (host: Host): host is SetScheduleHost => Boolean(host.stencil && host.typicals && host.cableTypes && host.sections);

/** Every Device's cable tags as the Cable Schedule prints them, by Device id. Rows still TBD carry none. */
export function cableTagSnapshot(host: Host): Record<string, string[]> {
  if (!isFull(host)) return {};
  const out: Record<string, string[]> = {};
  for (const run of cableRunsOf(host)) {
    const tag = run.tag.trim();
    if (!tag || run.code === "TBD") continue;
    const list = (out[run.deviceId] ??= []);
    if (!list.includes(tag)) list.push(tag);
  }
  for (const list of Object.values(out)) list.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return out;
}

/** The tags as Plot printed them before tags were made unique: each Device on its own number. */
export function plainTagSnapshot(host: Host): Record<string, string[]> {
  // A host the run cache has not seen, so the runs are made again on plain numbers.
  return withPlainTagNumbers(() => cableTagSnapshot({ ...host, plainTagNumbers: true } as Host));
}

/** The set's last recorded issue, and the tags it went out with. Null: never issued. */
export function lastIssuedTags(host: Host & { readonly issues?: readonly SetIssue[] }): { issue: SetIssue; tags: TagSnapshot } | null {
  const issue = host.issues?.at(-1);
  if (!issue) return null;
  return { issue, tags: issue.cableTags ?? plainTagSnapshot(host) };
}

const headOf = (tag: string): string => tag.split("-")[0]!.toUpperCase();

/** What changed per Device: a tag gone and one new of the same kind (CR) read as one moved tag. */
export function tagChanges(before: TagSnapshot, after: TagSnapshot, devices: readonly Device[]): TagChange[] {
  const out: TagChange[] = [];
  for (const device of devices) {
    const was = before[device.id];
    const now = after[device.id] ?? [];
    if (!was) continue;
    const gone = was.filter((tag) => !now.includes(tag));
    const added = now.filter((tag) => !was.includes(tag));
    for (const from of gone) {
      const at = added.findIndex((tag) => headOf(tag) === headOf(from));
      const to = at >= 0 ? added.splice(at, 1)[0]! : added.length === 1 && gone.length === 1 ? added.splice(0, 1)[0]! : "";
      // A Device marked Existing or Remove since leaves the Cable Schedule: nothing to relabel (UI audit 16).
      const off = !to && !isWork(device) ? STATUS_WORDS[statusOf(device)] : "";
      out.push({ deviceId: device.id, device: device.name, from, to, ...(off ? { off } : {}) });
    }
  }
  return out;
}

/** The cable tags that changed since the set last went out. Empty: never issued, or none moved. */
export function tagsChangedSinceIssue(host: Host & { readonly issues?: readonly SetIssue[] }): { revision: string; changes: TagChange[] } {
  const last = lastIssuedTags(host);
  if (!last) return { revision: "", changes: [] };
  return { revision: last.issue.number, changes: tagChanges(last.tags, cableTagSnapshot(host), host.devices) };
}

/** "CR-D-01-01 is now CR-D-01-02 (CR-1-01)". */
export function tagChangeText(change: TagChange): string {
  if (change.off) return `${change.from} is off the Cable Schedule: ${change.device} is now ${change.off}`;
  return change.to ? `${change.from} is now ${change.to} (${change.device})` : `${change.from} is gone (${change.device})`;
}
