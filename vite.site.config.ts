import { defineConfig } from "vite";

// The live test site: the whole app as static files with relative paths, no
// local server. src/demo/demo-api.ts answers the app's `/api/*` calls in the
// browser; scripts/demo/build-site.mjs runs this and finishes dist-site/.
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist-site",
    emptyOutDir: true,
    target: "es2022",
    chunkSizeWarningLimit: 8000,
    rollupOptions: {
      input: "site.html",
      output: {
        // Every script ends in .js, so any static host serves it as JavaScript (pdf.js ships its worker as .mjs).
        assetFileNames: (asset) => (asset.names?.[0] ?? asset.name ?? "").endsWith(".mjs") ? "assets/[name]-[hash].js" : "assets/[name]-[hash][extname]",
      },
    },
  },
});
