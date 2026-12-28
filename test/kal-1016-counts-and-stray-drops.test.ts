import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rowCount, TOTALS_HEADING, type SetTable } from "../src/document/set-schedules/table.ts";
import { watchStrayDrops } from "../src/shell/stray-drop.ts";

describe("a table's own sums are no Blocks", () => {
  it("counts the clocks and not the lines under Totals", () => {
    const row = (cell: string) => ({ deviceIds: [], cells: [cell] });
    const table: SetTable = { title: "Clock Schedule", columns: [], groups: [{ heading: "", rows: [row("CW-1-01"), row("CW-1-02")] }, { heading: TOTALS_HEADING, rows: [row("16 in clock faces")] }] };
    expect(rowCount(table)).toBe(2);
  });
});

describe("a file let go where nothing takes it", () => {
  const page = new EventTarget();
  watchStrayDrops(page);

  function drag(type: "dragover" | "drop", types: string[], from: object = {}) {
    const event = Object.assign(new Event(type, { cancelable: true }), { dataTransfer: { types, dropEffect: "copy" } });
    Object.defineProperty(event, "composedPath", { value: () => [from] });
    page.dispatchEvent(event);
    return event;
  }

  it("never opens in the browser", () => {
    const over = drag("dragover", ["Files"]);
    expect(over.defaultPrevented).toBe(true);
    expect(over.dataTransfer.dropEffect).toBe("none");
    expect(drag("drop", ["Files"]).defaultPrevented).toBe(true);
  });

  it("leaves a place that takes files, a file picker and Plot's own drags alone", () => {
    expect(taken()).toBe("copy");
    expect(drag("drop", ["Files"], { tagName: "INPUT", type: "file", disabled: false }).defaultPrevented).toBe(false);
    expect(drag("dragover", ["text/plain"]).defaultPrevented).toBe(false);
  });

  /** The plan answers the drag before the window hears it. */
  function taken(): string {
    const event = Object.assign(new Event("dragover", { cancelable: true }), { dataTransfer: { types: ["Files"], dropEffect: "copy" } });
    const first = new EventTarget();
    first.addEventListener("dragover", (heard) => heard.preventDefault());
    watchStrayDrops(first);
    first.dispatchEvent(event);
    return event.dataTransfer.dropEffect;
  }
});

/** With Export PDF open, P picked the pen and Alt+2 opened Layers on the page behind the window. */
describe("a window open over the page keeps the keys", () => {
  const code = (path: string): string => readFileSync(path, "utf8");
  const part = (path: string, from: string, to: string): string => {
    const text = code(path);
    const start = text.indexOf(from);
    expect(start, `${path}: ${from}`).toBeGreaterThan(-1);
    return text.slice(start, text.indexOf(to, start));
  };

  it("letters, panel keys, Find, page steps and pane steps wait for it to shut", () => {
    expect(part("src/main.ts", "function typeAnywhere", "const pill")).toContain("modalShown()");
    expect(part("src/shell/bind-chrome.ts", "function bindKeys", '"left-panel"')).toContain('event.key !== "Escape" && modalShown()');
    expect(part("src/sheet/find-ui.ts", "export function installFind", '"grid-replace"')).toContain("modalShown()");
    expect(part("src/shell/sheet-strip.ts", "function onKey(", "preventDefault")).toContain("modalShown()");
    expect(part("src/shell/split-view.ts", '"prev-pane"', "preventDefault")).toContain("modalShown()");
  });
});
