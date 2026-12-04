import { mkdirSync } from "node:fs";
import { resolveJobsRoot } from "../document/jobs-root.ts";
import { runCommand, type CommandReply } from "../agent/commands.ts";
import { watchScheduleReads } from "../document/set-schedules/index.ts";

/**
 * `plot`, the command line an agent (or a person) drives Plot with.
 *
 *   node bin/plot.mjs device add "Maple School" --block C --sheet B01 --at 12,8
 *
 * Without PLOT_URL it opens the jobs root itself (PLOT_JOBS_ROOT, or --root),
 * through the same store the local API uses. With PLOT_URL (for example
 * http://127.0.0.1:5173) it sends the words to the running app's local API,
 * POST /api/agent/run, so the app's own server does the work.
 */

async function viaApi(base: string, argv: readonly string[]): Promise<CommandReply> {
  const res = await fetch(new URL("/api/agent/run", base), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ argv }) });
  const body = (await res.json().catch(() => null)) as CommandReply | null;
  return body ?? { ok: false, error: `Plot's local API answered ${res.status} with no reply` };
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const at = argv.indexOf("--root");
  const rootFlag = at >= 0 ? argv[at + 1] : undefined;
  const words = at >= 0 ? [...argv.slice(0, at), ...argv.slice(at + 2)] : argv;
  const url = process.env.PLOT_URL?.trim();
  if (words[0] === "mcp") {
    const args = words.length === 2 && words[1]?.startsWith("--file=")
      ? ["--file", words[1].slice("--file=".length)] : words.slice(1);
    if (args.length === 1 && args[0] === "--help") {
      process.stdout.write("Usage: plot mcp [--file <path>] [--root <folder>]\nWith PLOT_URL, name a job in each tool call. --file opens the PLT directly.\n");
      return;
    }
    if (args.length !== 0 && (args.length !== 2 || args[0] !== "--file" || !args[1] || args[1].startsWith("--"))) {
      throw new Error("Usage: plot mcp [--file <path>] [--root <folder>]");
    }
    const { serveMcp } = await import("./mcp-server.ts");
    await serveMcp(process.stdin, process.stdout, {
      root: rootFlag ?? resolveJobsRoot(),
      file: args[1],
      remote: url && !rootFlag ? (argv) => viaApi(url, argv) : undefined,
    });
    return;
  }
  let reply: CommandReply;
  if (url && !rootFlag) {
    reply = await viaApi(url, words).catch((error: unknown) => ({ ok: false as const, error: `Plot is not answering at ${url}: ${error instanceof Error ? error.message : String(error)}. Start it with npm run dev, or unset PLOT_URL.` }));
  } else {
    // One command, one layout: nothing asks again, so the schedules skip noting their reads.
    watchScheduleReads(false);
    const root = rootFlag ?? resolveJobsRoot();
    mkdirSync(root, { recursive: true });
    reply = await runCommand(root, words);
  }
  if (reply.ok && typeof reply.result === "string") process.stdout.write(`${reply.result}\n`);
  else process.stdout.write(`${JSON.stringify(reply, null, 2)}\n`);
  process.exitCode = reply.ok ? 0 : 1;
}

// A reader that stops early (| head) closes the pipe: the work is done, so leave quietly.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});

await main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
