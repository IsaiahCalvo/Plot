import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// "One thing has one icon" (docs/suite/SUITE-RULES.md): eight actions wore one icon in the right-click
// menu and another in the command search (KAL-1016).
const SRC = join(import.meta.dirname, "../src");
const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".ts") && !name.includes(".plot-cli"));
const plain = (label: string): string => label.replace(/…$/, "").toLowerCase();

describe("one icon for one action", () => {
  it("gives a command the icon its right-click row has", () => {
    const rows = readFileSync(join(SRC, "sheet/context-menu-rows.ts"), "utf8");
    const icons = new Map([...rows.matchAll(/(?:"([\w-]+)"|\b(\w+)): "(\w+)"/g)].map((m) => [m[1] ?? m[2]!, m[3]!]));
    const menu = new Map<string, string>();
    for (const m of (readFileSync(join(SRC, "sheet/context-menu.ts"), "utf8") + rows).matchAll(/(?:item\(|id:\s*)"([\w-]+)",\s*(?:label:\s*)?"([^"]+)"/g)) {
      const icon = icons.get(m[1]!);
      if (icon) menu.set(plain(m[2]!), icon);
    }
    expect(menu.size).toBeGreaterThan(20);
    const wrong: string[] = [];
    let shared = 0;
    for (const file of files) {
      for (const m of readFileSync(join(SRC, file), "utf8").matchAll(/\{[^{}]{0,400}?label:\s*"([^"]+)"[^{}]{0,200}?icon:\s*"(\w+)"/g)) {
        const want = menu.get(plain(m[1]!));
        if (!want) continue;
        shared += 1;
        if (want !== m[2]) wrong.push(`${file}: ${m[1]} has ${m[2]}, the menu has ${want}`);
      }
    }
    expect(shared).toBeGreaterThan(7);
    expect(wrong).toEqual([]);
  });
});
