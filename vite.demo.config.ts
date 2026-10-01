import { defineConfig } from "vite";

// The hosted demo: a static build with no local server. src/demo/demo-api.ts
// answers the app's `/api/*` calls inside the browser.
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist-demo",
    emptyOutDir: true,
    target: "es2022",
    rollupOptions: { input: "demo.html" },
  },
});
