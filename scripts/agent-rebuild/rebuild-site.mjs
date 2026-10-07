// The site plan: the aerial where the old page has it, at the scale its
// title block prints, and the hand-drawn lines and words over it, all read
// with `plot plan text --strokes` (each picture's box, each line's corners).
import { writeFileSync } from "node:fs";
import path from "node:path";
import { pageOf } from "./read-set.mjs";

/** Feet and inches to the nearest 1/16 in, as `sheet scale --length` takes them. */
const feet = (ft) => {
  const whole = Math.floor(ft);
  return `${whole}'-${(Math.round((ft - whole) * 12 * 16) / 16).toFixed(4)}"`;
};

export function rebuildSite({ plot, job, pages, facts, aerial, scratch }) {
  const sheet = facts.sheets.find((s) => s.number.startsWith("B") && /site/i.test(s.title));
  if (!sheet) return null;
  const set = path.join(scratch, "..", "handed", "set.pdf");
  const page = pageOf(pages, sheet.number);
  const old = plot("plan", "text", set, "--page", page.page, "--strokes", "--job", job, "--sheet", sheet.number);
  const photo = old.images.sort((a, b) => b.w * b.h - a.w * a.h)[0];
  if (!photo) return `${sheet.number} has no picture to put back.`;
  const want = photo.at;
  const placed = plot("sheet", "plan", job, sheet.number, "--file", aerial).plan;
  // The title block's scale; a length across the whole picture reads true at it once the picture is its old width.
  const label = facts.scales[sheet.number];
  const perFoot = scaleInPerFoot(label);
  const box = placed.box;
  const y = box.y + box.h / 2;
  // The title block's scale reads true on the paper the set was printed on: an 11x17 page shows the
  // Sheet at 11/24 size, so a paper inch is 72 * inchesPerPoint Sheet inches.
  const paperIn = want.w / (72 * old.sheet.inchesPerPoint);
  plot("sheet", "scale", job, sheet.number, "--from", `${box.x},${y}`, "--to", `${box.x + box.w},${y}`, "--length", feet(paperIn / perFoot), "--snap", label);
  const sheetId = plot("sheet", "list", job).find((s) => s.sheet === sheet.number).id;
  const ptIn = old.sheet.inchesPerPoint;
  const actions = [{ type: "nudgeUnderlay", sheetId, xIn: want.x, yIn: want.y }];
  // His lines and words over the photo: Plot's own blue (16324f) strokes, read corner by corner.
  const pt = (p) => ({ xIn: p.x, yIn: p.y });
  const strokes = old.strokes.filter((s) => s.color === "16324f");
  // His words are the ones inside his boxes (below), at whatever size he set them: since 6685049 a text box
  // carries its own Size (6.29 pt from the tools), so a size cut-off no longer tells them from the room names.
  const texts = old.lines.filter((line) => line.at && !line.angle && !/^[A-Z]{1,4}-\d+-\d{2}$/.test(line.text) && !/^(A\d|N\d|[A-Z]\d)( |$)/.test(line.text));
  const boxes = strokes.filter((s) => s.points.length >= 4 && !s.dash);
  for (const s of strokes.filter((x) => x.dash)) {
    const style = { weightIn: round(s.width * ptIn), dash: s.dash.map((d) => round(d * ptIn)), color: "#16324f" };
    actions.push(s.at.length > 2 ? { type: "drawPolyline", sheetId, points: s.at.map(pt), stroke: style } : { type: "drawLine", sheetId, a: pt(s.at[0]), b: pt(s.at[1]), stroke: style });
  }
  const leaders = strokes.filter((s) => s.points.length === 2 && !s.dash);
  for (const b of boxes) {
    const [x0, y0] = [Math.min(...b.at.map((p) => p.x)), Math.min(...b.at.map((p) => p.y))];
    const [x1, y1] = [Math.max(...b.at.map((p) => p.x)), Math.max(...b.at.map((p) => p.y))];
    const inside = texts.filter((t) => t.at.x > x0 && t.at.x < x1 && t.at.y > y0 && t.at.y < y1).sort((p, q) => p.y - q.y);
    const words = inside.map((t) => t.text).join("\n");
    // A callout's leader leaves from one of its box's corners (the nearest to the tip), not always the top left.
    const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
    const onCorner = (p) => corners.some(([cx, cy]) => Math.abs(p.x - cx) < 0.01 && Math.abs(p.y - cy) < 0.01);
    const leader = leaders.find((l) => l.at.some(onCorner));
    // The words' printed size is the box's Size, as the old set shows it.
    // The set prints at 11x17 points; a box's Size is in the Sheet's own points (ptIn * 72 of them per point).
    const sizePt = inside[0] ? { sizePt: Math.round(inside[0].size * ptIn * 72 * 1000) / 1000 } : {};
    const size = { origin: { xIn: x0, yIn: y0 }, widthIn: round(x1 - x0), heightIn: round(y1 - y0), text: words, ...sizePt };
    actions.push(leader ? { type: "drawCallout", sheetId, tip: pt(leader.at.find((p) => !onCorner(p))), ...size } : { type: "drawText", sheetId, ...size });
  }
  const file = path.join(scratch, "site.json");
  writeFileSync(file, JSON.stringify(actions, null, 1));
  plot("act", job, "--actions", file, "--label", "Site plan as the old set has it");
  return `Put the aerial on ${sheet.number} at ${label}, ${want.w} in wide, and ${actions.length - 1} lines and notes over it.`;
}

const round = (v) => Math.round(v * 10000) / 10000;

/** Paper inches per real foot from a label like 3/64" = 1'-0". */
function scaleInPerFoot(label) {
  const m = label.match(/^([\d/ ]+)"\s*=\s*1'-0"$/);
  if (!m) throw new Error(`Plot's rebuild reads architectural scales only, not ${label}`);
  return m[1].trim().split(" ").reduce((sum, part) => {
    const [a, b] = part.split("/").map(Number);
    return sum + (b ? a / b : a);
  }, 0);
}
