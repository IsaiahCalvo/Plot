/**
 * One editing tab per job (critique 5, finding 1). Excel and Visio lock an open
 * file; Google Docs shows the second window read-only. Plot does the same in
 * the browser: the tab that opens a job first holds a lock in localStorage,
 * refreshed every two seconds, and every other tab on that job opens read-only
 * until he chooses "Take over editing".
 *
 * BroadcastChannel carries the take-over so the holder can write its last
 * changes before it lets go. The heartbeat is the fallback: a holder that
 * finds someone else's name on its lock stops editing too.
 */

const KEY = "plot.lock.v1:";
const BEAT_MS = 2000;
const STALE_MS = 7000;
const HANDOVER_MS = 4000;

type LockRecord = { tabId: string; at: number };
type LockMessage = { type: "takeover" | "released"; path: string; from: string };

const tabId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

let held: string | null = null;
let watching: string | null = null;
let beat: number | undefined;
let channel: BroadcastChannel | null = null;
let onLost: (() => Promise<void> | void) | null = null;
let onFree: (() => void) | null = null;
const waiters = new Map<string, () => void>();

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

function post(message: LockMessage): void {
  channel?.postMessage(message);
}

function live(record: LockRecord | null): boolean {
  return record !== null && record.tabId !== tabId && Date.now() - record.at < STALE_MS;
}

async function lose(): Promise<void> {
  const path = held;
  if (!path) return;
  held = null;
  watching = path;
  await onLost?.();
  post({ type: "released", path, from: tabId });
}

function tick(): void {
  if (held) {
    const record = read(held);
    if (record && live(record)) {
      void lose();
      return;
    }
    write(held);
  } else if (watching && !live(read(watching))) {
    onFree?.();
  }
}

function listen(): void {
  if (channel || typeof BroadcastChannel === "undefined") return;
  channel = new BroadcastChannel("plot-job-lock");
  channel.onmessage = (event: MessageEvent<LockMessage>) => {
    const message = event.data;
    if (message.from === tabId) return;
    if (message.type === "takeover" && message.path === held) {
      void lose();
    } else if (message.type === "released") {
      waiters.get(message.path)?.();
      if (message.path === watching) onFree?.();
    }
  };
}

export const jobLock = {
  tabId,
  /** Hold the lock on this job, or learn that another tab does. */
  claim(path: string): "editor" | "readonly" {
    listen();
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
  /** Ask the holder to write and let go, then hold it here. */
  async takeOver(path: string): Promise<void> {
    listen();
    const released = new Promise<void>((resolve) => {
      waiters.set(path, resolve);
      window.setTimeout(resolve, live(read(path)) ? HANDOVER_MS : 0);
    });
    post({ type: "takeover", path, from: tabId });
    await released;
    waiters.delete(path);
    watching = null;
    held = path;
    write(path);
  },
  /** Let go: the job closed, or the tab is going away. */
  release(): void {
    if (held) {
      const path = held;
      clear(path);
      post({ type: "released", path, from: tabId });
    }
    held = null;
    watching = null;
  },
  holding(path: string | null): boolean {
    return path !== null && held === path;
  },
  onLost(handler: () => Promise<void> | void): void {
    onLost = handler;
  },
  onFree(handler: () => void): void {
    onFree = handler;
  },
};
