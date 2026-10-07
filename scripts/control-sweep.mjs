// Control sweep: does every control in Plot do something?
//
//   npm run site:build            (once, or after a change)
//   node scripts/control-sweep.mjs [--only <words>,<words>] [--round 2] [--out <dir>]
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
// Writes last-run.json and last-run.md under docs/ui/control-sweep/.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { fingerprint, installHelpers, listControls } from "./lib/control-sweep-kit.mjs";
const t0 = Date.now();
const secs = () => `${Math.round((Date.now() - t0) / 1000)}s`;
import { runTry, triesFor, useRound3 } from "./lib/control-sweep-act.mjs";
import { serveStatic } from "./lib/control-sweep-serve.mjs";
import { installPdfCatch, issuePdf, readPdf } from "./lib/control-sweep-pdf.mjs";
import { SURFACES } from "./lib/control-sweep-surfaces.mjs";
import { reportMarkdown, verdict } from "./lib/control-sweep-report.mjs";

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

const server = await serveStatic(path.join(ROOT, "dist-site"));
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const rows = [];
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await installHelpers(context);
  // Copy on a schedule card writes the clipboard, as it would for him.
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await installPdfCatch(context);
  // Sweep 4: a page the browser crashed (out of memory on a busy machine) is replaced, not the run.
  const newPage = async () => {
    const fresh = await context.newPage();
    fresh.on("dialog", (dialog) => dialog.dismiss().catch(() => {}));
    fresh.on("crash", () => console.log("  (the page crashed: the next try starts a new one)"));
    return fresh;
  };
  let page = await newPage();
  // A fresh Sample School; a load the page aborts (its own navigation still going) is tried again.
  const load = async () => {
    for (let i = 0; ; i += 1) {
      try {
        if (page.isClosed() || i > 0) {
          await page.close().catch(() => {});
          page = await newPage();
        }
        await page.goto(`${server.url}/index.html?reset`);
        break;
      } catch (error) {
        if (i >= 2) throw error;
        await page.goto("about:blank").catch(() => {});
        await page.waitForTimeout(1000);
      }
    }
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    await page.waitForTimeout(1200);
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
  for (const surface of SURFACES) {
    if (only && !only.some((word) => `${surface.name} ${surface.where}`.toLowerCase().includes(word))) continue;
    if (round && !(surface.rounds ?? [String(surface.round ?? 1)]).includes(round)) continue;
    console.log(`== ${surface.name} (${secs()})`);
    // Sweep 3: a surface of checks does what he would, start to end, and says what should happen.
    if (surface.checks && !dry) {
      // Sweep 4: a list of checks can be worked out on the page (every command the command line has).
      let checks = surface.checks;
      if (typeof checks === "function") {
        await fresh(surface);
        checks = await checks(page);
      }
      for (const check of checks) {
        const row = { surface: surface.name, where: surface.where, control: check.control, action: check.expected, signals: [], note: "" };
        try {
          await fresh(surface);
          const got = await check.run(page, { fresh: () => fresh(surface) });
          row.note = got.happened;
          row.verdict = got.skip ? "skip" : got.ok ? "ok" : "wrong";
        } catch (error) {
          row.note = `could not finish: ${String(error.message).split("\n")[0].slice(0, 140)}`;
          row.verdict = "broken";
        }
        rows.push(row);
        console.log(`  ${row.verdict.padEnd(6)} ${row.control} · ${row.note}`);
      }
      writeFileSync(path.join(outDir, "last-run.json"), JSON.stringify(rows, null, 1));
      continue;
    }
    try {
      // A setup that draws on the desk can miss once (a click lands mid-render): it gets a second go.
      await fresh(surface).catch(() => fresh(surface));
    } catch (error) {
      rows.push({ surface: surface.name, where: surface.where, control: "(setup)", action: "setup", verdict: "broken", signals: [], note: `setup failed: ${String(error.message).split("\n")[0]}` });
      console.log(`  setup failed: ${String(error.message).split("\n")[0]}`);
      continue;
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
    const controls = listed.filter((c) => !(surface.skip ?? []).some((s) => c.key.includes(s)));
    // --dry: set each surface up and count its controls, to check the setups.
    if (dry) {
      console.log(`  ${controls.length} controls: ${controls.slice(0, 40).map((c) => c.text || c.key.split("|")[0]).join(" · ")}`);
      continue;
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
          row = await runTry(page, surface, attempt, hooks);
        } catch (error) {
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
        console.log(`  ${row.verdict.padEnd(6)} ${row.control} · ${row.action} · ${row.signals.join(",") || "-"} ${row.note} ${row.domPeek ?? ""}`);
      }
    }
    writeFileSync(path.join(outDir, "last-run.json"), JSON.stringify(rows, null, 1));
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(path.join(outDir, "last-run.json"), JSON.stringify(rows, null, 1));
writeFileSync(path.join(outDir, "last-run.md"), reportMarkdown(rows));
const dead = rows.filter((r) => r.verdict !== "ok" && r.verdict !== "skip");
console.log(`${rows.length} tries, ${dead.length} to look at, in ${Math.round((Date.now() - t0) / 60000)} minutes. Report: ${path.join(outDir, "last-run.md")}`);
