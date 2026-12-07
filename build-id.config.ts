import { execSync } from "node:child_process";

/**
 * The commit a build came from, shown in Settings and on <html data-plot-build> so testers can tell which Plot a
 * page serves (Grok, Dec 6: plot.kalvoe.com showed no build id). Cloudflare Pages and Vercel name the commit; a
 * local build asks git; with neither it reads "dev".
 */
export function plotBuildId(): string {
  const fromHost = process.env.CF_PAGES_COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || "";
  if (fromHost) return fromHost.slice(0, 7);
  try {
    return execSync("git rev-parse --short=7 HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || "dev";
  } catch {
    return "dev";
  }
}

/** Vite's `define` for every Plot build. */
export const buildIdDefine = { __PLOT_BUILD__: JSON.stringify(plotBuildId()) };
