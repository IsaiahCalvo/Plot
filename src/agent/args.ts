import { existsSync, readFileSync } from "node:fs";
import { FLOOR_HINT, parseFloor } from "../document/floor-label.ts";

/**
 * Command-line words in, a plain object out: positionals in order, then
 * `--name value`, `--name=value` and bare `--flag` (true). A flag given twice
 * keeps every value (`--model A --model B`).
 */

export type Args = {
  positional: string[];
  flags: Map<string, string[]>;
  /** Flags that take a value and were given none, by name: `--tag` at the end of the line, or before another flag. */
  bare?: string[];
};

export class ArgsError extends Error {
  readonly name = "ArgsError";
}

/** `isSwitch` says which flags take no value: the word after one is a word of its own (arg-rules.ts). */
export function parseArgs(argv: readonly string[], isSwitch: (name: string) => boolean = (name) => name === "dry-run" || name === "help"): Args {
  const positional: string[] = [];
  const flags = new Map<string, string[]>();
  const bare: string[] = [];
  const add = (name: string, value: string) => flags.set(name, [...(flags.get(name) ?? []), value]);
  for (let i = 0; i < argv.length; i += 1) {
    const word = argv[i]!;
    if (word === "--") {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (!word.startsWith("--") || word.length === 2) {
      positional.push(word);
      continue;
    }
    const eq = word.indexOf("=");
    if (eq > 0) {
      add(word.slice(2, eq), word.slice(eq + 1));
      continue;
    }
    const name = word.slice(2);
    const next = argv[i + 1];
    const alone = next === undefined || (next.startsWith("--") && next.length > 2);
    if (isSwitch(name) || alone) {
      if (!isSwitch(name)) bare.push(name);
      add(name, "true");
    } else {
      add(name, next);
      i += 1;
    }
  }
  return { positional, flags, ...(bare.length ? { bare } : {}) };
}

export function flag(args: Args, name: string): string | undefined {
  return args.flags.get(name)?.at(-1);
}

export function flags(args: Args, name: string): string[] {
  return (args.flags.get(name) ?? []).flatMap((value) => value.split(",")).map((v) => v.trim()).filter(Boolean);
}

export function need(args: Args, name: string, hint: string): string {
  const value = flag(args, name);
  if (value === undefined || value === "true") throw new ArgsError(`Give --${name} (${hint})`);
  return value;
}

/** An optional flag that takes words: absent is undefined, but a bare "--name" with no value is refused, never stored as "true". */
export function words(args: Args, name: string, hint: string): string | undefined {
  const value = flag(args, name);
  if (value === "true") throw new ArgsError(`Give --${name} a value (${hint}), or leave it out`);
  return value;
}

export function bool(args: Args, name: string): boolean {
  return flag(args, name) === "true";
}

export function num(args: Args, name: string): number | undefined {
  const value = flag(args, name);
  if (value === undefined) return undefined;
  const n = Number(value);
  // A blank is no number: Number("") is 0, so --deg "" turned north to 0.
  if (!Number.isFinite(n) || value.trim() === "") throw new ArgsError(`--${name} takes a number, not "${value}"`);
  return n;
}

export function arg(args: Args, index: number, hint: string): string {
  const value = args.positional[index];
  if (value === undefined) throw new ArgsError(`Give ${hint}`);
  return value;
}

/** JSON from a file path, `-` for stdin, or the JSON text itself. */
export function readJson(value: string, what: string): unknown {
  const file = value !== "-" && existsSync(value);
  const text = value === "-" ? readFileSync(0, "utf8") : file ? readFileSync(value, "utf8") : value;
  try {
    return JSON.parse(text);
  } catch {
    throw new ArgsError(file ? `${what} is in ${value}, which does not read as JSON` : `${what} is not JSON, and there is no file by that name`);
  }
}

/** "--at 10,8" as two numbers. */
export function parsePairArg(args: Args, name: string, hint: string): { x: number; y: number } {
  const value = need(args, name, hint);
  const parts = value.split(/[,\s]+/).filter(Boolean).map(Number);
  if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) throw new ArgsError(`--${name} takes two numbers, like 12.5,8`);
  return { x: parts[0]!, y: parts[1]! };
}

/** A building floor flag: "2", "P1" (the first level below grade) or "-1". */
export function floorFlag(args: Args, name = "floor"): number | undefined {
  const value = flag(args, name);
  if (value === undefined) return undefined;
  const floor = parseFloor(value);
  if (floor === null) throw new ArgsError(`${FLOOR_HINT}, not "${value}"`);
  return floor;
}
