/**
 * The listeners the desk's bind puts on the chrome, taken off together.
 *
 * `bindDesk` binds the desk and also chrome around it: dock tools, the Layers
 * list, the command bar, Calibrate. A full paint threw all of those nodes
 * away, so binding again was safe. A Sheet switch now keeps the chrome and
 * binds only the desk again (sheet-paint.ts, BUGHUNT-1 finding 11). For that,
 * every listener added while the desk binds carries one abort signal, and the
 * next desk bind aborts them first, so a kept dock button never gets its
 * click twice.
 *
 * Only listeners on nodes inside the app root are tagged. Window and document
 * listeners keep the teardowns their own modules give them.
 */

let root: Node | null = null;
let generation: AbortController | null = null;
let depth = 0;
let installed = false;

type ListenerOptions = boolean | AddEventListenerOptions | undefined;

function withSignal(options: ListenerOptions, signal: AbortSignal): AddEventListenerOptions {
  if (options === undefined) return { signal };
  if (typeof options === "boolean") return { capture: options, signal };
  const own = options.signal;
  return { ...options, signal: own ? AbortSignal.any([own, signal]) : signal };
}

function install(): void {
  if (installed || typeof EventTarget === "undefined") return;
  installed = true;
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, listener: EventListenerOrEventListenerObject | null, options?: ListenerOptions): void {
    if (depth > 0 && generation && root && this instanceof Node && root.contains(this)) {
      add.call(this, type, listener, withSignal(options, generation.signal));
      return;
    }
    add.call(this, type, listener, options);
  };
}

/** Run the desk's bind: the last desk bind's listeners come off first, and this one's are tagged. */
export function bindDeskScope<T>(app: Node, bind: () => T): T {
  install();
  releaseDeskScope();
  generation = new AbortController();
  return inDeskScope(app, bind);
}

/** Release listeners and the root when the drawing desk closes. */
export function releaseDeskScope(): void {
  generation?.abort();
  generation = null;
  root = null;
}

/** Bind more for the same desk (a patched Layers list): tagged with this desk's bind, nothing aborted. */
export function inDeskScope<T>(app: Node, bind: () => T): T {
  install();
  root = app;
  depth += 1;
  try {
    return bind();
  } finally {
    depth -= 1;
  }
}
