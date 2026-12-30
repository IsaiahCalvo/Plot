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
    if (this.fields === null) {
      this.fields = new Proxy(value, new FieldsWatch(this));
      this.watch.fieldsOf?.set(this.fields, this.item.id);
    }
    return this.fields;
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
type Watch = { running: Running | null; /** Each item's watched `fields`, by its item's id, where an answer may keep one (sharedOverItems). */ readonly fieldsOf?: WeakMap<object, string> };

const watchList = <T extends Item>(items: readonly T[], seen: Seen, watch: Watch): T[] => items.map((item) => new Proxy(item, new ItemWatch(item, seen, watch) as unknown as ProxyHandler<T>));

/**
 * Work something out over a watched job: `run` gets the job with its Devices
 * and Typicals as Proxies, and what it read comes back with its answer. The
 * Proxies stop noting once `run` returns, so an answer that keeps one notes
 * nothing later.
 */
export function watchDeviceReads<Host extends WatchHost, T>(host: Host, run: (watched: Host) => T, fieldsOf?: WeakMap<object, string>): { value: T; reads: DeviceReads } {
  const { reads, during, shut } = openWatch(host, fieldsOf);
  try {
    return { value: during(run), reads };
  } finally {
    shut();
    // Worked out inside another watch: the outer one read all it read too.
    running?.used.add(reads);
  }
}

type WatchHost = { readonly devices: readonly Device[]; readonly typicals: readonly Typical[] };

/** A watch that work can come back to: it notes only while `during` runs, and never again once `shut`. */
function openWatch<Host extends WatchHost>(host: Host, fieldsOf?: WeakMap<object, string>) {
  const deviceSeen = new Map<string, Map<Read, unknown>>();
  const typicalSeen = new Map<string, Map<Read, unknown>>();
  const probes = new Map<string, Probe>();
  const mine: Running = { id: (watches += 1), probes, host: host as object, paused: 0, used: new Set() };
  const watch: Watch = { running: mine, fieldsOf };
  const watched = { ...host, devices: watchList(host.devices, deviceSeen, watch), typicals: watchList(host.typicals as readonly Item[], typicalSeen, watch) as unknown as readonly Typical[] };
  mine.watched = watched;
  const reads: DeviceReads = { devices: { ids: listOf(host.devices).ids, seen: deviceSeen }, typicals: { ids: listOf(host.typicals as readonly Item[]).ids, seen: typicalSeen }, probes, used: mine.used };
  return {
    reads,
    during<T>(run: (watched: Host) => T): T {
      const outer = running;
      running = mine;
      try {
        return run(watched);
      } finally {
        running = outer;
      }
    },
    shut(): void {
      watch.running = null;
    },
  };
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
 *
 * `work` may be a generator that stops at each point where a turn may end: `warm` then does it bit by bit in idle
 * time, and whoever asks before it is done finishes the rest. The cable runs of 1,500 Devices held a press made
 * meanwhile for 250 ms (KAL-1016).
 */
export function sharedAnswer<Host extends { readonly devices: readonly Device[]; readonly typicals: readonly Typical[] }, T>(
  work: (host: Host) => T | Generator<void, T>,
  keyOf: (host: Host) => readonly unknown[] = jobKey,
): ((host: Host) => T) & { warm(host: Host, more: () => boolean): boolean } {
  /** An answer begun in idle time (`warm`), with the work that is left of it. */
  let begun: { readonly key: readonly unknown[]; readonly watch: ReturnType<typeof openWatch<Host>>; readonly left: Iterator<void, T> } | null = null;
  const make = (job: Host, key: readonly unknown[]): { value: T; reads: DeviceReads } => {
    const on = begun && sameJob(begun.key, key) ? begun : null;
    if (!on) return watchDeviceReads(job, (watched) => finish(work(watched)));
    begun = null;
    try {
      return { value: on.watch.during(() => finish(on.left)), reads: on.watch.reads };
    } finally {
      on.watch.shut();
      running?.used.add(on.watch.reads);
    }
  };
  type Kept = { readonly key: readonly unknown[]; readonly devices: readonly Device[]; readonly typicals: readonly Typical[]; readonly value: T; readonly reads: DeviceReads | null };
  let recent: Kept[] = [];
  const keep = (key: readonly unknown[], job: Host, value: T, reads: DeviceReads | null): void => {
    recent = [{ key, devices: job.devices, typicals: job.typicals, value, reads }, ...recent.filter((one) => !sameJob(one.key, key))].slice(0, 4);
  };
  /**
   * An answer for a job that differs only in Devices and Typicals, in parts the answer never read, is the answer for this
   * one too. The first look at a Page keeps where its tags sit on each Device: every closet, cable and wall of a job
   * of 1,500 Devices was worked out again for that, 0.7 s of idle time a Page (KAL-1016).
   */
  const unread = (key: readonly unknown[], job: Host): Kept | undefined => recent.find((one) => one.reads !== null && one.key.length === key.length
    && one.key.every((part, i) => part === key[i] || (part === one.devices && key[i] === job.devices) || (part === one.typicals && key[i] === job.typicals))
    && sameReads(one.reads, job));
  // The very job asked last, in the same watch: asked once per Device or cable, its key was built and compared
  // thousands of times on each edit of a big job (KAL-981). Its reads are already noted in that watch.
  let last: { host: WeakRef<Host>; watch: number; value: T } | null = null;
  const answer = (host: Host, value: T): T => {
    last = { host: new WeakRef(host), watch: running?.id ?? 0, value };
    return value;
  };
  const ask = (host: Host): T => {
    const now = running;
    if (last && last.watch === (now?.id ?? 0) && last.host.deref() === host) return last.value;
    // Only the watch's own copy stands for the job: a schedule may hand in a job of its own making.
    const job = (now && now.watched === host ? now.host : host) as Host;
    const key = keyOf(job);
    let hit = recent.find((one) => sameJob(one.key, key) && (one.reads || !now));
    if (!hit && (!now || job !== host)) {
      hit = unread(key, job);
      if (hit) keep(key, job, hit.value, hit.reads);
    }
    if (hit) {
      if (hit.reads) noteReads(hit.reads);
      return answer(host, hit.value);
    }
    let made: { value: T; reads: DeviceReads | null };
    if (now && job !== host) made = make(job, key);
    // Asked outside any watch (the settle's own layout), the answer still notes its reads, so the schedules'
    // watches that ask next share it instead of working it out again (Watchung drag settle, 2026-11-15).
    else if (!now) made = make(host, key);
    else made = { value: finish(work(host)), reads: null };
    keep(key, job, made.value, made.reads);
    return answer(host, made.value);
  };
  /** Do a turn's worth of the answer ahead of time. True while there is more of it to do. */
  ask.warm = (host: Host, more: () => boolean): boolean => {
    const key = keyOf(host);
    if (running || recent.some((one) => one.reads && sameJob(one.key, key))) return false;
    const hit = unread(key, host);
    if (hit) {
      keep(key, host, hit.value, hit.reads);
      return false;
    }
    if (!begun || !sameJob(begun.key, key)) {
      begun?.watch.shut();
      const watch = openWatch(host);
      begun = { key, watch, left: watch.during((watched) => inTurns(work(watched))) };
    }
    const { watch, left } = begun;
    let step = watch.during(() => left.next());
    while (!step.done && more()) step = watch.during(() => left.next());
    if (!step.done) return true;
    begun = null;
    watch.shut();
    keep(key, host, step.value, watch.reads);
    return false;
  };
  return ask;
}

const isTurns = <T>(work: T | Generator<void, T>): work is Generator<void, T> => typeof work === "object" && work !== null && Symbol.iterator in work && "next" in work;
function* inTurns<T>(work: T | Generator<void, T>): Generator<void, T> {
  return isTurns(work) ? yield* work : work;
}
/** What is left of an answer, in one go. */
function finish<T>(work: T | Iterator<void, T>): T {
  if (!isTurns(work as T | Generator<void, T>)) return work as T;
  const left = work as Iterator<void, T>;
  let step = left.next();
  while (!step.done) step = left.next();
  return step.value;
}

/** Parts of an answer known to hold no Device or Typical at any depth: a maker's part, a Typical's wiring. Never copied, and looked through once. */
const holdsNoItem = new WeakSet<object>();

/**
 * `value` with each Device and Typical in it swapped by `swap`, for its place in another job's lists. A part that
 * holds none is the same object as before, and a part met twice is one part in the copy too.
 */
function withItems<T>(value: T, swap: (item: object) => object | undefined): T {
  const made = new Map<object, object>();
  const go = (part: unknown): unknown => {
    if (typeof part !== "object" || part === null || holdsNoItem.has(part)) return part;
    const done = made.get(part);
    if (done) return done;
    let out: object = swap(part) ?? part;
    if (out === part) {
      if (Array.isArray(part)) {
        const next = part.map(go);
        if (next.some((one, at) => one !== part[at])) out = next;
      } else if (part instanceof Map) {
        const next = [...part].map(([key, one]) => [go(key), go(one)] as const);
        if ([...part].some(([key, one], at) => next[at]![0] !== key || next[at]![1] !== one)) out = new Map(next);
      } else if (part instanceof Set) {
        const next = [...part].map(go);
        if ([...part].some((one, at) => next[at] !== one)) out = new Set(next);
      } else {
        let next: Record<string, unknown> | null = null;
        for (const [name, one] of Object.entries(part)) {
          const now = go(one);
          if (now !== one) (next ??= { ...part })[name] = now;
        }
        if (next) out = next;
      }
      if (out === part) holdsNoItem.add(part);
    }
    made.set(part, out);
    return out;
  };
  return go(value) as T;
}

/**
 * As `sharedAnswer`, for an answer that does hold Devices and Typicals (the panel layout): it is worked out once over
 * the job itself, and each watch gets it with its own watched Devices in it, so what it reads of them is noted there.
 * Worked out in each schedule's own watch, the panel layout was 1.4 of the 3.5 seconds the schedules of a job of
 * 1,500 Devices take after an edit (KAL-1016). An edit that changes nothing it read keeps it. `restOf` lists what it
 * reads of the job beside the two lists. The answer is plain data and must have no part worked out later.
 */
export function sharedOverItems<Host extends { readonly devices: readonly Device[]; readonly typicals: readonly Typical[] }, T extends object>(
  work: (host: Host) => T,
  restOf: (host: Host) => readonly unknown[],
): (host: Host) => T {
  type Made = { readonly rest: readonly unknown[]; readonly reads: DeviceReads; readonly value: T; readonly at: WeakMap<object, readonly [list: "devices" | "typicals", at: number]>; readonly fieldsOf: WeakMap<object, string>; readonly given: WeakMap<object, { readonly typicals: object; readonly value: T }> };
  let recent: Made[] = [];
  let making = false;
  return (host) => {
    const now = running;
    // Asked for on the way to itself (homing asks where a door lands): that one is worked out on the spot.
    if (making || (now && now.watched !== host)) return work(host);
    const job = (now ? now.host : host) as Host;
    const rest = restOf(job);
    let made = recent.find((one) => sameJob(one.rest, rest) && sameReads(one.reads, job));
    if (!made) {
      making = true;
      try {
        const at: Made["at"] = new WeakMap();
        const fieldsOf: Made["fieldsOf"] = new WeakMap();
        const { value, reads } = watchDeviceReads(job, (watched) => {
          for (const list of [watched, job]) {
            list.devices.forEach((item, index) => at.set(item, ["devices", index]));
            list.typicals.forEach((item, index) => at.set(item, ["typicals", index]));
          }
          return work(watched);
        }, fieldsOf);
        made = { rest, reads, value, at, fieldsOf, given: new WeakMap() };
        recent = [made, ...recent].slice(0, 3);
      } finally {
        making = false;
      }
    } else if (now) noteReads(made.reads);
    const known = made.given.get(host.devices);
    let given = known?.typicals === host.typicals ? known.value : undefined;
    if (!given) {
      const { at, fieldsOf } = made;
      let byId: Map<string, Device> | null = null;
      given = withItems(made.value, (part) => {
        const place = at.get(part);
        if (place) return host[place[0]][place[1]];
        const id = fieldsOf.get(part);
        if (id === undefined) return undefined;
        byId ??= new Map(host.devices.map((item) => [item.id, item]));
        return byId.get(id)?.fields;
      });
      made.given.set(host.devices, { typicals: host.typicals, value: given });
    }
    return given;
  };
}
