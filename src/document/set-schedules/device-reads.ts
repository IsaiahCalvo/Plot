import type { Device } from "../device.ts";
import type { Typical } from "../typicals.ts";
import { jobKey, sameJob } from "../job-key.ts";

/**
 * Which parts of which Devices and Typicals a schedule read while it was
 * worked out, so a later job can tell whether that schedule would come out
 * the same. A Device edit (one camera's Description typed in its grid) or a
 * Typical edit (a door detail's picture) then lays out only the schedules
 * that read what changed, not all eleven: they cost 20 to 45 ms on each edit
 * of the Sample School (control check, 2026-10-22).
 *
 * The reads are watched, not listed by hand: each Device and Typical is handed
 * to the schedule as a Proxy that notes every property it reads (a Device's
 * `fields` entry by its own key). A whole-item read (spread, keys, JSON) notes
 * the item itself. Nothing in the job is changed in place, so equal values
 * mean equal reads. An answer worked out from the whole job, such as the
 * detail Sheet a Typical prints on (its paging), is noted as a probe: its
 * answer, asked again of the next job (`probe`).
 */

/** "*" is the whole item; "fields" a Device's whole fields object; "fields?" whether it has one; "fields.x" one field; else a top-level property. */
type Read = string;

type ListReads = {
  /** Every id, in order: one added, removed or moved in the list is a change. */
  readonly ids: string;
  /** Per id, each read and the value it saw. */
  readonly seen: ReadonlyMap<string, ReadonlyMap<Read, unknown>>;
};

type Probe = { readonly ask: (host: never) => unknown; readonly answer: unknown };

export type DeviceReads = {
  readonly devices: ListReads;
  readonly typicals: ListReads;
  readonly probes: ReadonlyMap<string, Probe>;
};

type Item = { readonly id: string; readonly fields?: Readonly<Record<string, string | undefined>> };

function valueOf(item: Item, read: Read): unknown {
  if (read === "*") return item;
  if (read === "fields?") return Boolean(item.fields);
  if (read.startsWith("fields.")) return item.fields?.[read.slice(7)];
  return (item as unknown as Record<string, unknown>)[read];
}

const idsOf = (items: readonly Item[]): string => items.map((item) => item.id).join("\u0001");

function sameList(reads: ListReads, items: readonly Item[]): boolean {
  if (idsOf(items) !== reads.ids) return false;
  const byId = new Map(items.map((item) => [item.id, item]));
  for (const [id, seen] of reads.seen) {
    const item = byId.get(id);
    if (!item) return false;
    for (const [read, value] of seen) if (valueOf(item, read) !== value) return false;
  }
  return true;
}

/** A kept answer used inside a watch: the watch read what it read. */
export function noteReads(reads: DeviceReads): void {
  if (!running) return;
  // Once per watch: a shared answer (the tag numbers) is asked for once per cable, and merging its reads in again
  // each time was 11 ms of a page settle on a job of 537 Devices (2026-11-10).
  if (running.noted?.has(reads)) return;
  (running.noted ??= new Set()).add(reads);
  mergeInto(running, { probes: new Map(reads.probes), host: running.host, paused: 0, devices: reads.devices.seen as Map<string, Map<Read, unknown>>, typicals: reads.typicals.seen as Map<string, Map<Read, unknown>> });
}

/** True when every read sees the same value in this job, and every probe gives the same answer. */
export function sameReads(reads: DeviceReads, host: { readonly devices: readonly Device[]; readonly typicals: readonly Typical[] }): boolean {
  if (!sameList(reads.devices, host.devices) || !sameList(reads.typicals, host.typicals)) return false;
  for (const probe of reads.probes.values()) if ((probe.ask as (host: object) => unknown)(host) !== probe.answer) return false;
  return true;
}

/** The watch running now: its probes and the job as it really is. */
type Running = { probes: Map<string, Probe>; host: object; watched?: object; noted?: Set<DeviceReads>; paused: number; devices: Map<string, Map<Read, unknown>>; typicals: Map<string, Map<Read, unknown>> };

let running: Running | null = null;

/** A schedule worked out inside another's watch: the outer one read all it read too. */
function mergeInto(outer: Running, inner: Running): void {
  for (const [into, from] of [[outer.devices, inner.devices], [outer.typicals, inner.typicals]] as const) {
    for (const [id, reads] of from) {
      let mine = into.get(id);
      if (!mine) into.set(id, (mine = new Map()));
      for (const [read, value] of reads) if (!mine.has(read)) mine.set(read, value);
    }
  }
  for (const [key, one] of inner.probes) if (!outer.probes.has(key)) outer.probes.set(key, one);
}

/**
 * An answer worked out from the whole job, noted as one read: `ask` runs on
 * the job itself, unwatched, and runs again on the next job to compare. The
 * answer must compare with ===, a string or a number.
 */
export function probe<Host extends object, T>(key: string, host: Host, ask: (host: Host) => T): T {
  const now = running;
  if (!now) return ask(host);
  const known = now.probes.get(key);
  if (known) return known.answer as T;
  now.paused += 1;
  try {
    const answer = ask(now.host as Host);
    now.probes.set(key, { ask: ask as (host: never) => unknown, answer });
    return answer;
  } finally {
    now.paused -= 1;
  }
}

/** Off in a process that lays the job out once and exits (the `plot` command, set-schedules/index.ts): nothing asks later what a watch read. */
let readsAsked = true;
export function askReadsLater(on: boolean): void {
  readsAsked = on;
}

/**
 * The job a watch's own copy stands for, where nothing will ask later what the watch read: an answer worked out
 * from the whole job (the panel layout) is the same either way, and keyed on each watch's copy it was worked out
 * once a watch, 30 times in one `job check` of a 1,000-device set (blind test set 6 job 04, round 7).
 */
export function plainJob<Host extends object>(host: Host): Host {
  return !readsAsked && running && running.watched === host ? (running.host as Host) : host;
}

const UNREAD = Symbol("unread");
const fieldReads = new Map<string, Read>();
const fieldRead = (key: string): Read => {
  let read = fieldReads.get(key);
  if (read === undefined) fieldReads.set(key, (read = `fields.${key}`));
  return read;
};

function watchList<T extends Item>(items: readonly T[], seen: Map<string, Map<Read, unknown>>, on: () => boolean): T[] {
  // The item read last keeps its own list at hand: a schedule reads a Device's parts in a run, and looking
  // the list up by id on every read was a third of a Cable Schedule's time on Watchung's 537 Devices.
  let lastItem: Item | null = null;
  let lastMine: Map<Read, unknown> | null = null;
  // A get already holds the value it read: passing it on spares working it out again (`valueOf`), and the
  // "fields.x" names are made once each, not on every read (Watchung settle, 2026-11-15).
  const note = (item: Item, read: Read, value: unknown = UNREAD): void => {
    if (!on()) return;
    let mine = item === lastItem ? lastMine : null;
    if (!mine) {
      mine = seen.get(item.id) ?? null;
      if (!mine) seen.set(item.id, (mine = new Map()));
      lastItem = item;
      lastMine = mine;
    }
    if (!mine.has(read)) mine.set(read, value === UNREAD ? valueOf(item, read) : value);
  };
  const fieldProxies = new Map<object, object>();
  const watchFields = (item: Item, fields: object): object => {
    let made = fieldProxies.get(fields);
    if (!made) {
      made = new Proxy(fields, {
        get: (target, key, receiver) => {
          const value = Reflect.get(target, key, receiver);
          if (typeof key === "string") note(item, fieldRead(key), value);
          return value;
        },
        has: (target, key) => {
          if (typeof key === "string") note(item, fieldRead(key));
          return Reflect.has(target, key);
        },
        ownKeys: (target) => {
          note(item, "fields");
          return Reflect.ownKeys(target);
        },
        getOwnPropertyDescriptor: (target, key) => {
          if (typeof key === "string") note(item, fieldRead(key));
          return Reflect.getOwnPropertyDescriptor(target, key);
        },
      });
      fieldProxies.set(fields, made);
    }
    return made;
  };
  return items.map(
    (item) =>
      new Proxy(item, {
        get: (target, key, receiver) => {
          const value = Reflect.get(target, key, receiver);
          if (typeof key !== "string") return value;
          if (key !== "fields") {
            note(target, key, value);
            return value;
          }
          // A Device's fields are watched key by key: a schedule that reads only Location keeps when Model changes.
          note(target, "fields?");
          return value && typeof value === "object" && on() ? watchFields(target, value) : value;
        },
        has: (target, key) => {
          if (typeof key === "string") note(target, key);
          return Reflect.has(target, key);
        },
        ownKeys: (target) => {
          note(target, "*");
          return Reflect.ownKeys(target);
        },
        getOwnPropertyDescriptor: (target, key) => {
          if (typeof key === "string") note(target, key);
          return Reflect.getOwnPropertyDescriptor(target, key);
        },
      }),
  );
}

/**
 * Work something out over a watched job: `run` gets the job with its Devices
 * and Typicals as Proxies, and what it read comes back with its answer. The
 * Proxies stop noting once `run` returns, so an answer that keeps one notes
 * nothing later.
 */
export function watchDeviceReads<Host extends { readonly devices: readonly Device[]; readonly typicals: readonly Typical[] }, T>(host: Host, run: (watched: Host) => T): { value: T; reads: DeviceReads } {
  const deviceSeen = new Map<string, Map<Read, unknown>>();
  const typicalSeen = new Map<string, Map<Read, unknown>>();
  const probes = new Map<string, Probe>();
  const outer = running;
  const mine: Running = { probes, host: host as object, paused: 0, devices: deviceSeen, typicals: typicalSeen };
  let done = false;
  const on = (): boolean => !done && running === mine && mine.paused === 0;
  const watched = { ...host, devices: watchList(host.devices, deviceSeen, on), typicals: watchList(host.typicals as readonly Item[], typicalSeen, on) as unknown as readonly Typical[] };
  mine.watched = watched;
  running = mine;
  try {
    const value = run(watched);
    return { value, reads: { devices: { ids: idsOf(host.devices), seen: deviceSeen }, typicals: { ids: idsOf(host.typicals), seen: typicalSeen }, probes } };
  } finally {
    done = true;
    running = outer;
    if (outer) mergeInto(outer, mine);
  }
}

/**
 * One answer every schedule worked out from the same job can share, such as
 * the cable runs the Cable Schedule, the BOM and the AV schedule each read.
 * Each schedule is watched on its own copy of the job, so a cache keyed on
 * the job it is handed missed every time: 15 to 22 ms each on the Sample
 * School, on every Typical edit (2026-10-22). This keys on the job itself and
 * notes, in each watch, the reads the answer took. The answer must be plain
 * data that holds no Device or Typical, since those would be another watch's
 * Proxies. `keyOf` lists what the answer depends on, the whole job by default.
 */
export function sharedAnswer<Host extends { readonly devices: readonly Device[]; readonly typicals: readonly Typical[] }, T>(work: (host: Host) => T, keyOf: (host: Host) => readonly unknown[] = jobKey): (host: Host) => T {
  let recent: { key: readonly unknown[]; value: T; reads: DeviceReads | null }[] = [];
  return (host) => {
    const now = running;
    // Only the watch's own copy stands for the job: a schedule may hand in a job of its own making.
    const job = (now && now.watched === host ? now.host : host) as Host;
    const key = keyOf(job);
    const hit = recent.find((one) => sameJob(one.key, key) && (one.reads || !now));
    if (hit) {
      if (hit.reads) noteReads(hit.reads);
      return hit.value;
    }
    let made: { value: T; reads: DeviceReads | null };
    if (now && job !== host) made = watchDeviceReads(job, work);
    // Asked outside any watch (the settle's own layout), the answer still notes its reads, so the schedules'
    // watches that ask next share it instead of working it out again (Watchung drag settle, 2026-11-15).
    else if (!now) made = watchDeviceReads(host, work);
    else made = { value: work(host), reads: null };
    recent = [{ key, ...made }, ...recent.filter((one) => !sameJob(one.key, key))].slice(0, 4);
    return made.value;
  };
}
