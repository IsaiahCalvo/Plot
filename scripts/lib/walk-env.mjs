import { mkdirSync, mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { platform, tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const VITE_BIN = path.join(REPO_ROOT, "node_modules", "vite", "bin", "vite.js");

/**
 * Where the walk drops its screenshots and logs. Cloud has /opt/cursor/artifacts;
 * a Windows desk does not, so fall back to the temp folder rather than making a
 * C:\opt tree.
 */
export function resolveArtifactDir() {
  const override = process.env.PLOT_AUDIT_DIR?.trim();
  const dir = override || (platform() === "win32" ? path.join(tmpdir(), "plot-artifacts") : "/opt/cursor/artifacts");
  mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * A walk must never write job folders into the real OneDrive Projects tree, so
 * it gets a throwaway jobs root unless PLOT_JOBS_ROOT says otherwise.
 */
function resolveWalkJobsRoot() {
  const override = process.env.PLOT_JOBS_ROOT?.trim();
  if (override) {
    mkdirSync(override, { recursive: true });
    return { jobsRoot: override, throwaway: false };
  }
  return { jobsRoot: mkdtempSync(path.join(tmpdir(), "plot-walk-jobs-")), throwaway: true };
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function waitForJobsRoot(baseUrl, deadlineMs) {
  const stopAt = Date.now() + deadlineMs;
  let lastError = "no response";
  while (Date.now() < stopAt) {
    try {
      const response = await fetch(`${baseUrl}/api/jobs-root`);
      if (response.ok) {
        return (await response.json()).jobsRoot;
      }
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The Plot dev server never answered /api/jobs-root (${lastError})`);
}

/**
 * Starts a Plot dev server the walk owns, pointed at a throwaway jobs root.
 * PLOT_AUDIT_URL means the caller is running its own server; then this only
 * reports which jobs root that server is using.
 */
export async function startWalkServer() {
  const external = process.env.PLOT_AUDIT_URL?.trim();
  if (external) {
    const jobsRoot = await waitForJobsRoot(external, 10_000);
    console.log(`Using the dev server already at ${external} · jobs root ${jobsRoot}`);
    return { baseUrl: external, jobsRoot, stop: async () => {} };
  }

  const { jobsRoot, throwaway } = resolveWalkJobsRoot();
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [VITE_BIN, "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
    cwd: REPO_ROOT,
    env: { ...process.env, PLOT_JOBS_ROOT: jobsRoot },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", () => {});
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));

  let stopped = false;
  const stop = async () => {
    if (stopped) {
      return;
    }
    stopped = true;
    child.kill();
  };
  child.on("exit", () => {
    stopped = true;
  });

  try {
    const serverRoot = await waitForJobsRoot(baseUrl, 60_000);
    if (path.resolve(serverRoot) !== path.resolve(jobsRoot)) {
      throw new Error(`The dev server is writing to ${serverRoot}, not ${jobsRoot}`);
    }
  } catch (error) {
    await stop();
    throw error;
  }
  console.log(`Dev server on ${baseUrl} · ${throwaway ? "throwaway" : "PLOT_JOBS_ROOT"} jobs root ${jobsRoot}`);
  return { baseUrl, jobsRoot, stop };
}
