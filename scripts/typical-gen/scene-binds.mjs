// Which lifted words come from data: for every Schneider preset that names a
// scene, find the scene's word runs that say the preset's title, key lines,
// box labels, terminal names, cable label / home words and notes, and write
// scripts/typical-gen/scene-regions/binds.json for lift-scene.py to mark them.
//
//   node --experimental-strip-types scripts/typical-gen/scene-binds.mjs
//   then: python3 scripts/typical-gen/lift-scene.py   (marks the binds)
//
// Data that matches no run is listed: fix the preset so it says what Schneider wrote.
import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const gen = await import(pathToFileURL(join(root, "src/document/typical-gen/index.ts")).href);
const { SCENES } = await import(pathToFileURL(join(root, "src/document/typical-gen/scenes/index.ts")).href);
const specs = [gen.CAMERA_N1, ...gen.ROCK_CENTER_CAMERAS, ...gen.MADISON_550_CAMERAS, ...gen.COLUMBIA_CAMERAS, ...gen.GALAXY_CAMERAS].filter((s) => s.scene && SCENES[s.scene]);
const norm = (s) => s.replace(/\s+/g, " ").trim();
const out = {};
let misses = 0;

for (const spec of specs) {
  const scene = SCENES[spec.scene];
  const runs = scene.items.filter((it) => it[0] === "t").map((it) => ({ x: it[1], y: it[2], s: it[3], size: it[4], rot: it[6], len: it[7] }));
  const taken = new Set();
  const binds = [];
  /** Consecutive runs (same turn, stacked one line apart) that together say `value`. */
  const find = (value, prefer) => {
    const want = norm(value);
    const hits = [];
    for (const r of runs) {
      if (taken.has(r) || !want.startsWith(norm(r.s))) continue;
      const lines = [r];
      let text = norm(r.s);
      while (text.length < want.length) {
        const last = lines[lines.length - 1];
        const r0 = (last.rot * Math.PI) / 180;
        const [nx, ny] = [-Math.sin(r0), Math.cos(r0)];
        const next = runs.find((q) => !taken.has(q) && !lines.includes(q) && q.rot === last.rot && Math.abs(q.size - last.size) < 0.01 && (() => {
          const dn = (q.x - last.x) * nx + (q.y - last.y) * ny;
          return dn > 0 && dn < (last.size / 72) * 2.2 && Math.abs((q.x - last.x) * -ny + (q.y - last.y) * nx) < 3;
        })() && want.startsWith(`${text} ${norm(q.s)}`));
        if (!next) break;
        lines.push(next);
        text = `${text} ${norm(next.s)}`;
      }
      if (text === want) hits.push(lines);
    }
    if (!hits.length) return null;
    hits.sort(prefer);
    return hits[0];
  };
  const lowest = (a, b) => b[0].y - a[0].y; // the wiring column sits at the bottom
  const keyed = (a, b) => keyScore(b) - keyScore(a);
  const keyScore = (lines) => (runs.some((q) => /^\d+$/.test(q.s) && Math.abs(q.y - lines[0].y) < 0.02 && lines[0].x - q.x > 0 && lines[0].x - q.x < 0.2) ? 1 : 0);
  const add = (to, value, prefer = lowest) => {
    if (!value) return;
    const lines = find(value, prefer);
    if (!lines) {
      console.warn(`${spec.scene}: ${to} "${value}" not on the sheet`);
      misses += 1;
      return;
    }
    for (const l of lines) taken.add(l);
    binds.push({ to, lines: lines.map((l) => [l.s, l.x, l.y]) });
  };
  add("title", spec.title, (a, b) => a[0].y - b[0].y);
  for (const p of spec.parts) if (p.keyed !== false && p.keyText) add(`key:${p.id}`, p.keyText, keyed);
  spec.notes?.paragraphs.forEach((t, k) => add(`note:${k}`, t, (a, b) => a[0].y - b[0].y));
  for (const p of spec.parts) {
    if (p.kind !== "mountKit" && p.kind !== "junctionBox") add(`label:${p.id}`, p.label);
    p.terminals.forEach((t, k) => (t.text ?? t.name).length > 0 && find(t.text ?? t.name, lowest) && add(`term:${p.id}:${k}`, t.text ?? t.name));
  }
  for (const c of spec.cables) for (const f of ["label", "home", "tickText"]) if (typeof c[f] === "string") add(`cable:${c.id}:${f}`, c[f]);
  out[spec.scene] = binds;
}
writeFileSync(join(root, "scripts/typical-gen/scene-regions/binds.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`binds for ${Object.keys(out).length} scenes, ${misses} values not on the sheet`);
