import { configDefaults, defineConfig } from "vitest/config";
import { plotLocalApi } from "./src/node/local-api.ts";
import { browserActionCatalog } from "./src/agent/actions-catalog.ts";
import { buildIdDefine } from "./build-id.config.ts";
import { TimeSequencer } from "./test/time-sequencer.ts";
import { walkFiles } from "./test/walk-files.ts";

const walks = walkFiles(import.meta.dirname);

export default defineConfig({
  define: buildIdDefine,
  // The whole set's picture worker loads its fonts and art as it needs them.
  worker: { format: "es" },
  plugins: [plotLocalApi(), browserActionCatalog()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    // Agent worktrees and the demo build hold whole copies of the repo; watching
    // them exhausts the machine's file-watch limit and kills the dev server.
    watch: { ignored: ["**/.claude/**", "**/dist-demo/**", "**/dist-site/**", "**/.impeccable/**"] },
  },
  test: {
    environment: "node",
    setupFiles: ["test/setup-platform.ts"],
    // The sample jobs are built once a run and read back by every later test file (scripts/demo/sample-cache.ts).
    globalSetup: ["test/sample-cache-setup.ts"],
    // Shards split by measured time, longest files first (test/time-sequencer.ts).
    sequence: { sequencer: TimeSequencer },
    // The plain tests first, then the browser walks two at a time (test/walk-files.ts says why). The plain
    // group keeps vitest's own worker count, one less than the cores: one per core gained nothing on GitHub
    // and pushed a CLI check past its 5 s (run 48707136614).
    projects: [
      { extends: true, test: { name: "plain", include: ["test/**/*.test.ts"], exclude: [...configDefaults.exclude, ...walks], sequence: { groupOrder: 0 } } },
      { extends: true, test: { name: "walks", include: walks, maxWorkers: 2, sequence: { groupOrder: 1 } } },
    ],
  },
});
