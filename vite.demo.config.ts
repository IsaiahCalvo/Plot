import { defineConfig } from "vite";
import { browserActionCatalog } from "./src/agent/actions-catalog.ts";
import { buildIdDefine } from "./build-id.config.ts";

// The hosted demo: a static build with no local server. src/demo/demo-api.ts
// answers the app's `/api/*` calls inside the browser.
export default defineConfig({
  define: buildIdDefine,
  // The whole set's picture worker loads its fonts and art as it needs them.
  worker: { format: "es" },
  plugins: [browserActionCatalog()],
  base: "./",
  build: {
    outDir: "dist-demo",
    emptyOutDir: true,
    target: "es2022",
    rollupOptions: { input: "demo.html" },
  },
});
