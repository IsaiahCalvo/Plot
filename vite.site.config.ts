import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { browserActionCatalog } from "./src/agent/actions-catalog.ts";
import { buildIdDefine } from "./build-id.config.ts";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ART_NOW = path.join(ROOT, "src/document/typical-gen/art-now.ts");
const ART_NOW_SITE = path.join(ROOT, "src/document/typical-gen/art-now-site.ts");

/**
 * The drawing art (src/document/typical-gen/art.ts) is most of the app's
 * script. The site leaves it out of the first scripts: art-now.ts becomes
 * art-now-site.ts, and art.ts fetches the art from its own file once the
 * first screen is up. The desk, `plot` and the tests keep it bundled.
 */
function artAfterFirstScreen(): Plugin {
  return {
    name: "plot-art-after-first-screen",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!importer || !source.endsWith("art-now.ts")) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      return resolved && path.normalize(resolved.id) === ART_NOW ? ART_NOW_SITE : resolved;
    },
  };
}

// The hosted Plot app: static files with relative paths, no
// local server. src/demo/demo-api.ts answers the app's `/api/*` calls in the
// browser; scripts/demo/build-site.mjs runs this and finishes dist-site/.
export default defineConfig({
  define: buildIdDefine,
  base: "./",
  plugins: [artAfterFirstScreen(), browserActionCatalog()],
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
