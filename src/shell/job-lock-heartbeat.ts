/**
 * The fallback lock, for a browser without Web Locks (`navigator.locks` is
 * missing on plain http from another machine, e.g. a phone on the LAN). The
 * tab that opens a job first writes its id in localStorage every two seconds;
 * another tab reads a fresh record as "held". A background tab's timer can be
 * throttled, so this is only used where the browser offers nothing better; the
 * file's revision check still refuses a stale save.
 */
import { onLockMessage, postLockMessage, tabId, whenReleased, type JobLockBackend, type LockEvents } from "./job-lock-channel.ts";

const KEY = "plot.lock.v1:";
const BEAT_MS = 2000;
const STALE_MS = 7000;
const HANDOVER_MS = 4000;

type LockRecord = { tabId: string; at: number };

function read(path: string): LockRecord | null {
  try {
    const raw = localStorage.getItem(KEY + path);
    return raw ? (JSON.parse(raw) as LockRecord) : null;
  } catch {
    return null;
  }
}

function write(path: string): void {
  try {
    localStorage.setItem(KEY + path, JSON.stringify({ tabId, at: Date.now() } satisfies LockRecord));
  } catch {
    // Storage blocked: the file revision check still refuses a stale save.
  }
}

function clear(path: string): void {
  try {
    if (read(path)?.tabId === tabId) localStorage.removeItem(KEY + path);
  } catch {
    // Nothing to clear.
  }
}

function live(record: LockRecord | null): boolean {
  return record !== null && record.tabId !== tabId && Date.now() - record.at < STALE_MS;
}

/**
 * Nobody holds the job: no record, or one gone stale. This tab's own fresh
 * record is not free: it is the one it just handed over, and the taker writes
 * its own as soon as this tab has saved and let go.
 */
function vacant(record: LockRecord | null): boolean {
  return record === null || Date.now() - record.at >= STALE_MS;
}

export function heartbeatLock(events: LockEvents): JobLockBackend {
  let held: string | null = null;
  let watching: string | null = null;
  let beat: number | undefined;

  async function lose(): Promise<void> {
    const path = held;
    if (!path) return;
    held = null;
    watching = path;
    await events.lost();
    postLockMessage("released", path);
  }

  function tick(): void {
    if (held) {
      if (live(read(held))) {
        void lose();
        return;
      }
      write(held);
    } else if (watching && vacant(read(watching))) {
      events.free();
    }
  }

  onLockMessage((message) => {
    if (message.type === "takeover" && message.path === held) void lose();
    else if (message.type === "released" && message.path === watching) events.free();
  });

  return {
    async claim(path) {
      if (held && held !== path) clear(held);
      held = null;
      watching = null;
      window.clearInterval(beat);
      beat = window.setInterval(tick, BEAT_MS);
      if (live(read(path))) {
        watching = path;
        return "readonly";
      }
      held = path;
      write(path);
      return "editor";
    },
    async takeOver(path) {
      // Stop watching first: the holder's "released" answers this request,
      // and must not read here as "the other tab closed this job".
      watching = null;
      const busy = live(read(path));
      postLockMessage("takeover", path);
      if (busy) await whenReleased(path, HANDOVER_MS);
      held = path;
      write(path);
    },
    release() {
      if (held) {
        clear(held);
        postLockMessage("released", held);
      }
      held = null;
      watching = null;
    },
    holding: (path) => path !== null && held === path,
  };
}
