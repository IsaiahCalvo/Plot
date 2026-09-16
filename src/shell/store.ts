/**
 * The smallest possible observable value. Every cross-workstream state contract
 * in `src/shell/` is one of these, so a builder subscribes rather than reaching
 * into `main.ts`.
 */
export type Store<T> = {
  get(): T;
  set(value: T): void;
  onChange(listener: (value: T) => void): () => void;
};

export function createStore<T>(initial: T, equals: (a: T, b: T) => boolean = Object.is): Store<T> {
  let current = initial;
  const listeners = new Set<(value: T) => void>();
  return {
    get() {
      return current;
    },
    set(value) {
      if (equals(current, value)) {
        return;
      }
      current = value;
      for (const listener of listeners) {
        listener(current);
      }
    },
    onChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * A slot one workstream fills and the others call. The desk registers the
 * camera; the toolbar and the title block call it. Nobody imports the other's
 * module, so nobody has to edit it either.
 */
export type Slot<T> = {
  provide(value: T): () => void;
  peek(): T | null;
  require(): T;
};

export function createSlot<T>(name: string): Slot<T> {
  let held: T | null = null;
  return {
    provide(value) {
      held = value;
      return () => {
        if (held === value) {
          held = null;
        }
      };
    },
    peek() {
      return held;
    },
    require() {
      if (held === null) {
        throw new Error(`${name} has not been provided yet`);
      }
      return held;
    },
  };
}
