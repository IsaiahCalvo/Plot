import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { browserActionCatalog } from "./src/agent/actions-catalog.ts";
import { buildIdDefine } from "./build-id.config.ts";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ART_NOW = path.join(ROOT, "src/document/typical-gen/art-now.ts");
const ART_NOW_SITE = path.join(ROOT, "src/document/typical-gen/art-now-site.ts");
const ART_BUNDLE = path.join(ROOT, "src/document/typical-gen/art-bundle.ts");

/**
 * The drawing art (src/document/typical-gen/art.ts) is most of the app's
 * script. The site leaves it out of the first scripts: art-now.ts becomes
 * art-now-site.ts, and art.ts fetches the art from its own file once the
 * first screen is up, and the page asks for that file at once (prefetchArt).
 * The desk, `plot` and the tests keep it bundled.
 */
function artAfterFirstScreen(): Plugin[] {
  return [{
    name: "plot-art-after-first-screen",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!importer || !source.endsWith("art-now.ts")) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      return resolved && path.normalize(resolved.id) === ART_NOW ? ART_NOW_SITE : resolved;
    },
  }, prefetchArt()];
}

/**
 * The art file used to start downloading only once the app's scripts had run,
 * and a cover held every click and key until it landed (art-gate.ts). The page
 * now asks for it at once, at the browser's lowest priority, so it downloads
 * beside the app's own scripts without slowing them, and `loadArt()` finds it
 * already in the cache. The cover then lifts at about the same time the job
 * shows, instead of a whole extra download later.
 */
function prefetchArt(): Plugin {
  return {
    name: "plot-prefetch-art",
    apply: "build",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const art = Object.values(bundle).find(
          (file) => file.type === "chunk" && file.facadeModuleId !== null && path.normalize(file.facadeModuleId) === ART_BUNDLE,
        );
        const page = bundle["site.html"];
        if (!art || !page || page.type !== "asset" || typeof page.source !== "string") {
          this.error("plot-prefetch-art: could not find the art chunk or site.html");
        }
        const link = `<link rel="prefetch" as="script" crossorigin href="./${art.fileName}">`;
        page.source = page.source.replace("</head>", `  ${link}\n</head>`);
      },
    },
  };
}

/**
 * Libraries in files of their own, named by library, so a new Plot build only
 * changes the app's own files and a browser keeps these cached between deploys
 * (Survey splits the same way, vite.config.js).
 */
function vendorChunk(id: string): string | undefined {
  if (!id.includes("node_modules")) return undefined;
  if (id.includes("/pdfjs-dist/")) return "vendor-pdfjs";
  // @pdf-lib/fontkit stays in its own lazy chunk: only the paper fonts need it.
  if (id.includes("/@pdf-lib/fontkit/")) return undefined;
  // So does @cantoo/pdf-lib, with what it brings: only a locked PDF needs it (pdf-unlock.ts).
  if (id.includes("/@cantoo/")) return undefined;
  if (id.includes("/pdf-lib/") || id.includes("/@pdf-lib/")) return "vendor-pdflib";
  if (id.includes("/@supabase/")) return "vendor-supabase";
  // The grid's styles come with the desk; in the engine's chunk they would bring the engine along (#775).
  if (id.endsWith(".css")) return undefined;
  if (id.includes("/jspreadsheet-ce/") || id.includes("/@jspreadsheet/") || id.includes("/jsuites/")) return "vendor-grid";
  return undefined;
}

// The hosted Plot app: static files with relative paths, no
// local server. src/demo/demo-api.ts answers the app's `/api/*` calls in the
// browser; scripts/demo/build-site.mjs runs this and finishes dist-site/.
export default defineConfig({
  define: buildIdDefine,
  base: "./",
  plugins: [artAfterFirstScreen(), browserActionCatalog()],
  worker: {
    // The whole set's picture worker loads its fonts and art as it needs them.
    format: "es",
    // The page hands that worker the art it already has (art.ts `artToShare`), so it only needs the first of the two plugins.
    plugins: () => artAfterFirstScreen().slice(0, 1),
    rollupOptions: { output: { entryFileNames: "assets/[name]-[hash]-b.js", chunkFileNames: "assets/[name]-[hash]-b.js", assetFileNames: "assets/[name]-[hash]-b[extname]" } },
  },
  build: {
    outDir: "dist-site",
    emptyOutDir: true,
    target: "es2022",
    chunkSizeWarningLimit: 8000,
    rollupOptions: {
      input: "site.html",
      output: {
        manualChunks: vendorChunk,
        // Every script ends in .js, so any static host serves it as JavaScript (pdf.js ships its worker as .mjs).
        // The "-b" gives every file a new address. While the Dec 22 2026 release went out, the old
        // site answered some of the new names with its page, marked to keep for a year, and
        // Cloudflare kept those answers. public/assets/404.html stops that for later releases.
        entryFileNames: "assets/[name]-[hash]-b.js",
        chunkFileNames: "assets/[name]-[hash]-b.js",
        assetFileNames: (asset) => (asset.names?.[0] ?? asset.name ?? "").endsWith(".mjs") ? "assets/[name]-[hash]-b.js" : "assets/[name]-[hash]-b[extname]",
      },
    },
  },
});
