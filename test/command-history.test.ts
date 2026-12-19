import { beforeEach, describe, expect, it } from "vitest";
import { forgetCommands, pushRecent, recentBoost, recentCommandIds, rememberCommand, remembers, stepRecent, HISTORY_MAX } from "../src/shell/command-history.ts";
import { commandById, runCommand, searchCommands } from "../src/shell/command-registry.ts";
import { chromeState } from "../src/shell/chrome-state.ts";

describe("command line memory", () => {
  beforeEach(() => forgetCommands());

  it("keeps each command once, newest first, and caps the list", () => {
    let list: string[] = [];
    for (const id of ["tool:line", "tool:rect", "tool:line"]) list = pushRecent(list, id);
    expect(list).toEqual(["tool:line", "tool:rect"]);
    for (let n = 0; n < HISTORY_MAX + 5; n += 1) list = pushRecent(list, `cmd-${n}`);
    expect(list).toHaveLength(HISTORY_MAX);
    expect(list[0]).toBe(`cmd-${HISTORY_MAX + 4}`);
  });

  it("leaves out one-time snap picks and search hits", () => {
    expect(remembers("snap-override:end")).toBe(false);
    expect(remembers("find:device:abc")).toBe(false);
    expect(pushRecent(["tool:line"], "snap-override:mid")).toEqual(["tool:line"]);
  });

  it("Up steps to older commands and Down back to newer, stopping at the ends", () => {
    expect(stepRecent(0, "ArrowUp", 3)).toBe(1);
    expect(stepRecent(2, "ArrowUp", 3)).toBe(2);
    expect(stepRecent(1, "ArrowDown", 3)).toBe(0);
    expect(stepRecent(0, "ArrowDown", 3)).toBe(0);
    expect(stepRecent(4, "ArrowUp", 0)).toBe(0);
  });

  it("remembers what runCommand runs and still keeps Space's last command", () => {
    // "Snap on or off" runs anywhere; run it twice so the snap ends as it began.
    const snap = commandById("snap");
    const panel = commandById("panel:layers");
    expect(snap && panel).toBeTruthy();
    runCommand(snap!);
    runCommand(snap!);
    expect(recentCommandIds()).toEqual(["snap"]);
    expect(chromeState().lastCommand).toBe("snap");
    // A panel is remembered for Up, though Space does not repeat it.
    runCommand(panel!);
    expect(recentCommandIds()).toEqual(["panel:layers", "snap"]);
    expect(chromeState().lastCommand).toBe(null);
  });

  it("lifts a recent match without passing an exact short name", () => {
    rememberCommand("zoom:Zoom out");
    expect(recentBoost("zoom:Zoom out")).toBeGreaterThan(0);
    expect(recentBoost("zoom:Zoom in")).toBe(0);
    expect(searchCommands("zoom").map((c) => c.id)[0]).toBe("zoom:Zoom out");
    // The lift stays under the gap between ranking steps (an exact key scores 100, a name start 80).
    rememberCommand("panel:links");
    expect(recentBoost("panel:links")).toBeLessThan(5);
  });
});
