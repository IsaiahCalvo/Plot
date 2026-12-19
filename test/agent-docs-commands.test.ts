import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMMANDS, findCommand, usageFlags } from "../src/agent/commands.ts";

/**
 * The agent guide and the plot skill stay true to the command line
 * (BUILD-PLAN slice 20): every command is in the guide's table, and every
 * flag the docs show is one that command takes.
 */

const GUIDE = "docs/agents/plot-for-agents.md";
const SKILL = ".claude/skills/plot/SKILL.md";
const EVERY_COMMAND = new Set(["label", "dry-run", "help", "root"]);

/** Each place the docs show a command with flags: `plot device add ... --block C`, or a backticked `gear set ... --model`. */
function shown(text: string): { name: string; flags: string[]; where: string }[] {
  const out: { name: string; flags: string[]; where: string }[] = [];
  const spans = [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1]!);
  const runs = [...text.matchAll(/^plot ([^\n#]+)/gm)].map((m) => m[1]!);
  for (const span of [...spans, ...runs]) {
    const words = span.replace(/^plot /, "").split(/\s+/);
    const found = findCommand(words.slice(0, 3));
    if (!found) continue;
    const flags = [...span.matchAll(/(?:^|\s|\[|\()--([A-Za-z][\w-]*)/g)].map((m) => m[1]!);
    if (flags.length) out.push({ name: found.command.name, flags, where: span.slice(0, 100) });
  }
  return out;
}

describe("the agent docs match the command line", () => {
  it("lists every command in the guide's Every command table", () => {
    const guide = readFileSync(GUIDE, "utf8");
    const table = guide.slice(guide.indexOf("## Every command"), guide.indexOf("\n## ", guide.indexOf("## Every command") + 5));
    const missing = COMMANDS.map((c) => c.name).filter((name) => !table.includes(`\`${name}`));
    expect(missing).toEqual([]);
  });

  for (const file of [GUIDE, SKILL]) {
    it(`shows only flags each command takes in ${file}`, () => {
      const wrong = shown(readFileSync(file, "utf8")).flatMap(({ name, flags, where }) => {
        const known = usageFlags(COMMANDS.find((c) => c.name === name)!);
        const bad = flags.filter((flag) => !known.has(flag) && !EVERY_COMMAND.has(flag));
        return bad.length ? [`${name}: --${bad.join(", --")} in "${where}"`] : [];
      });
      expect(wrong).toEqual([]);
    });
  }
});
