import { TEXT, WEIGHT, pt, shift, type PathSeg, type Prim } from "./geometry.ts";
import type { Callout } from "./camera-callouts.ts";
import { keyAt, stackCallouts, type ViewOut, inkBounds } from "./av-view-parts.ts";
import { deviceArt } from "./av-wall-art.ts";
import { N2, hatchedWall, wallWord } from "./av-wall-n2.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * Surface-mounted wall sections on a hatched wall, as SE-011 SEC-O01 N2's
 * right view ("Concrete Surface Wall Mounted"): hatched 0.0625 in wall, no
 * ceiling, "Wall" up its foot, the device on the room face at N2's size with
 * its bubble inside it, the words in one column right of the wall.
 * - Siren (Edwards 5530M installation sheet, Figure 1): the signal box flat
 *   on the wall, the horn on top of it, two raceways into the 1/2" knockouts
 *   in the box bottom, one for the signal cable and one for the 120 VAC power
 *   and earth ground (Figure 4 keeps them apart).
 * - Exterior horn: the horn on its strap, the Bogen TCSPT1 terminal cover on
 *   the horn's back, the conduit from the cover through the wall into the
 *   building, cut with a break inside.
 */

type Co = Callout & { dy?: number };
const HALF_INCH = 0.045;

/** A conduit of width `w` from (x, y0) to its broken end at y1 (above or below), N2's wavy cut. */
function conduitV(x: number, y0: number, y1: number, w: number): Prim {
  const s = Math.sign(y1 - y0) || -1;
  const k = w / N2.conduitW;
  const P = (dx: number, dy: number): [number, number] => [x + w + dx * k, y1 - s * dy * k];
  const segs: PathSeg[] = [["M", x + w, y0], ["L", x + w, y1], ["C", ...P(-0.0064, -0.0122), ...P(-0.0187, -0.0146), ...P(-0.0273, -0.0056)], ["C", ...P(-0.0287, -0.004), ...P(-0.0301, -0.0021), ...P(-0.0312, 0)], ["C", ...P(-0.0376, 0.0121), ...P(-0.05, 0.0146), ...P(-0.0586, 0.0056)], ["C", ...P(-0.06, 0.0039), ...P(-0.0614, 0.0021), x, y1], ["L", x, y0], ["Z"]];
  return { t: "path", segs, w: WEIGHT.frame, fill: "#fff", tag: "conduit" };
}

/** The same conduit lying horizontal, from x0 to its broken end at x1 (right). */
function conduitH(x0: number, y: number, x1: number, w: number): Prim {
  const k = w / N2.conduitW;
  const P = (dy: number, dx: number): [number, number] => [x1 - dx * k, y + w + dy * k];
  const segs: PathSeg[] = [["M", x0, y + w], ["L", x1, y + w], ["C", ...P(-0.0064, -0.0122), ...P(-0.0187, -0.0146), ...P(-0.0273, -0.0056)], ["C", ...P(-0.0287, -0.004), ...P(-0.0301, -0.0021), ...P(-0.0312, 0)], ["C", ...P(-0.0376, 0.0121), ...P(-0.05, 0.0146), ...P(-0.0586, 0.0056)], ["C", ...P(-0.06, 0.0039), ...P(-0.0614, 0.0021), x1, y], ["L", x0, y], ["Z"]];
  return { t: "path", segs, w: WEIGHT.frame, fill: "#fff", tag: "conduit" };
}

export function surfaceView(view: AvView, ctx: AvContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number): ViewOut {
  void ctx;
  const out: Prim[] = [];
  const callouts: Co[] = [];
  const dev = parts.find((p) => !p.art)!;
  const cover = parts.find((p) => p.art === "terminalCover");
  const wallL = x0 + 0.7;
  const y0 = top + pt(16);
  const cy = y0 + 1.1;
  const yBot = cy + N2.below;
  out.push({ t: "text", x: wallL + N2.wall / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  out.push(...hatchedWall(wallL, y0, yBot), wallWord(wallL, yBot));
  const art = deviceArt(dev, wallL, cy);
  out.push(...art.prims);
  const k = keys.get(dev.id);
  if (dev.kind === "siren" && art.bottom !== undefined) {
    // Two raceways into the knockouts in the signal box bottom, down the wall face.
    const bw = 0.42 * art.w;
    const end = yBot - 0.28;
    const xs = [wallL - bw * 0.82, wallL - bw * 0.42];
    xs.forEach((x, i) => {
      out.push(conduitV(x, art.bottom!, end - i * 0.12, HALF_INCH));
      callouts.push({ lines: i ? ["Raceway to 1/2\" Knockout,", "18/2 Cable"] : ["Raceway to 1/2\" Knockout,", "120 VAC Power and Earth Ground"], target: [x + HALF_INCH, end - i * 0.12 - (i ? 0.12 : 0.05)], side: 1, end: "arrow", dy: -0.04 });
    });
    callouts.push({ lines: ["Signal Box"], target: [wallL, art.bottom - 0.06], side: 1, end: "arrow", dy: -0.06 });
  }
  if (cover) {
    // The TCSPT1 on the back of the horn's driver, against the wall; the conduit leaves it through the wall.
    const ch = 0.13;
    const cw = 0.085;
    const ct = cy + 0.06;
    out.push({ t: "rect", x: wallL - cw, y: ct, w: cw, h: ch, sw: WEIGHT.box, fill: "#fff", tag: `part:${cover.id}` });
    const cyc = ct + ch / 2 - N2.conduitW / 2;
    out.push(conduitH(wallL, cyc, wallL + N2.wall + 0.16, N2.conduitW));
    callouts.push({ lines: [cover.label], target: [wallL - cw / 2, ct + ch], side: 1, end: "arrow", dy: 0.1 });
    callouts.push({ lines: ["3/4\" Conduit, wet location", "fittings, into the building"], target: [wallL + N2.wall + 0.08, cyc], side: 1, end: "arrow", dy: -0.15 });
  }
  if (k) out.push(...keyAt(art.key[0], art.key[1], k));
  out.push(...stackCallouts(callouts, wallL + N2.column, pt(11.25)));
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: all.x + all.w - x0 + dx + pt(4), h: all.y + all.h - top + pt(4) };
}
