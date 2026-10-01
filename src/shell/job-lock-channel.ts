/**
 * The tabs' message line for the job lock. The lock itself is held by the
 * browser (Web Locks) or, where that is missing, by a heartbeat; this channel
 * only carries requests between tabs: "please save and let go" and "I let go".
 */

export type LockMessage = { type: "takeover" | "released"; path: string; from: string };

export const tabId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

let channel: BroadcastChannel | null = null;
const handlers = new Set<(message: LockMessage) => void>();

/** Start listening once; every handler hears every other tab's message. */
export function onLockMessage(handler: (message: LockMessage) => void): void {
  handlers.add(handler);
  if (channel || typeof BroadcastChannel === "undefined") return;
  channel = new BroadcastChannel("plot-job-lock");
  channel.onmessage = (event: MessageEvent<LockMessage>) => {
    const message = event.data;
    if (!message || message.from === tabId) return;
    for (const run of handlers) run(message);
  };
}

export function postLockMessage(type: LockMessage["type"], path: string): void {
  channel?.postMessage({ type, path, from: tabId } satisfies LockMessage);
}

/** Resolve when the tab holding `path` says it let go, or after `ms`. */
export function whenReleased(path: string, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(done, ms);
    function done(): void {
      window.clearTimeout(timer);
      handlers.delete(hear);
      resolve();
    }
    function hear(message: LockMessage): void {
      if (message.type === "released" && message.path === path) done();
    }
    onLockMessage(hear);
  });
}

/** What both lock kinds share with save-guard. */
export type JobLockBackend = {
  claim(path: string): Promise<"editor" | "readonly">;
  takeOver(path: string): Promise<void>;
  release(): void;
  holding(path: string | null): boolean;
};

export type LockEvents = {
  /** Another tab took the job: write what is pending, then stop editing. */
  lost(): Promise<void> | void;
  /** The tab that held the job let go of it. */
  free(): void;
};
