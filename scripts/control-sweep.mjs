// Control sweep: does every control in Plot do something?
//
//   npm run site:build            (once, or after a change)
//   node scripts/control-sweep.mjs [--only <words>,<words>] [--round 5] [--out <dir>]
//                                  [--shard 2/4] [--resume [--retry-broken]] [--merge 4] [--dry] [--site <dir>]
//
// Serves dist-site/ (the whole app with the Sample School, kept in the
// browser), and for every surface (top bar, page tabs, dock, left panels,
// right panel for each kind of thing you can select, menus, dialogs) presses
// or changes each control on a fresh copy of the job. It records what moved:
// the DOM, the screen, the desk's pixels, the saved job, or a download. A
// control that moved nothing is a dead control. A style pick that changed the
// saved job but not the desk is a control you cannot see work.
// Sweep 2 added: controls behind a file chooser get a small file; surfaces
// marked `pdf` issue the set before and after each change and compare the
// pages' words and drawing; `--round 2` runs only the surfaces sweep 2 added.
// Sweep 5 added: one browser for the run, a new page for every surface and
// check, parts (`--shard`) run one after another and picked up after a stop
// (`--resume`), then put together (`--merge`). See control-sweep-shard.mjs.
// Writes last-run.json and last-run.md under docs/ui/control-sweep/.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fingerprint, listControls } from "./lib/control-sweep-kit.mjs";
import { runTry, triesFor, useRound3 } from "./lib/control-sweep-act.mjs";
import { serveStatic } from "./lib/control-sweep-serve.mjs";
import { issuePdf, readPdf } from "./lib/control-sweep-pdf.mjs";
import { SURFACES } from "./lib/control-sweep-surfaces.mjs";
import { reportMarkdown, verdict } from "./lib/control-sweep-report.mjs";
import { sweepBrowser } from "./lib/control-sweep-browser.mjs";
import { watchTry } from "./lib/control-sweep-dog.mjs";
import { doneMark, mergeShards, parseShard, resumeFrom, shardFile, shardOf, writeRows } from "./lib/control-sweep-shard.mjs";

const t0 = Date.now();
const secs = () => `${Math.round((Date.now() - t0) / 1000)}s`;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name) => {
  const at = process.argv.indexOf(name);
  return at >= 0 ? process.argv[at + 1] : undefined;
};
const round = arg("--round");
const dry = process.argv.includes("--dry");
useRound3(Number(round ?? 3) >= 3);
const only = arg("--only")?.toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
const outDir = path.resolve(arg("--out") ?? path.join(ROOT, "docs", "ui", "control-sweep"));
mkdirSync(outDir, { recursive: true });

const finish = (rows, note = "") => {
  writeFileSync(path.join(outDir, "last-run.json"), JSON.stringify(rows, null, 1));
  writeFileSync(path.join(outDir, "last-run.md"), reportMarkdown(rows));
  const dead = rows.filter((r) => r.verdict !== "ok" && r.verdict !== "skip");
  console.log(`${rows.length} tries, ${dead.length} to look at${note}. Report: ${path.join(outDir, "last-run.md")}`);
};

// --merge n: the parts' files into one report, no browser.
const merge = arg("--merge");
if (merge) {
  const { rows, missing } = mergeShards(outDir, Number(merge));
  finish(rows, missing.length ? ` (part ${missing.join(", ")} not run yet)` : "");
  process.exit(0);
}

const shard = parseShard(arg("--shard"));
const resume = process.argv.includes("--resume");
const file = shardFile(outDir, shard);
const prior = resumeFrom(file, resume, process.argv.includes("--retry-broken"));
const rows = prior.rows;
const marks = [...prior.marks];
const save = () => writeRows(file, [...rows, ...marks]);
const chosen = shardOf(
  SURFACES.filter((surface) => !only || only.some((word) => `${surface.name} ${surface.where}`.toLowerCase().includes(word)))
    .filter((surface) => !round || (surface.rounds ?? [String(surface.round ?? 1)]).includes(round)),
  shard,
);
if (shard) console.log(`Part ${shard.index} of ${shard.count}: ${chosen.length} surfaces${resume ? `, ${prior.done.size} done before` : ""}`);

// --site <dir>: serve a frozen copy of the built site, so a rebuild mid-run does not change it.
const server = await serveStatic(path.resolve(arg("--site") ?? path.join(ROOT, "dist-site")));
const browser = await sweepBrowser({ url: server.url });
let page = null;
/** The browser itself is gone: stop here, keep what is saved, and say how to pick it up. */
const gone = () => {
  if (browser.alive()) return;
  throw new Error(`The browser closed. What ran is kept in ${file}; run the same command with --resume to go on.`);
};
const load = async () => {
  page = await browser.load();
};
const fresh = async (surface) => {
  await load();
  await surface.setup?.(page);
  await page.waitForTimeout(300);
  if (surface.open) {
    await surface.open(page);
    await page.waitForTimeout(350);
  }
};
// A menu or dialog's own controls: what is there once it opens, less what was there before.
const ownControls = async (surface) => {
  const all = await listControls(page, surface.root, surface.extra);
  if (!surface.open) return all;
  await load();
  await surface.setup?.(page);
  await page.waitForTimeout(300);
  const base = new Set((await listControls(page, surface.root, surface.extra)).map((c) => c.key));
  await fresh(surface);
  return all.filter((c) => !base.has(c.key));
};

/** A surface of checks: each does what he would, start to end, and says what should happen (sweep 3). */
async function runChecks(surface) {
  let checks = surface.checks;
  if (typeof checks === "function") {
    // Sweep 4: a list of checks can be worked out on the page (every command the command line has).
    await browser.boundary();
    await fresh(surface);
    checks = await checks(page);
  }
  for (const check of checks) {
    if (prior.tried.has(`${surface.name}::${check.control}`)) continue;
    const row = { surface: surface.name, where: surface.where, control: check.control, action: check.expected, signals: [], note: "" };
    try {
      await browser.boundary();
      await fresh(surface);
      const done = await watchTry(page, check.control);
      const got = await check.run(page, { fresh: () => fresh(surface) }).finally(done);
      row.note = got.happened;
      row.verdict = got.skip ? "skip" : got.ok ? "ok" : "wrong";
    } catch (error) {
      gone();
      row.note = `could not finish: ${String(error.message).split("\n")[0].slice(0, 140)}`;
      row.verdict = "broken";
    }
    rows.push(row);
    save();
    console.log(`  ${row.verdict.padEnd(6)} ${row.control} · ${row.note}`);
  }
}

/** A surface of controls: list them, then press or change each on a fresh job (sweeps 1 and 2). */
async function runControls(surface) {
  await browser.boundary();
  try {
    // A setup that draws on the desk can miss once (a click lands mid-render): it gets a second go.
    await fresh(surface).catch(() => fresh(surface));
  } catch (error) {
    rows.push({ surface: surface.name, where: surface.where, control: "(setup)", action: "setup", verdict: "broken", signals: [], note: `setup failed: ${String(error.message).split("\n")[0]}` });
    console.log(`  setup failed: ${String(error.message).split("\n")[0]}`);
    return;
  }
  // A surface that prints: the PDF as it issues before any control is touched.
  let paper = null;
  if (surface.pdf && !dry) {
    paper = await issuePdf(page).then((b) => (b ? readPdf(b) : null)).catch(() => null);
    await fresh(surface);
  }
  // A page load that aborts once (the browser busy) gets one more go before the surface is given up.
  const listed = await ownControls(surface).catch(() => fresh(surface).then(() => ownControls(surface))).catch((error) => {
    rows.push({ surface: surface.name, where: surface.where, control: "(setup)", action: "list", signals: [], note: `could not list its controls: ${String(error.message).split("\n")[0]}`, verdict: "broken" });
    return [];
  });
  // The screen color picker (EyeDropper) is the system's own; headless Chrome closes the browser after it (sweep 7).
  const controls = listed.filter((c) => !c.key.includes("data-cp-dropper") && !(surface.skip ?? []).some((s) => c.key.includes(s)));
  // --dry: set each surface up and count its controls, to check the setups.
  if (dry) {
    console.log(`  ${controls.length} controls: ${controls.slice(0, 40).map((c) => c.text || c.key.split("|")[0]).join(" · ")}`);
    return;
  }
  const hooks = {
    reset: () => fresh(surface),
    paperBefore: async () => paper,
    restore: async (before) => {
      // A changed job always starts over; a changed screen first gets Esc.
      const now = await fingerprint(page, { shots: false });
      if (now.doc === before.doc && now.dom === before.dom) return;
      if (now.doc === before.doc) {
        await page.keyboard.press("Escape").catch(() => {});
        await page.keyboard.press("Escape").catch(() => {});
        const back = await fingerprint(page, { shots: false });
        if (back.dom === before.dom && back.doc === before.doc) return;
      }
      await fresh(surface);
    },
  };
  // A long list (one Add per Typical, one row per Sheet) is one control many
  // times over: try the first three of each family and count the rest.
  const families = new Map();
  for (const control of controls) {
    const family = control.key.split("|").map((part) => part.split("=")[0]).join("|").replace(/#\d+$/, "");
    const seen = families.get(family) ?? 0;
    families.set(family, seen + 1);
    if (seen >= 3) continue;
    const queue = triesFor(control);
    for (let qi = 0; qi < queue.length; qi += 1) {
      const attempt = queue[qi];
      let row;
      try {
        const done = await watchTry(page, attempt.control.text || attempt.control.key);
        row = await runTry(page, surface, attempt, hooks).finally(done);
      } catch (error) {
        gone();
        row = { surface: surface.name, where: surface.where, control: attempt.control.text || attempt.control.key, key: attempt.control.key, kind: attempt.control.kind, action: attempt.action, signals: [], note: `could not finish: ${String(error.message).split("\n")[0].slice(0, 120)}` };
        await hooks.reset().catch(() => {});
      }
      // Sweep 3: a question gets each answer in a try of its own, from a fresh start.
      if (row.question && !attempt.answer) {
        for (const words of row.question.answers.slice(0, 3)) queue.push({ ...attempt, answer: words });
        await hooks.reset().catch(() => {});
      }
      row.verdict = verdict(surface, row);
      rows.push(row);
      save();
      console.log(`  ${row.verdict.padEnd(6)} ${row.control} · ${row.action} · ${row.signals.join(",") || "-"} ${row.note} ${row.domPeek ?? ""}`);
    }
  }
}

try {
  for (const surface of chosen) {
    if (prior.done.has(surface.name)) continue;
    // A part picked up after a stop: a surface of controls it was in the middle of starts over.
    if (!surface.checks || dry) for (let i = rows.length - 1; i >= 0; i -= 1) if (rows[i].surface === surface.name) rows.splice(i, 1);
    console.log(`== ${surface.name} (${secs()})`);
    if (surface.checks && !dry) await runChecks(surface);
    else await runControls(surface);
    if (!dry) marks.push(doneMark(surface));
    save();
  }
} finally {
  await browser.close();
  await server.close();
}
if (shard) {
  const dead = rows.filter((r) => r.verdict !== "ok" && r.verdict !== "skip");
  console.log(`Part ${shard.index} of ${shard.count}: ${rows.length} tries, ${dead.length} to look at, in ${Math.round((Date.now() - t0) / 60000)} minutes. Then: node scripts/control-sweep.mjs --merge ${shard.count}`);
} else {
  finish(rows, ` in ${Math.round((Date.now() - t0) / 60000)} minutes`);
}
