// Devices off the old plan pages: each tag `plot plan text` finds becomes a
// Device at that spot (its Block from the prefix and the Camera Schedule's
// model, its Typical from the tag's bubble, its room from the schedules),
// then each is nudged until its tag prints where the old set printed it.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { pageOf } from "./read-set.mjs";

const TAG = /^([A-Z]{1,4})-(\d+)-(\d{2})$/;

/** Each plan Sheet's tags with their spot on the Sheet (Viewport inches) and their bubble words. */
export function tagsOn(plot, set, job, number, pageNumber) {
  const text = plot("plan", "text", set, "--page", pageNumber, "--job", job, "--sheet", number);
  const tags = text.lines.filter((line) => TAG.test(line.text));
  return tags.map((tag) => {
    // The bubble's lower half sits right under the tag: its cable on the left, its Typical on the right.
    const below = text.lines.filter((line) => line.cy > tag.cy + 4 && line.cy < tag.cy + 16 && Math.abs(line.cx - tag.cx) < tag.w * 0.9 + 4 && !TAG.test(line.text) && !line.text.startsWith("See "));
    const words = below.sort((a, b) => a.x - b.x).flatMap((line) => line.text.split(" "));
    return { tag: tag.text, sheet: number, at: tag.at, typical: words.length >= 2 ? words.at(-1) : null, cable: words.length >= 2 ? words[0] : null, linedUpBy: text.sheet.linedUpBy };
  });
}

/** Typical codes the old set prints, to the EDC library's: matched by the Legend's titles. */
export function libraryCodes(plot, typicals) {
  const library = plot("library", "list").typicals;
  const words = (text) => new Set(String(text).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1));
  const map = {};
  for (const t of typicals) {
    const family = t.code[0];
    const want = words(t.title);
    let best = null;
    let score = 0;
    for (const entry of library.filter((e) => e.typical[0] === family)) {
      const have = words(entry.subtitle);
      const shared = [...want].filter((w) => have.has(w)).length;
      const s = shared / (want.size + have.size - shared);
      if (s > score) (best = entry), (score = s);
    }
    if (best) map[t.code] = best.typical;
  }
  return map;
}

/** The Block a tag's Device is: a Verkada camera by its model (CD53), every other one by its prefix. */
function blockOf(tag, facts) {
  const prefix = tag.match(TAG)[1];
  if (prefix !== "C") return prefix;
  const row = facts.cameras.find((r) => r.Name === tag);
  if (row?.Manufacturer === "Verkada") return row.Number.replace(/-E$/, "");
  return "C";
}

/** Where the schedules say a Device is (Patching first, then the Cable Schedule's From rows). */
function locationOf(tag, facts) {
  return facts.patching.find((r) => r.Tag === tag)?.Location ?? facts.cables.find((r) => r.From === tag)?.Location ?? null;
}

export function placeDevices({ plot, job, pages, facts, scratch }) {
  const set = path.join(scratch, "..", "handed", "set.pdf");
  const codes = libraryCodes(plot, facts.typicals);
  facts.libraryCodes = codes;
  const plans = facts.sheets.filter((sheet) => sheet.number.startsWith("B")).map((sheet) => sheet.number);
  const found = plans.flatMap((number) => {
    const page = pageOf(pages, number);
    return page ? tagsOn(plot, set, job, number, page.page) : [];
  });
  const order = (t) => { const [, p, f, n] = t.tag.match(TAG); return `${p}-${f.padStart(3, "0")}-${n}`; };
  found.sort((a, b) => order(a).localeCompare(order(b)));
  // Each Block's Typical is the one most of its Devices print (block typical), so a Device names
  // its own only when it differs (the main entry's reader), and no other Typical comes into the job.
  const typicalOf = (t) => (t.typical && codes[t.typical]) || null;
  const byBlock = new Map();
  for (const t of found) {
    const block = blockOf(t.tag, facts);
    const counts = byBlock.get(block) ?? new Map();
    if (typicalOf(t)) counts.set(typicalOf(t), (counts.get(typicalOf(t)) ?? 0) + 1);
    byBlock.set(block, counts);
  }
  const defaults = new Map();
  for (const [block, counts] of byBlock) {
    const top = [...counts].sort((a, b) => b[1] - a[1])[0];
    if (!top) continue;
    defaults.set(block, top[0]);
    plot("block", "typical", job, block, "--typical", top[0]);
  }
  // A first guess: the Device a little above its tag (most tags print under their Device); the symbols fix it.
  const rows = found.map((t) => {
    const block = blockOf(t.tag, facts);
    const own = typicalOf(t);
    return {
      block,
      sheet: t.sheet,
      at: `${t.at.x},${(t.at.y - 0.42).toFixed(3)}`,
      ...(locationOf(t.tag, facts) ? { location: locationOf(t.tag, facts) } : {}),
      ...(own && own !== defaults.get(block) ? { typical: own } : {}),
    };
  });
  const file = path.join(scratch, "devices.json");
  writeFileSync(file, JSON.stringify(rows, null, 1));
  plot("device", "add", job, "--from", file);
  const names = new Set(deviceList(plot, job).map((d) => d.device));
  const missing = found.filter((t) => !names.has(t.tag)).map((t) => t.tag);
  if (missing.length) throw new Error(`Plot numbered these Devices differently from the old set: ${missing.join(", ")}`);
  facts.tags = found;
  return { count: rows.length, sheets: plans };
}

/**
 * Nudge each Device by how far its printed tag sits from the old set's tag,
 * render again, and repeat: a tag prints at a fixed offset from its Device
 * once it settles on the same side, so this lands each Device on its old spot.
 */
export function settleDevices({ plot, job, facts, scratch }) {
  const rounds = [];
  const sheetIds = Object.fromEntries(plot("sheet", "list", job).map((sheet) => [sheet.sheet, sheet.id]));
  for (let round = 1; round <= 8; round += 1) {
    const devices = deviceList(plot, job);
    const actions = [];
    let worst = 0;
    for (const sheet of [...new Set(facts.tags.map((t) => t.sheet))]) {
      const pdf = path.join(scratch, `settle-${sheet}.pdf`);
      plot("page", "render", job, sheet, "--pdf", pdf);
      const now = new Map(tagsOn(plot, pdf, job, sheet, 1).map((t) => [t.tag, t.at]));
      for (const want of facts.tags.filter((t) => t.sheet === sheet)) {
        const at = now.get(want.tag);
        const device = devices.find((d) => d.device === want.tag);
        if (!at || !device) continue;
        const dx = want.at.x - at.x;
        const dy = want.at.y - at.y;
        worst = Math.max(worst, Math.hypot(dx, dy));
        if (Math.hypot(dx, dy) > 0.0015) actions.push({ type: "moveDevices", sheetId: sheetIds[sheet], deviceIds: [device.id], dxIn: dx, dyIn: dy });
      }
    }
    rounds.push({ round, moved: actions.length, worstIn: Math.round(worst * 1000) / 1000 });
    if (actions.length === 0) break;
    const file = path.join(scratch, `settle-${round}.json`);
    writeFileSync(file, JSON.stringify(actions));
    plot("act", job, "--actions", file, "--label", "Line Devices up with the old set");
  }
  const last = rounds.at(-1);
  return `Settled the Devices in ${rounds.length} rounds; the worst tag is ${last.worstIn} in from the old set's (${rounds.map((r) => r.moved).join(", ")} moved).`;
}

export function deviceList(plot, job) {
  return plot("device", "list", job);
}
