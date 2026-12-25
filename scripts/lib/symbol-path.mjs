/**
 * A tiny path recorder for the symbol library build. It speaks the two
 * drawing languages draw.io uses (stencil XML and the mxGraph canvas calls in
 * mxFloorplan.js) and writes only absolute M, L, C and Z, so Plot's screen and
 * its PDF writer each need one small parser, not an SVG engine.
 */

function r2(value) {
  const out = Math.round(value * 100) / 100;
  return Object.is(out, -0) ? 0 : out;
}

/** SVG endpoint arc to cubic pieces (the W3C implementation notes, F.6.5). */
export function arcToCubics(x1, y1, rxIn, ryIn, angleDeg, large, sweep, x2, y2) {
  if (x1 === x2 && y1 === y2) {
    return [];
  }
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0) {
    return [[x1, y1, x2, y2, x2, y2]];
  }
  const phi = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const xp = cos * dx + sin * dy;
  const yp = -sin * dx + cos * dy;
  const lambda = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  let coef = Math.sqrt(Math.max(0, num / den));
  if (Boolean(large) === Boolean(sweep)) {
    coef = -coef;
  }
  const cxp = (coef * rx * yp) / ry;
  const cyp = (-coef * ry * xp) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const angle = (ux, uy, vx, vy) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const t1 = angle(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let dt = angle((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!sweep && dt > 0) {
    dt -= Math.PI * 2;
  } else if (sweep && dt < 0) {
    dt += Math.PI * 2;
  }
  const pieces = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9));
  const step = dt / pieces;
  const k = (4 / 3) * Math.tan(step / 4);
  const point = (t) => {
    const ex = rx * Math.cos(t);
    const ey = ry * Math.sin(t);
    return [cos * ex - sin * ey + cx, sin * ex + cos * ey + cy];
  };
  const deriv = (t) => {
    const ex = -rx * Math.sin(t);
    const ey = ry * Math.cos(t);
    return [cos * ex - sin * ey, sin * ex + cos * ey];
  };
  const out = [];
  for (let i = 0; i < pieces; i += 1) {
    const a = t1 + step * i;
    const b = a + step;
    const p0 = point(a);
    const p1 = point(b);
    const d0 = deriv(a);
    const d1 = deriv(b);
    out.push([p0[0] + k * d0[0], p0[1] + k * d0[1], p1[0] - k * d1[0], p1[1] - k * d1[1], p1[0], p1[1]]);
  }
  const last = out[out.length - 1];
  last[4] = x2;
  last[5] = y2;
  return out;
}

export class PathRecorder {
  constructor() {
    this.ops = [];
    this.x = 0;
    this.y = 0;
    this.sx = 0;
    this.sy = 0;
  }

  moveTo(x, y) {
    this.ops.push(`M${r2(x)} ${r2(y)}`);
    this.x = this.sx = x;
    this.y = this.sy = y;
  }

  lineTo(x, y) {
    this.ops.push(`L${r2(x)} ${r2(y)}`);
    this.x = x;
    this.y = y;
  }

  curveTo(x1, y1, x2, y2, x, y) {
    this.ops.push(`C${r2(x1)} ${r2(y1)} ${r2(x2)} ${r2(y2)} ${r2(x)} ${r2(y)}`);
    this.x = x;
    this.y = y;
  }

  quadTo(qx, qy, x, y) {
    const c1x = this.x + ((qx - this.x) * 2) / 3;
    const c1y = this.y + ((qy - this.y) * 2) / 3;
    const c2x = x + ((qx - x) * 2) / 3;
    const c2y = y + ((qy - y) * 2) / 3;
    this.curveTo(c1x, c1y, c2x, c2y, x, y);
  }

  arcTo(rx, ry, angle, large, sweep, x, y) {
    for (const c of arcToCubics(this.x, this.y, rx, ry, angle, large, sweep, x, y)) {
      this.curveTo(...c);
    }
    this.x = x;
    this.y = y;
  }

  close() {
    this.ops.push("Z");
    this.x = this.sx;
    this.y = this.sy;
  }

  rect(x, y, w, h) {
    this.moveTo(x, y);
    this.lineTo(x + w, y);
    this.lineTo(x + w, y + h);
    this.lineTo(x, y + h);
    this.close();
  }

  roundrect(x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    if (rr === 0) {
      this.rect(x, y, w, h);
      return;
    }
    this.moveTo(x + rr, y);
    this.lineTo(x + w - rr, y);
    this.arcTo(rr, rr, 0, 0, 1, x + w, y + rr);
    this.lineTo(x + w, y + h - rr);
    this.arcTo(rr, rr, 0, 0, 1, x + w - rr, y + h);
    this.lineTo(x + rr, y + h);
    this.arcTo(rr, rr, 0, 0, 1, x, y + h - rr);
    this.lineTo(x, y + rr);
    this.arcTo(rr, rr, 0, 0, 1, x + rr, y);
    this.close();
  }

  ellipse(x, y, w, h) {
    const rx = w / 2;
    const ry = h / 2;
    const cx = x + rx;
    const cy = y + ry;
    this.moveTo(cx + rx, cy);
    this.arcTo(rx, ry, 0, 0, 1, cx, cy + ry);
    this.arcTo(rx, ry, 0, 0, 1, cx - rx, cy);
    this.arcTo(rx, ry, 0, 0, 1, cx, cy - ry);
    this.arcTo(rx, ry, 0, 0, 1, cx + rx, cy);
    this.close();
  }

  get d() {
    return this.ops.join("");
  }
}
