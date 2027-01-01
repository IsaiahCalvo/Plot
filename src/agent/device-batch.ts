import { readFileSync } from "node:fs";
import { ArgsError, type Args } from "./args.ts";

/**
 * `plot device add` in one step for many Devices (bughunt 8, left item 5): each `plot` command starts Node
 * and reads the whole PLT, so a 63-Device job took 80 commands. Two batch forms, each one undo step:
 * - several `--at`: one Device of the Block at each spot, with the same flags;
 * - `--from devices.json` (or .csv, or `-` for JSON on stdin): one row per Device, each row's keys the
 *   flags `device add` takes (block, sheet, at, floor, typical, location ...). A row leaves out a key to
 *   take the command's own flag, so `--block C --from spots.csv` with an "at" column works.
 * Each row comes back as the Args one `device add` reads.
 */
export function deviceAddRows(args: Args, known?: ReadonlySet<string>): Args[] {
  const from = args.flags.get("from")?.at(-1);
  const spots = args.flags.get("at") ?? [];
  if (from === undefined) {
    if (spots.length <= 1) return [args];
    return spots.map((at) => withFlags(args, { at }));
  }
  if (from === "true") throw new ArgsError("Give --from a file: devices.json, devices.csv, or - for JSON on stdin");
  const rows = readRows(from);
  if (rows.length === 0) throw new ArgsError(`${sourceName(from)} has no Devices in it`);
  const base: Args = { positional: args.positional, flags: new Map([...args.flags].filter(([name]) => name !== "from")) };
  return rows.map((row, i) => {
    const flags: Record<string, string> = {};
    for (const [raw, value] of Object.entries(row)) {
      const key = flagName(raw, known);
      if (key === null) {
        // The command line refuses a flag it does not take; a row must too, or a typo drops a fact with no word.
        const takes = [...(known ?? [])].filter((name) => name !== "from").join(", ");
        throw new ArgsError(`Row ${i + 1} of ${sourceName(from)} has "${raw}", which plot device add does not take. It takes: ${takes}, x, y.`);
      }
      if (value === undefined || value === null || value === "") continue;
      // A spot is "x,y", [x, y], or the { x, y } that plan text --job gives as `at` (UI audit 12, Left 5).
      const spot = typeof value === "object" && !Array.isArray(value) && "x" in value && "y" in value ? `${(value as { x: unknown }).x},${(value as { y: unknown }).y}` : null;
      flags[key] = spot ?? (Array.isArray(value) ? value.join(",") : String(value));
    }
    if (flags.x !== undefined && flags.y !== undefined && flags.at === undefined) flags.at = `${flags.x},${flags.y}`;
    delete flags.x;
    delete flags.y;
    if (!flags.block && !base.flags.has("block")) throw new ArgsError(`Row ${i + 1} of ${sourceName(from)} names no block`);
    return withFlags(base, flags);
  });
}

/**
 * A row's key as the flag it names. Spreadsheet headers are often capitalized ("Block", "Location"), so case
 * does not matter; a leading "--" is dropped. Null when the command takes no such flag.
 */
function flagName(raw: string, known: ReadonlySet<string> | undefined): string | null {
  const key = raw.trim().replace(/^--/, "");
  if (!known || known.has(key)) return key;
  if (/^[xy]$/i.test(key)) return key.toLowerCase();
  return [...known].find((name) => name.toLowerCase() === key.toLowerCase()) ?? null;
}

/** How a reply names the list: its file, or "the list on stdin" for `-`. */
export function sourceName(from: string): string {
  return from === "-" ? "the list on stdin" : from;
}

function withFlags(args: Args, set: Record<string, string>): Args {
  const flags = new Map(args.flags);
  for (const [name, value] of Object.entries(set)) flags.set(name, [value]);
  return { positional: args.positional, flags };
}

type Row = Record<string, unknown>;

function readRows(from: string): Row[] {
  let text: string;
  try {
    // Excel's "CSV UTF-8" and Windows PowerShell start a file with a byte order mark; JSON.parse refuses it.
    text = readFileSync(from === "-" ? 0 : from, "utf8").replace(/^﻿/, "");
  } catch {
    throw new ArgsError(`There is no file ${from}`);
  }
  if (/\.(csv|tsv)$/i.test(from)) return csvRows(text, /\.tsv$/i.test(from) ? "\t" : ",");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ArgsError(`${sourceName(from)} is not JSON. Give a list of Devices, like [{"block":"C","sheet":"B01","at":"12,8"}], or a .csv file`);
  }
  const list = Array.isArray(parsed) ? parsed : typeof parsed === "object" && parsed && Array.isArray((parsed as { devices?: unknown }).devices) ? (parsed as { devices: unknown[] }).devices : null;
  if (!list || list.some((row) => typeof row !== "object" || row === null || Array.isArray(row))) {
    throw new ArgsError(`${sourceName(from)} must hold a list of Devices, like [{"block":"C","sheet":"B01","at":"12,8"}]`);
  }
  return list as Row[];
}

/** A plain CSV: a header row of flag names, quoted cells allowed ("12,8"). */
function csvRows(text: string, sep: string): Row[] {
  const lines: string[][] = [];
  let cell = "";
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim() !== "")) lines.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) lines.push(row);
  const [head, ...body] = lines;
  if (!head) return [];
  const names = head.map((name) => name.trim().replace(/^--/, ""));
  return body.map((cells) => Object.fromEntries(names.map((name, i) => [name, (cells[i] ?? "").trim()])));
}

/**
 * `device move --from moves.json`: one row a Device, each with its tag (device or tag) and to, by or sheet, as the
 * flags of one `device move`. A spot is "x,y", [x, y] or { x, y }, as device list prints `at`. Blind test set 7 job 01
 * bug 4: twenty Devices went back one `device move` at a time after a plan moved under them.
 */
export function deviceMoveRows(args: Args, from: string): Args[] {
  if (from === "true") throw new ArgsError("Give --from a file: moves.json, moves.csv, or - for JSON on stdin");
  if (args.positional.length > 1) throw new ArgsError("Name the Devices in the --from list or on the command, not both.");
  const rows = readRows(from);
  if (rows.length === 0) throw new ArgsError(`${sourceName(from)} has no Devices in it`);
  const spot = (value: unknown): string => typeof value === "object" && value !== null && !Array.isArray(value) && "x" in value && "y" in value ? `${(value as { x: unknown }).x},${(value as { y: unknown }).y}` : Array.isArray(value) ? value.join(",") : String(value);
  return rows.map((row, i) => {
    const flags = new Map<string, string[]>();
    let tag = "";
    for (const [raw, value] of Object.entries(row)) {
      const key = raw.trim().replace(/^--/, "").toLowerCase();
      if (value === undefined || value === null || value === "") continue;
      if (key === "device" || key === "tag") tag = String(value).trim();
      else if (key === "to" || key === "at" || key === "by" || key === "sheet") flags.set(key === "at" ? "to" : key, [spot(value)]);
      else if (key !== "x" && key !== "y") throw new ArgsError(`Row ${i + 1} of ${sourceName(from)} has "${raw}", which plot device move does not take. It takes: device, to, by, sheet.`);
    }
    if (row.x !== undefined && row.y !== undefined && !flags.has("to")) flags.set("to", [`${row.x},${row.y}`]);
    if (!tag) throw new ArgsError(`Row ${i + 1} of ${sourceName(from)} names no Device. Give its tag, like "device": "C-1-01".`);
    if (!flags.has("to") && !flags.has("by") && !flags.has("sheet")) throw new ArgsError(`Row ${i + 1} of ${sourceName(from)} says no spot. Give to x,y or by dx,dy.`);
    return { positional: [args.positional[0]!, tag], flags };
  });
}
