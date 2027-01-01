import { Buffer } from "node:buffer";
import path from "node:path";
import type { Readable, Writable } from "node:stream";
import { commandsFor, findCommand, runCommand, usageFlags, type CommandReply } from "../agent/commands.ts";
import { callPlotTool, plotTools, record, requireNoStdin } from "../agent/mcp-tools.ts";

import { cloudJobTool } from "./cloud-jobs.ts";

type ServerOptions = {
  token?: string;
  root: string;
  file?: string;
  remote?: (argv: readonly string[]) => Promise<CommandReply>;
};

const tools = plotTools("stdio");
const protocols = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const maxMessageBytes = 64 * 1024 * 1024;
type Id = string | number | null;
type Response = { jsonrpc: "2.0"; id: Id } & (
  { result: unknown } | { error: { code: number; message: string } }
);

const toolCommands = {
  plot_import_visio_stencil: "visio import-stencil",
  plot_import_visio_plan: "visio import-plan",
  plot_import_cad_blocks: "block import-cad",
  plot_create_shape_block: "block create-shape",
  plot_block_from_shapes: "block from-shapes",
  plot_block_from_image: "block from-image",
  plot_import_tabular: "schedule import-data",
  plot_list_typicals: "typical list",
  plot_get_typical: "typical show",
  plot_create_typical: "typical new",
  plot_update_typical: "typical edit",
  plot_delete_typical: "typical delete",
  plot_place_typical: "device add",
  plot_get_project: "job show",
  plot_list_sheets: "sheet list",
  plot_list_devices: "device list",
  plot_list_symbols: "block list",
  plot_export_kvjob: "job export-kvjob",
  plot_import_kvjob: "job import-kvjob",
  plot_apply_field_changes: "job field-changes",
};

function argvFor(name: string, args: Record<string, unknown>): string[] {
  const command = Object.entries(toolCommands).find(([tool]) => tool === name)?.[1];
  if (!command) throw new Error(`Plot has no command for "${name}".`);
  const argv = (name === "plot_update_typical" && args.wiring ? "typical wiring" : command).split(" ");
  const flag = (key: string, value: unknown): void => {
    if (value === undefined || value === false) return;
    argv.push(`--${key}=${typeof value === "object" ? JSON.stringify(value) : String(value)}`);
  };
  if (typeof args.sourcePath === "string") {
    const source = path.resolve(args.sourcePath);
    if (name === "plot_import_tabular") flag("file", source);
    else argv.push(source);
  }
  for (const key of ["name", "category", "primitives", "ports", "page", "section"]) flag(key, args[key]);
  flag("into", args.destination);
  if (Array.isArray(args.masters)) args.masters.forEach((master) => flag("master", master));
  if (Array.isArray(args.blocks)) args.blocks.forEach((block) => flag("block", block));
  if (Array.isArray(args.shapeIds)) flag("shapes", args.shapeIds.join(","));
  const typical = typeof args.typical === "string" ? args.typical : undefined;
  const pkg = typeof args.packagePath === "string" ? args.packagePath : undefined;
  if (pkg) argv.push(path.resolve(pkg));
  if (typical && name !== "plot_place_typical") argv.push(typical);
  if (name === "plot_get_typical") argv.push("--wiring-spec=true");
  for (const key of ["kind", "family", "title", "subtitle", "ingress", "egress", "fireAlarm", "sheet", "out", "accept"]) flag(key, args[key]);
  if (typeof args.block === "string") flag("block", args.block);
  flag("from-library", args.fromLibrary);
  flag("cable-rule", args.cableRule);
  flag("default-cable", args.defaultCable);
  flag("dry-run", args.dryRun);
  if (Array.isArray(args.notes)) {
    const notes = args.notes.length ? args.notes : [""];
    notes.forEach((note) => flag("note", note));
  }
  if (record(args.blocks)) Object.entries(args.blocks).forEach(([category, block]) => flag("block", `${category}=${block}`));
  if (record(args.picks)) Object.entries(args.picks).forEach(([id, tag]) => flag("pick", `${id}=${tag}`));
  if (name === "plot_place_typical") {
    flag("typical", typical);
    flag("at", `${args.x},${args.y}`);
  }
  if (typeof args.pin === "boolean") argv.push(`--pin=${args.pin}`);
  if (args.force === true && (name === "plot_create_typical" || args.wiring)) argv.push("--force");
  flag("wiring", args.wiring);
  return argv;
}

function checkedFile(value: string): string {
  if (!/\.plt$/i.test(value)) throw new Error("Give a path ending in .plt.");
  return path.resolve(value);
}

function commandTarget(root: string, file: string): string {
  const relative = path.relative(root, file);
  return relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative) ? path.dirname(file) : root;
}

function cliJobCommand(usage: string, command: string): boolean {
  const argumentsText = usage.slice(`plot ${command} `.length);
  return argumentsText.startsWith("<job>") || argumentsText.startsWith("[<job>]");
}

async function execute(options: ServerOptions, name: string, args: Record<string, unknown>): Promise<unknown> {
  if (name.startsWith("plot_cloud_")) return cloudJobTool(name, args, options.root, options.token);
  if (name === "plot_list_commands") {
    const standard = new Set(commandsFor(false));
    return commandsFor(true).map((command) => ({
      name: command.name, usage: command.usage, summary: command.summary, flags: [...usageFlags(command)],
      nightly: !standard.has(command),
    }));
  }

  const file = typeof args.file === "string" ? checkedFile(args.file) : args.job ? undefined : options.file;
  const remote = file ? undefined : options.remote;
  const job = file ?? (typeof args.job === "string" ? args.job : undefined);

  const run = async (words: string[], needsJob: boolean): Promise<unknown> => {
    requireNoStdin(words);
    const nightly = words.includes("--nightly");
    words = words.filter((word) => word !== "--nightly");
    let root = options.root;
    const found = findCommand(words, true);
    if (found && job && cliJobCommand(found.command.usage, found.command.name)) {
      const slot = found.command.name.split(" ").length;
      const value = words[slot];
      if (needsJob || !value || value.startsWith("-")) {
        if (file) root = commandTarget(options.root, file);
        words = [...words.slice(0, slot), job, ...words.slice(value === "" && !needsJob ? slot + 1 : slot)];
      }
    } else if (needsJob) {
      throw new Error("Give a .plt with --file or file, or name a job.");
    }
    if (nightly) words.push("--nightly");
    const reply = await (remote ? remote(words) : runCommand(root, words));
    if (!reply.ok) throw new Error([reply.error, reply.detail, reply.usage].filter(Boolean).join("\n"));
    return reply.result;
  };

  if (name === "plot_run_command" && Array.isArray(args.argv) && args.argv.every((word) => typeof word === "string")) {
    return run(args.argv, false);
  }
  const argv = argvFor(name, args);
  return run(argv, true);
}

type Frame = { body: Buffer; framed: boolean } | { error: string; framed: true };

/** Newline is MCP's stdio framing. Also accept LSP-style byte-counted messages. */
async function* frames(input: Readable): AsyncGenerator<Frame> {
  let bytes = Buffer.alloc(0);
  let length: number | undefined;
  const separator = Buffer.from("\r\n\r\n");
  for await (const chunk of input) {
    bytes = Buffer.concat([bytes, Buffer.from(chunk)]);
    while (bytes.length) {
      if (length !== undefined) {
        if (bytes.length < length) break;
        const body = bytes.subarray(0, length);
        bytes = bytes.subarray(length);
        length = undefined;
        yield { body, framed: true };
        continue;
      }
      const newline = bytes.indexOf(10);
      if (newline < 0) break;
      const first = bytes.subarray(0, newline).toString("utf8");
      if (/^Content-[\w-]+:/i.test(first)) {
        const end = bytes.indexOf(separator);
        if (end < 0) break;
        const headers = bytes.subarray(0, end).toString("ascii");
        const value = /^Content-Length:[ \t]*(\d+)[ \t]*\r?$/im.exec(headers)?.[1];
        const size = Number(value);
        bytes = bytes.subarray(end + separator.length);
        if (!Number.isSafeInteger(size) || size < 1 || size > maxMessageBytes || headers.match(/^Content-Length:/gim)?.length !== 1) {
          yield { error: "Invalid Content-Length.", framed: true };
          continue;
        }
        length = size;
      } else {
        const body = bytes.subarray(0, newline);
        bytes = bytes.subarray(newline + 1);
        if (body.length > maxMessageBytes) throw new Error("MCP message is too large.");
        if (first.trim()) yield { body, framed: false };
      }
    }
    if (bytes.length > maxMessageBytes) throw new Error("MCP message is too large.");
  }
  if (length !== undefined) {
    yield { error: "Incomplete Content-Length message.", framed: true };
    return;
  }
  if (bytes.toString("utf8").trim()) yield { body: bytes, framed: false };
}

const ok = (id: Id, result: unknown): Response => ({ jsonrpc: "2.0", id, result });
const fail = (id: Id, code: number, message: string): Response => ({ jsonrpc: "2.0", id, error: { code, message } });

async function dispatch(body: Buffer, options: ServerOptions): Promise<Response | undefined> {
  let request: unknown;
  try {
    request = JSON.parse(body.toString("utf8"));
  } catch {
    return fail(null, -32700, "Parse error");
  }
  if (!record(request) || request.jsonrpc !== "2.0" || typeof request.method !== "string") return fail(null, -32600, "Invalid Request");
  if (!Object.hasOwn(request, "id")) return;
  const { id, method, params } = request;
  if (id !== null && typeof id !== "string" && typeof id !== "number") return fail(null, -32600, "Invalid Request");

  switch (method) {
    case "initialize": {
      if (!record(params) || typeof params.protocolVersion !== "string") return fail(id, -32602, "Give a protocolVersion.");
      return ok(id, {
        protocolVersion: protocols.includes(params.protocolVersion) ? params.protocolVersion : protocols[0],
        capabilities: { tools: {} },
        serverInfo: { name: "plot", version: "0.1.0" },
      });
    }
    case "notifications/initialized": return fail(id, -32600, "Send notifications without an id.");
    case "ping": return ok(id, {});
    case "tools/list": return ok(id, { tools });
    case "tools/call": {
      if (!record(params) || typeof params.name !== "string") return fail(id, -32602, "Give a tool name.");
      return ok(id, await callPlotTool(tools, params.name, params.arguments, (name, args) => execute(options, name, args)));
    }
    default: return fail(id, -32601, "Method not found");
  }
}

export async function serveMcp(input: Readable, output: Writable, options: ServerOptions): Promise<void> {
  const config = { ...options, file: options.file ? checkedFile(options.file) : undefined };
  // Process in order so retries and back-to-back edits see the last saved revision.
  for await (const frame of frames(input)) {
    const response = "body" in frame ? await dispatch(frame.body, config) : fail(null, -32700, frame.error);
    if (response === undefined) continue;
    const json = JSON.stringify(response);
    const message = frame.framed ? `Content-Length: ${Buffer.byteLength(json)}\r\n\r\n${json}` : `${json}\n`;
    await new Promise<void>((resolve, reject) => output.write(message, (error) => error ? reject(error) : resolve()));
  }
}
