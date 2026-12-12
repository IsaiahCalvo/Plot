#!/bin/sh
# Unminified test site in dist-raw/ for profiles (seed copied from dist-site/, which must be built first).
cd "$(dirname "$0")/../.." && rm -rf dist-raw && node_modules/vite/bin/vite.js build -c vite.site.config.ts --minify false --outDir dist-raw --logLevel error && mv dist-raw/site.html dist-raw/index.html && cp -r dist-site/seed dist-raw/
