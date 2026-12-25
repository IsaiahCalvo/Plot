/**
 * Check a vendor-art bundle the way Plot will load it.
 *
 *   node .claude/skills/plot-new-system/scripts/check_bundle.ts <bundle.json>
 *
 * Runs the repo's own parseVendorArt and registerVendorArt (vendor.ts), then prints
 * {ok, maker, looks, models, views:[{id, view, size, prims}]}; on any problem it prints
 * {ok:false, error} and exits 1. Also flags line work that runs outside its view box.
 */
import { readFileSync } from "node:fs";
import {
  parseVendorArt,
  registerVendorArt,
  vendorModelStencil,
  vendorStencil,
} from "../../../../src/document/typical-gen/symbols/products/vendor.ts";

function fail(error: string): never {
  console.log(JSON.stringify({ ok: false, error }));
  process.exit(1);
}

const file = process.argv[2];
if (!file) fail("Usage: node check_bundle.ts <bundle.json>");

let raw: unknown;
try {
  raw = JSON.parse(readFileSync(file, "utf8"));
} catch (e) {
  fail(`Cannot read ${file}: ${(e as Error).message}`);
}

try {
  const bundle = parseVendorArt(raw);
  const looks = registerVendorArt(raw);
  const views: { id: string; view: string; size: [number, number]; prims: number; segs: number; outside: number }[] = [];
  let models = 0;
  for (const s of bundle.stencils) {
    if (vendorStencil(s.id) !== s) fail(`${s.id} did not register`);
    for (const m of s.models) {
      models++;
      if (!vendorModelStencil(`${bundle.maker}/${m.model}`)) fail(`${bundle.maker}/${m.model} does not resolve`);
    }
    for (const [view, v] of Object.entries(s.views)) {
      const [w, h] = v.size;
      const tol = 0.02 * Math.max(w, h);
      let segs = 0;
      let outside = 0;
      for (const p of v.prims) {
        for (const sg of p.segs) {
          if (sg[0] === "Z") continue;
          segs++;
          const n = sg.slice(1) as number[];
          for (let i = 0; i + 1 < n.length; i += 2) {
            const x = n[i]!;
            const y = n[i + 1]!;
            if (x < -tol || y < -tol || x > w + tol || y > h + tol) outside++;
          }
        }
      }
      if (outside) fail(`${s.id} ${view}: ${outside} points fall outside its ${w} x ${h} in box`);
      views.push({ id: s.id, view, size: v.size, prims: v.prims.length, segs, outside });
    }
  }
  console.log(JSON.stringify({ ok: true, maker: bundle.maker, looks, models, views }, null, 1));
} catch (e) {
  fail((e as Error).message);
}
