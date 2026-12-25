import { existsSync } from "node:fs";
import path from "node:path";
import { ArgsError, parseArgs, type Args } from "./args.ts";
import { argsProblem, isSwitch } from "./arg-rules.ts";
import { AgentRefError } from "./refs.ts";
import { AgentError } from "./session.ts";
import { JOB_COMMANDS } from "./commands-job.ts";
import { DEVICE_COMMANDS } from "./commands-device.ts";
import { DEVICE_NOTE_COMMANDS } from "./commands-device-note.ts";
import { STROBE_TYPICAL_COMMANDS } from "./commands-strobe-typicals.ts";
import { TYPICAL_COMMANDS } from "./commands-typical.ts";
import { LIBRARY_COMMANDS } from "./commands-library.ts";
import { HEIGHTS_COMMANDS } from "./commands-heights.ts";
import { CLOSET_COMMANDS } from "./commands-closet.ts";
import { RISER_COMMANDS } from "./commands-riser.ts";
import { PATHWAY_COMMANDS } from "./commands-pathway.ts";
import { PATH_ARRAY_COMMANDS } from "./commands-path-array.ts";
import { SCHEDULE_COMMANDS } from "./commands-schedule.ts";
import { TABLE_COMMANDS } from "./commands-table.ts";
import { FRONT_COMMANDS } from "./commands-front.ts";
import { PANEL_COMMANDS } from "./commands-panel.ts";
import { PANEL_HAND_COMMANDS } from "./commands-panel-hand.ts";
import { PANEL_DOOR_COMMANDS } from "./commands-panel-door.ts";
import { BLOCK_COMMANDS } from "./commands-block.ts";
import { PLAN_COMMANDS } from "./commands-plan.ts";
import { VISIO_COMMANDS } from "./commands-visio.ts";
import { LINE_UP_COMMANDS } from "./commands-line-up.ts";
import { PLAN_LAYERS_COMMANDS } from "./commands-plan-layers.ts";
import { SHAPE_COMMANDS } from "./commands-shape.ts";
import { BREAK_LINE_COMMANDS } from "./commands-breakline.ts";
import { RANGE_COMMANDS } from "./commands-range.ts";
import { PAGING_COVERAGE_COMMANDS } from "./commands-paging-coverage.ts";
import { CAMERA_COVERAGE_COMMANDS } from "./commands-camera-coverage.ts";
import { CAMERA_ROOM_COMMANDS } from "./commands-camera-room.ts";
import { GATEWAY_COMMANDS } from "./commands-gateway.ts";
import { PART_SPOT_COMMANDS } from "./commands-part-spot.ts";
import { NOTES_COMMANDS } from "./commands-notes.ts";
import { NOTES_LIBRARY_COMMANDS } from "./commands-notes-library.ts";
import { PATCHING_COMMANDS } from "./commands-patching.ts";
import { PAGE_COMMANDS } from "./commands-page.ts";
import { VIEWPORT_COMMANDS } from "./commands-viewport.ts";
import { FLOOR_AREA_COMMANDS } from "./commands-floor-area.ts";
import { OVERRIDE_COMMANDS } from "./commands-override.ts";
import { GEAR_COMMANDS } from "./commands-gear.ts";
import { HAND_GEAR_COMMANDS } from "./commands-hand-gear.ts";
import { TEXT_COMMANDS } from "./commands-text.ts";
import { LABOR_COMMANDS } from "./commands-labor.ts";
import { isNightly, setNightlyForRun } from "../document/nightly.ts";
import type { Command } from "./command-types.ts";
import { settlePatchingRooms } from "./patching-rooms.ts";

/**
 * The Plot command layer: one table of commands, run the same way from the
 * `plot` CLI (bin/plot.mjs), from the local API (POST /api/agent/run) and
 * from tests. Docs: docs/agents/plot-for-agents.md.
 */

export const COMMANDS: readonly Command[] = [
  ...JOB_COMMANDS,
  ...PLAN_COMMANDS,
  ...VISIO_COMMANDS,
  ...LINE_UP_COMMANDS,
  // The floor plan's own CAD layers off on a Page (PLANLAYERS).
  ...PLAN_LAYERS_COMMANDS,
  // Shapes' Fill and outline, as the Style panel sets them (docs/research/hatch-and-color.md).
  ...SHAPE_COMMANDS,
  ...BREAK_LINE_COMMANDS,
  ...NOTES_COMMANDS,
  ...NOTES_LIBRARY_COMMANDS,
  // Find and replace words across the job (KAL-749).
  ...TEXT_COMMANDS,
  ...DEVICE_COMMANDS,
  ...PATH_ARRAY_COMMANDS,
  ...DEVICE_NOTE_COMMANDS,
  ...STROBE_TYPICAL_COMMANDS,
  ...TYPICAL_COMMANDS,
  ...HEIGHTS_COMMANDS,
  ...LIBRARY_COMMANDS,
  // The first v4 wave: closets, riser, pathways and the plan, schedules, front of the set, panels.
  ...CLOSET_COMMANDS,
  ...GEAR_COMMANDS,
  // Wall and panel layouts drawn by hand from the Equipment Stencil (slice 18).
  ...HAND_GEAR_COMMANDS,
  ...RISER_COMMANDS,
  ...PATHWAY_COMMANDS,
  ...SCHEDULE_COMMANDS,
  // The labor estimate from EDC's calculators, an export beside the BOM (blind test set 2, KAL-612).
  ...TABLE_COMMANDS,
  ...PATCHING_COMMANDS,
  ...FRONT_COMMANDS,
  ...PANEL_COMMANDS,
  ...PANEL_HAND_COMMANDS,
  ...PANEL_DOOR_COMMANDS,
  ...BLOCK_COMMANDS,
  ...RANGE_COMMANDS,
  ...PAGING_COVERAGE_COMMANDS,
  ...CAMERA_COVERAGE_COMMANDS,
  ...CAMERA_ROOM_COMMANDS,
  // Wireless lock gateways where the locks need them (blind test 3 job 02, gap 8).
  ...GATEWAY_COMMANDS,
  ...PART_SPOT_COMMANDS,
  // Pages for agents: list, show and render one page as Issue prints it.
  ...PAGE_COMMANDS,
  // Several viewports on one Sheet (docs/ui/viewports/DESIGN.md).
  ...VIEWPORT_COMMANDS,
  ...FLOOR_AREA_COMMANDS,
  // His hand changes to the pages Plot draws (slice 8).
  ...OVERRIDE_COMMANDS,
];

/** Plot Nightly's commands (docs/suite/plot-nightly.md): only with PLOT_NIGHTLY=1 or --nightly. */
export const NIGHTLY_COMMANDS: readonly Command[] = [...LABOR_COMMANDS];

/** Every command this run has: Nightly's too when it is on. */
export function commandsFor(nightly: boolean = isNightly()): readonly Command[] {
  return nightly ? [...COMMANDS, ...NIGHTLY_COMMANDS] : COMMANDS;
}

/** `ok` says the command ran; `passed` says what a check found (job check, check, spec check, part check). */
export type CommandReply = { ok: true; command: string; passed?: boolean; result: unknown } | { ok: false; command?: string; error: string; usage?: string; detail?: string };

/** The command the words name: the longest name that starts them ("riser backbone add" before "riser"). */
export function findCommand(words: readonly string[], nightly: boolean = isNightly()): { command: Command; rest: string[] } | null {
  const commands = commandsFor(nightly);
  for (const size of [3, 2, 1]) {
    const name = words.slice(0, size).join(" ");
    const command = commands.find((c) => c.name === name);
    if (command) return { command, rest: words.slice(size) };
  }
  return null;
}

export function helpText(topic?: string, nightly: boolean = isNightly()): string {
  const commands = commandsFor(nightly);
  const list = topic ? commands.filter((c) => c.name.startsWith(topic)) : commands;
  const lines = list.map((c) => `  ${c.usage}\n      ${c.summary}`);
  return [
    "plot: Plot's command layer. Every edit is a desk action, saved as one undo step.",
    "The jobs root is PLOT_JOBS_ROOT (or --root). With PLOT_URL set, commands run through the running app's local API.",
    "Output is JSON. Errors are {\"ok\": false, \"error\": ...} with exit code 1. Help prints plain words: add --json to get them in the same JSON reply.",
    "",
    ...lines,
    "",
    "Start the stdio MCP server: plot mcp [--file <path>]",
    "Guide: docs/agents/plot-for-agents.md",
  ].join("\n");
}

/** Flags every command takes: the step's name, a dry run, help, and the jobs root. */
const NO_DRY_RUN = ["labor export", "labor save", "job new", "job rename", "job issue", "sheet print", "part save", "typical render", "spec render", "page render", "page dxf"];
const EVERY_COMMAND = ["label", "dry-run", "help", "root"];
/** Old spellings that still work but are not shown in the usage. */
const ALIASES: { readonly [command: string]: readonly string[] } = { check: ["typical"] };

/** The flags a command's usage names. A flag missing from it is refused, so a typo is never silently ignored. */
export function usageFlags(command: Command): Set<string> {
  return new Set([...command.usage.matchAll(/--([A-Za-z][\w-]*)/g)].map((match) => match[1]!));
}

export function unknownFlags(command: Command, args: Args): string[] {
  const known = usageFlags(command);
  return [...args.flags.keys()].filter((name) => !known.has(name) && !EVERY_COMMAND.includes(name) && !(ALIASES[command.name] ?? []).includes(name));
}

export async function runCommand(root: string, argv: readonly string[]): Promise<CommandReply> {
  // --nightly turns Plot Nightly on for this one command (docs/suite/plot-nightly.md).
  if (!argv.includes("--nightly")) return runOne(root, argv);
  const was = setNightlyForRun(true);
  try {
    return await runOne(root, argv.filter((word) => word !== "--nightly"));
  } finally {
    setNightlyForRun(was);
  }
}

/** What a check found, from its own ok or pass: ok beside it says only that the check ran (issue 911). */
function passOf(result: unknown): boolean | undefined {
  const { ok, pass } = (result ?? {}) as { ok?: unknown; pass?: unknown };
  return typeof ok === "boolean" ? ok : typeof pass === "boolean" ? pass : undefined;
}

/** A command Plot does not have, with its group's commands, or the ones that hold the word: photo add names device photo (issue 779). */
function noCommand(words: readonly string[]): CommandReply {
  const names = commandsFor().map((c) => c.name);
  const group = names.filter((name) => name.split(" ")[0] === words[0]);
  const near = group.length ? group : names.filter((name) => name.split(/[ -]/).includes(words[0]!)).slice(0, 12);
  return { ok: false, error: `Plot has no command "${words.slice(0, 2).join(" ")}".${near.length ? ` Try: ${near.join(", ")}.` : " Run plot help."}` };
}

/** A file that is not there, in plain words: Node's own read "ENOENT: no such file or directory, open '...'". */
function noFile(error: unknown): string | null {
  const { code, path: file } = (error ?? {}) as { code?: unknown; path?: unknown };
  if (code === "EISDIR") return `${typeof file === "string" ? file : "That"} is a folder. Name a file.`;
  if (typeof file !== "string") return null;
  if (code !== "ENOENT") return null;
  const folder = path.dirname(file);
  return existsSync(folder) ? `There is no file ${file}.` : `There is no folder ${folder}.`;
}

async function runOne(root: string, argv: readonly string[]): Promise<CommandReply> {
  const words = argv.filter((word) => word !== "--root");
  if (words.length === 0 || words[0] === "help" || words[0] === "--help") {
    // plot help --json gives this same reply as JSON (src/cli/plot.ts), so --json is no topic (issue 811).
    const topic = words.slice(1).filter((word) => word !== "--json" && word !== "--help").join(" ");
    if (topic && !commandsFor().some((c) => c.name.startsWith(topic))) return noCommand(topic.split(" "));
    return { ok: true, command: "help", result: helpText(topic || undefined) };
  }
  const found = findCommand(words);
  if (!found) {
    const near = commandsFor().filter((c) => c.name.split(" ")[0] === words[0]).map((c) => c.name);
    // A group word with --help ("plot labor --help") prints the usage of every command in that group, as "plot help labor"
    // does (blind test set 5 job 04: it failed with "Plot has no command labor --help").
    if (near.length && words.slice(1).every((word) => word === "--help" || word === "-h" || word === "--json") && words.length > 1) {
      return { ok: true, command: "help", result: helpText(`${words[0]} `) };
    }
    return noCommand(words);
  }
  const { command, rest } = found;
  const args = parseArgs(rest, (name) => isSwitch(command.name, name));
  if (args.flags.has("help")) return { ok: true, command: command.name, result: `${command.usage}\n${command.summary}` };
  // These write files themselves, not through one undo step, so a dry run would still write (CLI-E2E).
  if (args.flags.has("dry-run") && NO_DRY_RUN.includes(command.name)) {
    return { ok: false, command: command.name, error: `plot ${command.name} has no --dry-run: it would still write. Leave it out to run it.`, usage: command.usage };
  }
  const unknown = unknownFlags(command, args);
  if (unknown.length) {
    return { ok: false, command: command.name, error: `plot ${command.name} takes no ${unknown.map((f) => `--${f}`).join(", ")}. It takes: ${[...usageFlags(command)].map((f) => `--${f}`).join(" ") || "no flags"}.`, usage: command.usage };
  }
  const problem = argsProblem(command, args);
  if (problem) return { ok: false, command: command.name, error: problem, usage: command.usage };
  try {
    const result = await command.run({ root }, args);
    // The job's Excel gets the rooms a new or moved Device's plan shows (patching-rooms.ts).
    await settlePatchingRooms();
    const passed = command.name.endsWith("check") ? passOf(result) : undefined;
    return { ok: true, command: command.name, ...(passed === undefined ? {} : { passed }), result };
  } catch (error) {
    const message = noFile(error) ?? (error instanceof Error ? error.message : String(error));
    const usage = error instanceof ArgsError || error instanceof AgentRefError || error instanceof AgentError ? command.usage : undefined;
    // A damaged job file keeps the file check's own words for the agent.
    const detail = (error as { detail?: unknown } | null)?.detail;
    return { ok: false, command: command.name, error: message, ...(usage ? { usage } : {}), ...(typeof detail === "string" && detail !== message ? { detail } : {}) };
  }
}
