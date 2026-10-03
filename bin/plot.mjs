#!/usr/bin/env node
// Plot's command line. Node 22.18+ runs the TypeScript source directly.
// Guide: docs/agents/plot-for-agents.md
await import("./ts-cache.mjs");
await import("../src/cli/plot.ts");
