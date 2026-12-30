import { describe, expect, it } from "vitest";
import { allCommands, exactShortName, registerCommand, searchCommands, spaceRuns } from "../src/shell/command-registry.ts";
import { armTool } from "../src/shell/contracts.ts";
import { installMenuCommands } from "../src/sheet/menu-commands.ts";
import { describeStyleEdit } from "../src/shell/fill-style-bind.ts";
import { hatchPreviewSvg } from "../src/shell/fill-type-menu.ts";

describe("UI audit 10: search", () => {
  it("lets Space run only an exact short name", () => {
    const release = armTool.provide(() => {});
    expect(exactShortName("l")?.id).toBe("tool:line");
    expect(exactShortName("RO")?.id).toBe("tool:rotate");
    expect(exactShortName("dim")?.id).toBe("tool:dimension");
    // A word that only starts a name is not a short name: Space types a space.
    expect(exactShortName("move")).toBeUndefined();
    expect(exactShortName("cable")).toBeUndefined();
    expect(exactShortName("")).toBeUndefined();
    release();
  });

  it("lets Space type on when the short name starts a longer name (KAL-1016)", () => {
    let canSwap = true;
    registerCommand({ id: "test:swap", label: "Find and swap", icon: "search", alias: "SWAP", run: () => {} });
    expect(spaceRuns("swap")?.id).toBe("test:swap");
    registerCommand({ id: "test:swap-plan", label: "Swap floor plan", icon: "image", run: () => {}, enabled: () => canSwap });
    expect(spaceRuns("Swap")).toBeUndefined();
    canSwap = false;
    expect(spaceRuns("swap")?.id).toBe("test:swap");
    expect(exactShortName("swap")?.id).toBe("test:swap");
  });

  it("finds two-word actions word by word", () => {
    registerCommand({ id: "test:cable", label: "Cable Schedule", icon: "table", words: "schedule table", run: () => {} });
    expect(searchCommands("cable sched")[0]?.id).toBe("test:cable");
    expect(searchCommands("cable schedule")[0]?.id).toBe("test:cable");
  });

  it("puts every canvas menu row in search, Move plan among them", () => {
    let blocked = true;
    let moved = 0;
    installMenuCommands({
      picked: () => [],
      rowsFor: () => [{ kind: "item", id: "move-plan", label: "Move plan", off: blocked, run: () => (moved += 1) }],
      openMenu: () => {},
    });
    const ids = new Set(allCommands().map((command) => command.id));
    for (const id of ["move-plan", "plan-lock", "copy", "cut", "paste", "paste-in-place", "duplicate", "front", "back", "show-all", "unlock-all", "resize-ratio", "zoom-selection", "move-layer"]) {
      expect(ids.has(`menu:${id}`), id).toBe(true);
    }
    expect(searchCommands("move plan")[0]?.id).toBe("menu:move-plan");
    const command = allCommands().find((item) => item.id === "menu:move-plan");
    // Greyed out in the menu means off in search too; a row the menu leaves out is off.
    expect(command?.enabled?.()).toBe(false);
    blocked = false;
    expect(command?.enabled?.()).toBe(true);
    expect(allCommands().find((item) => item.id === "menu:paste")?.enabled?.()).toBe(false);
    expect(moved).toBe(0);
  });
});

describe("UI audit 10: Fill", () => {
  it("names the Fill in the toast", () => {
    expect(describeStyleEdit({ fill: { kind: "hatch", pattern: "BRICK" } })).toBe("Fill: Brick hatch");
    expect(describeStyleEdit({ fill: { color: "#1e6fd9" } }, { kind: "solid", color: "#e4e4e4" })).toBe("Fill: Solid blue");
    expect(describeStyleEdit({ fill: { kind: "solid" } }, { kind: "none" })).toBe("Fill: Solid light gray");
    expect(describeStyleEdit({ fill: { kind: "none" } })).toBe("Fill: None");
    expect(describeStyleEdit({ stroke: { color: "#d32f2f" } })).toBe("Outline: red");
  });

  it("draws Sand and Concrete dots on their own heavier pen", () => {
    for (const name of ["AR-SAND", "AR-CONC", "DOTS"]) {
      expect(hatchPreviewSvg(name)).toContain('class="fs-preview-dots"');
    }
    expect(hatchPreviewSvg("BRICK")).not.toContain("fs-preview-dots");
  });

  it("leaves the same gap at both edges of a Grid and a Lines tile", () => {
    const edgeGaps = (name: string, axis: 0 | 1) => {
      const svg = hatchPreviewSvg(name);
      const [x, y, w, h] = svg.match(/viewBox="([^"]+)"/)![1]!.split(" ").map(Number) as [number, number, number, number];
      const [start, size] = axis === 0 ? [x, w] : [y, h];
      const at = [...svg.matchAll(/M(\S+) (\S+?)L(\S+) ([^M"]+)/g)]
        .filter((m) => m[1 + axis] === m[3 + axis])
        .map((m) => Number(m[1 + axis]) - start);
      return [Math.min(...at), size - Math.max(...at)] as const;
    };
    for (const [name, axis] of [["NET", 0], ["NET", 1], ["LINE", 1]] as const) {
      const [first, last] = edgeGaps(name, axis);
      expect(first).toBeGreaterThan(1);
      expect(first).toBeCloseTo(last, 1);
    }
  });
});
