import { defineConfig } from "vitest/config";
import { plotLocalApi } from "./src/node/local-api.ts";
import { browserActionCatalog } from "./src/agent/actions-catalog.ts";
import { buildIdDefine } from "./build-id.config.ts";
import { TimeSequencer } from "./test/time-sequencer.ts";

export default defineConfig({
  define: buildIdDefine,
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
    include: ["test/**/*.test.ts"],
    setupFiles: ["test/setup-platform.ts"],
    // The sample jobs are built once a run and read back by every later test file (scripts/demo/sample-cache.ts).
    globalSetup: ["test/sample-cache-setup.ts"],
    // Shards split by measured time, longest files first (test/time-sequencer.ts).
    sequence: { sequencer: TimeSequencer },
  },
});
