// Device symbols read off a plan page: Plot draws each symbol in its Block's
// colors over the placed plan, so the colored strokes drawn over the plan,
// grouped where they touch, are the symbols, each centered on its Device.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { pageOf } from "./read-set.mjs";
import { deviceList } from "./rebuild-devices.mjs";

/** Black lines are bubbles, leaders and the frame; 444444 home runs; 16324f his own Shapes. */
const NOT_SYMBOLS = new Set(["000000", "111111", "444444", "16324f", "ffffff"]);

/** Groups of touching colored strokes, each with its color and its middle on the Sheet. */
export function symbolsOn(plot, pdf, page, job, sheet) {
  const drawn = plot("plan", "text", pdf, "--page", page, "--strokes", "--find", "^$", "--job", job, "--sheet", sheet);
  // A camera is a filled wedge with a black edge, a reader a blue outline: both count.
  const boxes = [...drawn.strokes, ...drawn.fills]
    .filter((s) => !s.inPlaced && !NOT_SYMBOLS.has(s.color))
    .map((s) => {
      const xs = s.at.map((p) => p.x);
      const ys = s.at.map((p) => p.y);
      return { color: s.color, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    })
    // A symbol is small: a wide fill is a background or a band, not a Device.
    .filter((b) => b.x1 - b.x0 < 1 && b.y1 - b.y0 < 1);
  const groups = [];
  for (const box of boxes) {
    const touching = groups.filter((g) => box.x0 <= g.x1 + 0.02 && box.x1 >= g.x0 - 0.02 && box.y0 <= g.y1 + 0.02 && box.y1 >= g.y0 - 0.02);
    const merged = touching.reduce((g, t) => ({ colors: new Set([...g.colors, ...t.colors]), x0: Math.min(g.x0, t.x0), y0: Math.min(g.y0, t.y0), x1: Math.max(g.x1, t.x1), y1: Math.max(g.y1, t.y1) }), { colors: new Set([box.color]), ...box });
    for (const t of touching) groups.splice(groups.indexOf(t), 1);
    groups.push(merged);
  }
  return groups.map((g) => ({ color: [...g.colors].sort().join("+"), at: { x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2 }, size: Math.max(g.x1 - g.x0, g.y1 - g.y0) }));
}

/**
 * Each Device onto its symbol in the old set: the rebuilt page says which
 * colors each Device's symbol has; the old page's symbols of those colors go
 * to the Devices whose old tags are nearest. One undo step. Returns how
 * many moved; run it again until none do (a Device that started on top of
 * another one finds its own symbol once the other has gone).
 */
export function snapToSymbols({ plot, job, pages, facts, scratch }) {
  const set = path.join(scratch, "..", "handed", "set.pdf");
  const sheetIds = Object.fromEntries(plot("sheet", "list", job).map((s) => [s.sheet, s.id]));
  const devices = deviceList(plot, job);
  const actions = [];
  for (const sheet of [...new Set(facts.tags.map((t) => t.sheet))]) {
    const pdf = path.join(scratch, `symbols-${sheet}.pdf`);
    plot("page", "render", job, sheet, "--pdf", pdf);
    const mine = symbolsOn(plot, pdf, 1, job, sheet);
    const old = symbolsOn(plot, set, pageOf(pages, sheet).page, job, sheet);
    const here = devices.filter((d) => d.sheet === sheet);
    const colorOf = new Map();
    // A symbol is a Device's when each is the other's nearest (a WAP drawn in black has none of its own).
    const gap = (s, d) => Math.hypot(s.at.x - d.at[0], s.at.y - d.at[1]);
    for (const d of here) {
      const s = [...mine].sort((a, b) => gap(a, d) - gap(b, d))[0];
      if (!s || gap(s, d) > 0.3) continue;
      const back = [...here].sort((a, b) => gap(s, a) - gap(s, b))[0];
      if (back === d) colorOf.set(d.device, s);
    }
    const pairs = [];
    for (const d of here) {
      const tag = facts.tags.find((t) => t.tag === d.device);
      const symbol = colorOf.get(d.device);
      if (!tag || !symbol) continue;
      for (const s of old.filter((o) => o.color === symbol.color)) pairs.push({ d, s, mine: symbol, cost: Math.hypot(s.at.x - tag.at.x, s.at.y - tag.at.y) });
    }
    const usedD = new Set();
    const usedS = new Set();
    for (const p of pairs.sort((a, b) => a.cost - b.cost)) {
      if (usedD.has(p.d) || usedS.has(p.s) || p.cost > 1.5) continue;
      usedD.add(p.d);
      usedS.add(p.s);
      // Symbol to symbol, so a symbol that is not centered on its Device still lands right.
      const dx = p.s.at.x - p.mine.at.x;
      const dy = p.s.at.y - p.mine.at.y;
      if (Math.hypot(dx, dy) > 0.001) actions.push({ type: "moveDevices", sheetId: sheetIds[sheet], deviceIds: [p.d.id], dxIn: dx, dyIn: dy });
    }
  }
  if (actions.length) {
    const file = path.join(scratch, "symbols.json");
    writeFileSync(file, JSON.stringify(actions));
    plot("act", job, "--actions", file, "--label", "Devices onto the old set's symbols");
  }
  return actions.length;
}
