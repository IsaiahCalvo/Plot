#!/usr/bin/env node
// Plot's command line. Node 22.18+ runs the TypeScript source directly.
// Guide: docs/agents/plot-for-agents.md
import { pathToFileURL } from "node:url";

const { cliBundle } = await import("./cli-bundle.mjs");
const bundled = await cliBundle();
if (bundled) {
  await import(pathToFileURL(bundled).href);
} else {
  await import("./ts-cache.mjs");
  await import("../src/cli/plot.ts");
}
