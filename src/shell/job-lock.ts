/**
 * One editing tab per job (critique 5, finding 1; critique 7, two tabs). Excel
 * and Visio lock an open file; Google Docs shows the second window read-only.
 * Plot asks the browser for the same thing: the Web Locks API
 * (`navigator.locks`) holds a lock named after the job file for as long as the
 * tab holds it, and lets go when the tab closes or crashes. There is no timer,
 * so a tab left in the background keeps the job until he chooses otherwise.
 *
 * Another tab asks with `ifAvailable`; refused, it opens read-only and queues a
 * quiet request that is granted the moment the holder lets go, so it can say
 * "the other tab closed this job". "Take over editing" first asks the holder,
 * over BroadcastChannel, to write its last changes and let go, then takes the
 * lock with `steal` in case that tab cannot answer. A holder whose lock is
 * stolen hears it from the browser (its request is aborted) and turns
 * read-only.
 *
 * Without Web Locks (plain http from another machine) the heartbeat lock in
 * `job-lock-heartbeat.ts` stands in.
 */
import { heartbeatLock } from "./job-lock-heartbeat.ts";
import { onLockMessage, postLockMessage, tabId, whenReleased, type JobLockBackend, type LockEvents } from "./job-lock-channel.ts";

const HANDOVER_MS = 4000;
const lockName = (path: string): string => `plot-job:${path}`;

type Locks = NonNullable<Navigator["locks"]>;

export function webLock(locks: Locks, events: LockEvents): JobLockBackend {
  let held: string | null = null;
  /** Ends the held request's callback, which lets go of the lock. */
  let letGo: (() => void) | null = null;
  let watching: string | null = null;
  let watchStop: AbortController | null = null;
  let generation = 0;

  function stopWatching(): void {
    watchStop?.abort();
    watchStop = null;
    watching = null;
  }

  /** Ask for the lock; true once it is held here. */
  function hold(path: string, steal: boolean): Promise<boolean> {
    const mine = ++generation;
    return new Promise<boolean>((resolve) => {
      const options: LockOptions = steal ? { steal: true } : { ifAvailable: true };
      locks
        .request(lockName(path), options, async (lock) => {
          if (!lock) return resolve(false);
          let end!: () => void;
          const ended = new Promise<void>((done) => (end = done));
          held = path;
          letGo = end;
          resolve(true);
          await ended;
        })
        .catch(() => {
          // Aborted: another tab stole the lock.
          resolve(false);
          if (mine !== generation || held !== path) return;
          held = null;
          letGo = null;
          if (handingOver === path) {
            // The steal this tab was waiting for: it saved already.
            handingOver = null;
            watch(path);
          } else {
            void lose(path, false);
          }
        });
    });
  }

  /**
   * Asked to let go: save while the lock is still ours, say so, and hold on
   * until the other tab steals it. Letting go first would let a waiting read-only
   * tab (this one's own watch included) slip in between.
   */
  let handingOver: string | null = null;

  /** Wait quietly for the holder to let go. */
  function watch(path: string): void {
    stopWatching();
    const stop = new AbortController();
    watchStop = stop;
    watching = path;
    locks
      .request(lockName(path), { signal: stop.signal }, async () => undefined)
      .then(() => {
        if (watchStop === stop && watching === path && held === null) events.free();
      })
      .catch(() => undefined);
  }

  function drop(): void {
    const end = letGo;
    held = null;
    letGo = null;
    end?.();
  }

  async function lose(path: string, stillHeld: boolean): Promise<void> {
    await events.lost();
    postLockMessage("released", path);
    if (!stillHeld) {
      watch(path);
      return;
    }
    // A taker that never steals (closed meanwhile) must not leave the job locked.
    window.setTimeout(() => {
      if (handingOver !== path || held !== path) return;
      handingOver = null;
      generation += 1;
      drop();
      watch(path);
    }, HANDOVER_MS + 2000);
  }

  onLockMessage((message) => {
    if (message.type === "takeover" && message.path === held && handingOver !== held) {
      handingOver = held;
      void lose(held, true);
    }
  });

  return {
    async claim(path) {
      if (held === path) return "editor";
      if (held) drop();
      stopWatching();
      if (await hold(path, false)) return "editor";
      watch(path);
      return "readonly";
    },
    async takeOver(path) {
      stopWatching();
      const state = await locks.query().catch(() => null);
      const busy = state?.held?.some((lock) => lock.name === lockName(path)) ?? true;
      postLockMessage("takeover", path);
      if (busy) await whenReleased(path, HANDOVER_MS);
      await hold(path, true);
    },
    release() {
      const path = held;
      generation += 1;
      handingOver = null;
      drop();
      stopWatching();
      if (path) postLockMessage("released", path);
    },
    holding: (path) => path !== null && held === path,
  };
}

let handlers: LockEvents = { lost: () => undefined, free: () => undefined };
const events: LockEvents = { lost: () => handlers.lost(), free: () => handlers.free() };
let backend: JobLockBackend | null = null;

function pick(): JobLockBackend {
  if (backend) return backend;
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  backend = locks && typeof locks.request === "function" ? webLock(locks, events) : heartbeatLock(events);
  return backend;
}

export const jobLock = {
  tabId,
  /** Hold the lock on this job, or learn that another tab does. */
  claim: (path: string): Promise<"editor" | "readonly"> => pick().claim(path),
  /** Ask the holder to write and let go, then hold it here. */
  takeOver: (path: string): Promise<void> => pick().takeOver(path),
  /** Let go: the job closed, or the tab is going away. */
  release: (): void => pick().release(),
  holding: (path: string | null): boolean => pick().holding(path),
  onLost(handler: () => Promise<void> | void): void {
    handlers = { ...handlers, lost: handler };
  },
  onFree(handler: () => void): void {
    handlers = { ...handlers, free: handler };
  },
};
