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
  /**
   * The reads of each answer the watch used that was worked out in a watch of its own (the cable runs, the tag
   * numbers). Held by reference: copied into every schedule's own list, they were a tenth of each edit on a job of
   * 1,825 Devices (KAL-981), and checked here once for all the schedules that used them.
   */
  readonly used: ReadonlySet<DeviceReads>;
};

type Item = { readonly id: string; readonly fields?: Readonly<Record<string, string | undefined>> };

function valueOf(item: Item, read: Read): unknown {
  if (read === "*") return item;
  if (read === "fields?") return Boolean(item.fields);
  if (read.startsWith("fields.")) return item.fields?.[read.slice(7)];
  return (item as unknown as Record<string, unknown>)[read];
}

type Listed = { readonly ids: string; readonly byId: ReadonlyMap<string, Item> };
const listed = new WeakMap<readonly Item[], Listed>();
/** A list's ids and its items by id, made once: every kept schedule is checked against the same list. */
function listOf(items: readonly Item[]): Listed {
  let known = listed.get(items);
  if (!known) listed.set(items, (known = { ids: items.map((item) => item.id).join("\u0001"), byId: new Map(items.map((item) => [item.id, item])) }));
  return known;
}

function sameList(reads: ListReads, items: readonly Item[]): boolean {
  const { ids, byId } = listOf(items);
  if (ids !== reads.ids) return false;
  for (const [id, seen] of reads.seen) {
    const item = byId.get(id);
    if (!item) return false;
    for (const [read, value] of seen) if (valueOf(item, read) !== value) return false;
  }
  return true;
}

/** A kept answer used inside a watch: the watch read what it read. */
export function noteReads(reads: DeviceReads): void {
  running?.used.add(reads);
}

type ReadHost = { readonly devices: readonly Device[]; readonly typicals: readonly Typical[] };
/** Each kept answer's last check: a dozen schedules use the same one. */
const checked = new WeakMap<DeviceReads, { readonly host: WeakRef<ReadHost>; readonly same: boolean }>();

/** True when every read sees the same value in this job, and every probe gives the same answer. */
export function sameReads(reads: DeviceReads, host: ReadHost): boolean {
  const known = checked.get(reads);
  if (known && known.host.deref() === host) return known.same;
  const same = sameReadsNow(reads, host);
  checked.set(reads, { host: new WeakRef(host), same });
  return same;
}

function sameReadsNow(reads: DeviceReads, host: ReadHost): boolean {
  if (!sameList(reads.devices, host.devices) || !sameList(reads.typicals, host.typicals)) return false;
  for (const probe of reads.probes.values()) if ((probe.ask as (host: object) => unknown)(host) !== probe.answer) return false;
  for (const one of reads.used) if (!sameReads(one, host)) return false;
  return true;
}

/** The watch running now: its probes and the job as it really is. */
type Running = { readonly id: number; probes: Map<string, Probe>; host: object; watched?: object; readonly used: Set<DeviceReads>; paused: number };

let running: Running | null = null;
let watches = 0;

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

const fieldReads = new Map<string, Read>();
const fieldRead = (key: string): Read => {
  let read = fieldReads.get(key);
  if (read === undefined) fieldReads.set(key, (read = `fields.${key}`));
  return read;
};

type Seen = Map<string, Map<Read, unknown>>;

/**
 * One watched Device or Typical. Each keeps its own list of reads at hand, and a watch asks for the same property many
 * times over: looking the list up by id on every read was a fifth of each edit on a job of 1,825 Devices (KAL-981).
 * The items are plain data, so a property is read straight off the item.
 */
class ItemWatch implements ProxyHandler<Item> {
  readonly item: Item;
  readonly seen: Seen;
  readonly watch: Watch;
  mine: Map<Read, unknown> | null = null;
  fields: object | null = null;
  constructor(item: Item, seen: Seen, watch: Watch) {
    this.item = item;
    this.seen = seen;
    this.watch = watch;
  }
  on(): boolean {
    return running === this.watch.running && running !== null && running.paused === 0;
  }
  /** Two items with one id share one list, as `sameList` reads them back by id. */
  list(): Map<Read, unknown> {
    let mine = this.mine;
    if (mine === null) {
      mine = this.seen.get(this.item.id) ?? null;
      if (mine === null) this.seen.set(this.item.id, (mine = new Map()));
      this.mine = mine;
    }
    return mine;
  }
  note(read: Read, value: unknown): void {
    if (!this.on()) return;
    const mine = this.list();
    if (!mine.has(read)) mine.set(read, value);
  }
  get(target: Item, key: string | symbol): unknown {
    const value = (target as unknown as Record<string | symbol, unknown>)[key];
    if (typeof key !== "string") return value;
    if (key !== "fields") {
      this.note(key, value);
      return value;
    }
    // A Device's fields are watched key by key: a schedule that reads only Location keeps when Model changes.
    this.note("fields?", Boolean(value));
    if (!value || typeof value !== "object" || !this.on()) return value;
    return (this.fields ??= new Proxy(value, new FieldsWatch(this)));
  }
  has(target: Item, key: string | symbol): boolean {
    if (typeof key === "string") this.note(key, valueOf(target, key));
    return Reflect.has(target, key);
  }
  ownKeys(target: Item): (string | symbol)[] {
    this.note("*", target);
    return Reflect.ownKeys(target);
  }
  getOwnPropertyDescriptor(target: Item, key: string | symbol): PropertyDescriptor | undefined {
    if (typeof key === "string") this.note(key, valueOf(target, key));
    return Reflect.getOwnPropertyDescriptor(target, key);
  }
}

class FieldsWatch implements ProxyHandler<object> {
  readonly of: ItemWatch;
  constructor(of: ItemWatch) {
    this.of = of;
  }
  get(target: object, key: string | symbol): unknown {
    const value = (target as Record<string | symbol, unknown>)[key];
    if (typeof key === "string") this.of.note(fieldRead(key), value);
    return value;
  }
  has(target: object, key: string | symbol): boolean {
    if (typeof key === "string") this.of.note(fieldRead(key), (target as Record<string, unknown>)[key]);
    return Reflect.has(target, key);
  }
  ownKeys(target: object): (string | symbol)[] {
    this.of.note("fields", target);
    return Reflect.ownKeys(target);
  }
  getOwnPropertyDescriptor(target: object, key: string | symbol): PropertyDescriptor | undefined {
    if (typeof key === "string") this.of.note(fieldRead(key), (target as Record<string, unknown>)[key]);
    return Reflect.getOwnPropertyDescriptor(target, key);
  }
}

/** A watch's own mark on its Proxies: they note only while it runs. */
type Watch = { running: Running | null };

const watchList = <T extends Item>(items: readonly T[], seen: Seen, watch: Watch): T[] => items.map((item) => new Proxy(item, new ItemWatch(item, seen, watch) as unknown as ProxyHandler<T>));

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
  const mine: Running = { id: (watches += 1), probes, host: host as object, paused: 0, used: new Set() };
  const watch: Watch = { running: mine };
  const watched = { ...host, devices: watchList(host.devices, deviceSeen, watch), typicals: watchList(host.typicals as readonly Item[], typicalSeen, watch) as unknown as readonly Typical[] };
  mine.watched = watched;
  running = mine;
  const reads: DeviceReads = { devices: { ids: listOf(host.devices).ids, seen: deviceSeen }, typicals: { ids: listOf(host.typicals as readonly Item[]).ids, seen: typicalSeen }, probes, used: mine.used };
  try {
    return { value: run(watched), reads };
  } finally {
    watch.running = null;
    running = outer;
    // Worked out inside another watch: the outer one read all it read too.
    outer?.used.add(reads);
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
  // The very job asked last, in the same watch: asked once per Device or cable, its key was built and compared
  // thousands of times on each edit of a big job (KAL-981). Its reads are already noted in that watch.
  let last: { host: WeakRef<Host>; watch: number; value: T } | null = null;
  const answer = (host: Host, value: T): T => {
    last = { host: new WeakRef(host), watch: running?.id ?? 0, value };
    return value;
  };
  return (host) => {
    const now = running;
    if (last && last.watch === (now?.id ?? 0) && last.host.deref() === host) return last.value;
    // Only the watch's own copy stands for the job: a schedule may hand in a job of its own making.
    const job = (now && now.watched === host ? now.host : host) as Host;
    const key = keyOf(job);
    const hit = recent.find((one) => sameJob(one.key, key) && (one.reads || !now));
    if (hit) {
      if (hit.reads) noteReads(hit.reads);
      return answer(host, hit.value);
    }
    let made: { value: T; reads: DeviceReads | null };
    if (now && job !== host) made = watchDeviceReads(job, work);
    // Asked outside any watch (the settle's own layout), the answer still notes its reads, so the schedules'
    // watches that ask next share it instead of working it out again (Watchung drag settle, 2026-11-15).
    else if (!now) made = watchDeviceReads(host, work);
    else made = { value: work(host), reads: null };
    recent = [{ key, ...made }, ...recent.filter((one) => !sameJob(one.key, key))].slice(0, 4);
    return answer(host, made.value);
  };
}
