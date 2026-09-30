// The details the overlay sheets compare. Each region is a crop of the
// Schneider page (points) and the same-size crop of Plot's drawing, lined up
// on one anchor that both drawings share (a box corner, a line end, a circle
// centre). `ours` names the Plot primitive by tag; `s` is the matching point
// on the PDF page, measured with PyMuPDF.

export const REGIONS = [
  // Door Type A1, SEC-L01 (page 81)
  { job: "a1", name: "a1-elevations", item: "3, 1, 9", page: 81, rect: [70, 40, 345, 180], s: [94.5, 72], ours: { tag: "ceiling", at: "start" } },
  { job: "a1", name: "a1-key-list", item: "1", page: 81, rect: [244, 84, 345, 142], s: [252, 93.37], ours: { tag: "keyList", at: "center" } },
  { job: "a1", name: "a1-home-runs-and-tags", item: "7, 9", page: 81, rect: [75, 272, 300, 380], s: [79.36, 360], ours: { tag: "junctionBox", at: "topLeft" } },
  { job: "a1", name: "a1-rex-breakout", item: "2", page: 81, rect: [228, 435, 300, 500], s: [79.36, 360], ours: { tag: "junctionBox", at: "topLeft" } },
  { job: "a1", name: "a1-hinge-and-regroup", item: "2, 7", page: 81, rect: [215, 535, 305, 625], s: [247.5, 562.5], ours: { tag: "device:PTH", at: "topLeft" } },
  { job: "a1", name: "a1-card-reader", item: "4", page: 81, rect: [80, 600, 172, 762], s: [91.13, 684], ours: { tag: "device:CR", at: "topLeft" } },
  { job: "a1", name: "a1-door-contact", item: "5", page: 81, rect: [165, 600, 215, 762], s: [180, 684], ours: { tag: "device:DC", at: "topLeft" } },
  { job: "a1", name: "a1-lock-rex", item: "6, 2", page: 81, rect: [225, 600, 300, 765], s: [238.72, 684], ours: { tag: "device:LK", at: "topLeft" } },
  { job: "a1", name: "a1-wiring", item: "all", page: 81, rect: [58, 270, 336, 770], s: [79.36, 360], ours: { tag: "junctionBox", at: "topLeft" } },
  { job: "a1w", name: "a1w-card-reader-full-terminals", item: "4", page: 81, rect: [80, 600, 172, 762], s: [91.13, 684], ours: { tag: "device:CR", at: "topLeft" } },
  { job: "a1w", name: "a1w-home-runs-and-tags", item: "7, 9", page: 81, rect: [75, 272, 300, 380], s: [79.36, 360], ours: { tag: "junctionBox", at: "topLeft" } },
  { job: "a1w", name: "a1w-wiring", item: "all", page: 81, rect: [58, 270, 336, 770], s: [79.36, 360], ours: { tag: "junctionBox", at: "topLeft" } },
  // Camera Type N1, SEC-O01 (page 95)
  { job: "n1", name: "n1-recessed", item: "8", page: 95, rect: [80, 45, 322, 155], s: [90, 74.73], ours: { tag: "slab", at: "topLeft", index: 0 } },
  { job: "n1", name: "n1-surface", item: "8", page: 95, rect: [318, 45, 560, 125], s: [324, 75.05], ours: { tag: "slab", at: "topLeft", index: 1 } },
  { job: "n1", name: "n1-key-note", item: "1, 9", page: 95, rect: [140, 165, 360, 235], s: [153, 177.24], ours: { tag: "keyList", at: "center" } },
  { job: "n1", name: "n1-wiring", item: "7, 9", page: 95, rect: [200, 265, 460, 760], s: [220.5, 360], ours: { tag: "junctionBox", at: "topLeft" } },
];

/** The anchor point of the `index`-th primitive with `tag`, paper inches. */
export function anchorOf(prims, { tag, at, index = 0 }) {
  const hits = prims.filter((p) => p.tag === tag);
  const p = hits[index];
  if (!p) throw new Error(`No primitive tagged ${tag} #${index}`);
  if (p.t === "rect") return at === "center" ? [p.x + p.w / 2, p.y + p.h / 2] : [p.x, p.y];
  if (p.t === "line") return [Math.min(p.x1, p.x2), p.y1];
  if (p.t === "path") {
    const xs = [];
    const ys = [];
    for (const sg of p.segs) for (let i = 1; i + 1 < sg.length; i += 2) { xs.push(sg[i]); ys.push(sg[i + 1]); }
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return at === "center" ? [(x0 + x1) / 2, (y0 + y1) / 2] : [x0, y0];
  }
  throw new Error(`Cannot anchor on ${p.t}`);
}
