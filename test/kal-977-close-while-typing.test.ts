import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { openBigKeeps } from "../src/demo/demo-idb.ts";
import { jsonBody, valueOfBody } from "../src/document/save-body.ts";

/** #942: words typed in a box or a schedule cell were dropped when the tab closed or reloaded. The whole path runs in scripts/close-while-typing-walk.mjs. */

/** A database whose page stops for good right after a write is asked for: only a committed write lands. */
function closingPageDb(): { factory: IDBFactory; landed: Map<string, unknown> } {
  const landed = new Map<string, unknown>();
  const later = <T>(result: T): IDBRequest<T> => {
    const req = { result, onsuccess: null } as unknown as IDBRequest<T>;
    queueMicrotask(() => req.onsuccess?.({} as Event));
    return req;
  };
  const db = {
    objectStoreNames: { contains: () => true },
    transaction: () => {
      const asked: [string, unknown][] = [];
      return {
        objectStore: () => ({
          get: () => later(undefined),
          getAll: () => later([]),
          getAllKeys: () => later([]),
          put: (value: unknown, key: string) => void asked.push([key, value]),
        }),
        commit: () => { for (const [key, value] of asked) landed.set(key, value); },
      };
    },
  };
  return { landed, factory: { open: () => later(db) } as unknown as IDBFactory };
}

describe("closing the tab while typing", () => {
  it("the last save's write is committed at once, with no turn of the page after it", async () => {
    const { factory, landed } = closingPageDb();
    const keeps = await openBigKeeps(["jobs"], { fail: () => undefined, ok: () => undefined }, { indexedDB: factory });
    keeps.setItem("jobs", "the last save");
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    expect(landed.get("jobs")).toBe("the last save");
  });

  it("a save's body gives back what it was made from without reading the Blob", () => {
    const value = { document: { name: "Maple", plan: "A".repeat(70_000) } };
    expect(valueOfBody(jsonBody(value))).toBe(value);
    expect(valueOfBody(new Blob(["{}"]))).toBeUndefined();
  });

  it("a page being left puts the open box and the open schedule cell in the job before it saves", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    const leaving = main.slice(main.indexOf('window.addEventListener("beforeunload"'));
    const order = ["finishScheduleTyping();", "if (typingNotSaved())", "flushPendingFieldSave()", "waitingForPaint"].map((words) => leaving.indexOf(words));
    expect(order.every((at, i) => at > 0 && at < 2000 && (i === 0 || at > order[i - 1]!))).toBe(true);
  });
});
