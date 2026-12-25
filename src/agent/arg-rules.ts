import type { Args } from "./args.ts";
import type { Command } from "./command-types.ts";

/**
 * What a command's words may look like, checked before it runs, so a slip is
 * refused and never guessed at: a flag left with no value (`device set C-1-01
 * --tag` renamed the camera "true"), a switch that takes the word after it,
 * and a word the command has no place for (`sheet delete Job B01 B02` deleted
 * B01 alone and said ok).
 */

/** Switches: flags that take no value in any command that has them. */
const SWITCHES = new Set([
  "dry-run", "help", "no-devices", "force", "gap", "keep-parts", "keep-patch", "keep-location", "replace-parts", "replace", "remove", "fit", "off", "on", "back", "reset", "lock", "unlock", "list", "only", "no-mark", "show-mark", "case", "word",
  "again", "along", "bold", "ccw", "clear", "clear-boxes", "clear-overrides", "desc", "draft", "file-notes", "file-parts", "high", "isolate", "italic", "keep-routes", "left", "low", "make-live", "no-print", "on-plan", "own-sheet", "per-area", "regular", "reuse-cable", "reverse", "riser", "share", "strokes", "swap", "uncrop", "unisolate", "unknown", "unused", "up", "upright", "whole-file", "wiring-spec",
]);
/** Switches in some commands only: the same word takes a value in others (`schedule columns --print "Tag,Type"`). */
const SWITCHES_OF: { readonly [command: string]: readonly string[] } = {
  "job check": ["all"],
  "job purge": ["all"],
  "page lock": ["all"],
  "page update": ["all"],
  "override clear": ["all"],
  "hand-gear add": ["by-others"],
  "sheet layer": ["print", "hide", "show"],
  "gear hide": ["show"],
  "sheet key-plan": ["plot"],
  "panel port": ["plot"],
  "panel supply": ["plot"],
  "viewport set": ["rect"],
  "schedule note": ["delete"],
  "labor show": ["devices"],
  "labor calculators": ["default"],
};
/** Switch words that take a value here. */
const VALUES_OF: { readonly [command: string]: readonly string[] } = { "table columns": ["remove"] };

/** Flags that mean something with or without a value: `--nts` or `--nts off`, `--png` or `--png file.png`. */
const EITHER: { readonly [command: string]: readonly string[] } = {
  "sheet scale": ["nts"],
  "sheet notes": ["add"],
  "cable add": ["existing"],
  "cable edit": ["existing"],
  "riser backbone add": ["existing"],
  "riser backbone edit": ["existing"],
  "pathway add": ["square"],
  "pathway edit": ["square"],
  "bom add": ["option"],
  "bom set": ["option"],
  "closet add": ["verify"],
  "closet edit": ["verify"],
  "closet wall": ["plot"],
  "page render": ["png", "pdf"],
};

export function isSwitch(command: string, name: string): boolean {
  return (SWITCHES.has(name) && !VALUES_OF[command]?.includes(name)) || Boolean(SWITCHES_OF[command]?.includes(name));
}

/** Commands whose usage shows its last words after a flag, or takes a list of ids or a name of many words. */
const WORDS: { readonly [command: string]: number } = {
  "front abbreviation": 3,
  "sheet notes": 3,
  "sheet own-site": 3,
  "block find": Infinity,
  "heights set": Infinity,
  "heights reset": Infinity,
  "shape move": Infinity,
  "shape delete": Infinity,
  "shape style": Infinity,
  "shape to-wall": Infinity,
};

/** How many words a command takes before its flags, read off its usage: `<job> <sheet>` is two, `<device...>` any number. */
export function wordLimit(command: Command): number {
  const set = WORDS[command.name];
  if (set !== undefined) return set;
  const counts = command.usage.split(/\s+\|\s+(?=plot )/).map((one) => {
    const words = one.slice(`plot ${command.name}`.length).split(/\s[([]*--/)[0]!;
    if (words.includes("...")) return Infinity;
    return (words.match(/\[[^\]]*\]|<[^>]+>\S*|"[^"]*"|\S+/g) ?? []).filter((word) => word !== "|").length;
  });
  return Math.max(...counts);
}

/** What is wrong with the words themselves, or null. */
export function argsProblem(command: Command, args: Args): string | null {
  const bare = (args.bare ?? []).find((name) => !EITHER[command.name]?.includes(name));
  const blankFile = args.flags.get("out")?.at(-1)?.trim() === "" ? "out" : undefined;
  if (bare !== undefined || blankFile) return `Give --${bare ?? blankFile} a value, or leave it out.`;
  const extra = args.positional[wordLimit(command)];
  if (extra !== undefined) return `plot ${command.name} does not take "${extra}". If it is part of a name, put the whole name in quotes.`;
  return null;
}
