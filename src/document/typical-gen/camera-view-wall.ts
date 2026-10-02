import { TEXT, WEIGHT, pt, textWidth, type Box, type Prim } from "./geometry.ts";
import { art, artAnchor, artBox, boxRect, hasAnchor, hatch, surfaceWords } from "./camera-draw.ts";
import { runCable } from "./camera-view-run.ts";
import { VIEW_W, realSize, registerScene, viewScale, type Scene, type ViewEnv } from "./camera-view.ts";
import { tile, union } from "./camera-view-ceiling.ts";
import { hangCamera } from "./camera-view-pendant.ts";
import { floorDim } from "./av-view-parts.ts";
import type { Callout } from "./camera-callouts.ts";
import type { CeilingView } from "./types.ts";

/**
 * Wall views: recessed or surface on a wall (SE-011 N2, P2, P5), a wall arm
 * (P3, 550 N2/N4/O3/Q1), a corner bracket (550 Q3), a pole (Columbia O2) and
 * the head of a window wall under a soffit (Galaxy N6-N10). The wall stands
 * on the right; the camera looks left. Exterior walls carry "Exterior |
 * Interior" and the box sits on the interior face.
 */

const T = pt(10);

export interface WallOpts {
  /** Box in the wall cavity (recessed) or on its face. */
  inWall: boolean;
  /** Camera on an arm (and a bracket first for corner or pole). */
  arm?: "arm" | "corner" | "pole";
  soffit?: boolean;
}

/** The wall band, its hatch by material, and its words. */
export function wallBand(view: CeilingView, x: number, y0: number, y1: number, label: string): Prim[] {
  const r: Box = { x, y: y0, w: T, h: y1 - y0 };
  const m = view.substrate ?? (view.exterior ? "concrete" : "drywall");
  const out: Prim[] = [];
  if (m === "glass") {
    out.push({ t: "rect", x: x + T * 0.35, y: y0, w: T * 0.3, h: y1 - y0, sw: WEIGHT.thin, fill: "#f2f2f2", tag: "wall" });
  } else {
    out.push({ t: "rect", ...r, sw: WEIGHT.thin, ...(m === "drywall" || m === "panel" ? { fill: "#f2f2f2" } : {}), tag: "wall" });
    if (m === "concrete" || m === "metal") out.push(...hatch(r, "wallHatch", pt(6)));
    if (m === "stone") out.push(...hatch(r, "wallHatch", pt(5), true));
  }
  // Short words run up the wall's foot (SE-011 "Wall"); long ones sit under it.
  const long = textWidth(label, TEXT.body, { bold: true, italic: true }) > (y1 - y0) * 0.4;
  out.push(long ? surfaceWords(x + T / 2, y1 + pt(17), label, undefined, "middle") : surfaceWords(x - pt(2), y1 - pt(2), label, -90));
  return out;
}

function wallScene(env: ViewEnv, o: WallOpts): Scene {
  const { x0, slabY, parts, view } = env;
  const cam = parts.cam!;
  const c = realSize(cam);
  const armPart = parts.mount("arm");
  // A pole takes its bracket, or a conduit back box strapped to it (Columbia O2: TQ1601-E).
  const brk = parts.mount("bracket") ?? (o.arm === "pole" ? parts.mount("box") : undefined);
  const reach = (armPart ? realSize(armPart).w : 0) + (brk ? realSize(brk).w : 0);
  const s = (env.s = viewScale(cam, Math.max(c.w + reach, c.h + 4)));
  const wallX = x0 + VIEW_W * (o.arm ? 0.66 : 0.58);
  const ceilY = slabY + pt(o.soffit ? 56 : 26);
  // Under a soffit the camera sits right at the ceiling line (Galaxy N6-N10); on an arm a little higher than on the wall.
  const camY = ceilY + pt(o.soffit ? 20 : o.arm ? 52 : 70);
  const prims: Prim[] = [];
  const callouts: Callout[] = [];
  const bubbles: Scene["bubbles"] = [];
  const ext = !!view.exterior;
  const ceiling = view.finishedCeiling ?? (o.arm !== "pole" && !(view.substrate === "concrete" && !o.inWall));
  // Ceiling: on the camera side for interior walls; on the interior side (right) for exterior walls.
  if (ceiling && o.arm !== "pole") {
    if (ext || o.soffit) prims.push(tile(wallX + T, x0 + VIEW_W, ceilY), surfaceWords(x0 + VIEW_W, ceilY - pt(1.74), "Finished Ceiling", undefined, "end"));
    else prims.push(tile(x0 + pt(30), wallX, ceilY), surfaceWords(x0 + pt(30), ceilY - pt(1.74), "Finished Ceiling"));
  }
  let bottom = camY + c.w * s * 0.6 + pt(36);
  // The box: in the cavity, on the face, or on the interior face of an exterior wall.
  const boxH = pt(18);
  const box: Box = ext || o.soffit ? { x: wallX + T, y: camY - boxH / 2, w: pt(9), h: boxH } : o.inWall ? { x: wallX + pt(1), y: camY - boxH / 2, w: T - pt(2), h: boxH } : { x: wallX - pt(9), y: camY - boxH / 2, w: pt(9), h: boxH };
  if (o.soffit) box.y = ceilY - pt(30);
  let face = o.inWall || ext || o.soffit ? wallX : box.x;
  let focus: Box = { x: face - pt(6), y: camY - pt(6), w: pt(6), h: pt(12) };
  if (o.arm) {
    let ax = face;
    if (brk?.art) {
      // A bracket is drawn on its wall side (x = 0); a back box hangs from its wall face, so it turns onto the wall.
      const turn = brk.mountRole === "box" ? { rotate: 90 } : {};
      prims.push(...art(brk.art, face, camY, s, turn));
      const b = artBox(brk.art, face, camY, s, turn);
      // A bracket too narrow for its bubble (a pole mount at a long camera's scale) takes it just under its foot, clear of the pole line.
      const narrow = o.arm === "pole" && b.w < pt(12);
      // A pole mount takes its bubble halfway down, between its two straps.
      bubbles.push({ part: brk.id, at: narrow ? [b.x + b.w / 2 - pt(2), b.y + b.h + pt(5)] : [b.x + b.w / 2, b.y + b.h * (o.arm === "pole" ? 0.5 : 0.25)] });
      ax = hasAnchor(brk.art, "arm") ? artAnchor(brk.art, "arm", face, camY, s, turn)[0] : b.x;
      focus = union(focus, b);
    }
    if (o.arm === "pole" && !armPart && !parts.mount("pendant") && cam.art) {
      // No arm: the camera's own plate fixes to the pole mount (a Verkada bullet on ACC-MNT-POLE-1, hole pattern 2 "CB series").
      // Mirrored before the turn, so the bullet's sun shield lands on top of it, where the product has it.
      const turn = { rotate: 90, flipX: true };
      prims.push(...art(cam.art, ax, camY, s, turn));
      const b = artBox(cam.art, ax, camY, s, turn);
      bubbles.push({ part: cam.id, at: [b.x + b.w * 0.35, b.y + b.h / 2] });
      focus = union(focus, b);
      // The pole runs on past the conduit run's end (camera-view-run.ts: 60 pt under the camera).
      bottom = Math.max(bottom, b.y + b.h + pt(30), camY + pt(84));
    } else {
      let thread: [number, number] = [ax - pt(30), camY + pt(6)];
      if (armPart?.art) {
        prims.push(...art(armPart.art, ax, camY, s));
        const b = artBox(armPart.art, ax, camY, s);
        bubbles.push({ part: armPart.id, at: [b.x + b.w * 0.55, b.y + b.h * 0.3] });
        thread = hasAnchor(armPart.art, "thread") ? artAnchor(armPart.art, "thread", ax, camY, s) : [b.x + b.w * 0.15, b.y + b.h];
        focus = union(focus, b);
      }
      const hung = hangCamera(env, thread[0], thread[1]);
      prims.push(...hung.prims);
      bubbles.push(...hung.bubbles);
      focus = union(focus, hung.kitBox, hung.camBox);
      bottom = Math.max(bottom, hung.camBox.y + hung.camBox.h + pt(30));
    }
  } else {
    const plate = parts.mount("box");
    let camX = face;
    if (plate?.art) {
      prims.push(...art(plate.art, face, camY, s, { rotate: 90 }));
      const b = artBox(plate.art, face, camY, s, { rotate: 90 });
      bubbles.push({ part: plate.id, at: [b.x + b.w / 2, b.y + b.h * 0.2] });
      camX = hasAnchor(plate.art, "camera") ? artAnchor(plate.art, "camera", face, camY, s, { rotate: 90 })[0] : b.x;
      focus = union(focus, b);
    }
    if (cam.art) {
      prims.push(...art(cam.art, camX, camY, s, { rotate: 90 }));
      const b = artBox(cam.art, camX, camY, s, { rotate: 90 });
      bubbles.push({ part: cam.id, at: [b.x + b.w * 0.35, b.y + b.h / 2] });
      focus = union(focus, b);
      bottom = Math.max(bottom, b.y + b.h + pt(30));
    }
  }
  const top = o.arm === "pole" ? slabY : ceilY - pt(22);
  // A keyed pole box (the NEMA 4X box that holds the surge protector) hangs on the pole's back face under the mount, with its bubble.
  let poleBox: Box | undefined;
  if (o.arm === "pole" && parts.jb && parts.jb.keyed !== false && parts.jb.keyText) {
    // Under the cable's callout (camera-view-run.ts aims it 30 pt under the camera), so its words stay clear of the box.
    const under = Math.max(camY + pt(48), focus.y + focus.h + pt(14));
    poleBox = { x: wallX + T, y: under, w: pt(10), h: pt(16) };
    prims.push(boxRect(poleBox.x, poleBox.y, poleBox.w, poleBox.h, "poleBox"));
    bubbles.push({ part: parts.jb.id, at: [poleBox.x + poleBox.w + pt(7), poleBox.y + poleBox.h / 2] });
    bottom = Math.max(bottom, poleBox.y + poleBox.h + pt(48));
  }
  if (o.arm === "pole") {
    const mountBottom = Math.max(focus.y + focus.h, camY + pt(6));
    prims.push(...pole(wallX, top, bottom, ((poleBox ? poleBox.y + poleBox.h : mountBottom) + bottom) / 2));
    // The camera's height above grade (Q3: 9'-0", inside Verkada's 8 to 10 ft for LPR), left of the camera, as the door typicals dimension a reader.
    if (view.heightDim && cam.mount.ref === "floor") {
      const left = focus.x - pt(8);
      prims.push(...floorDim(left, focus.x, camY, bottom, cam.mount.heightIn));
      prims.push({ t: "line", x1: left - pt(5), y1: bottom, x2: wallX - pt(8), y2: bottom, w: WEIGHT.thin, tag: "dimExt" });
    }
  } else {
    prims.push(...wallBand(view, wallX, top, bottom, view.surfaceLabel ?? (o.arm === "corner" ? "Wall Corner" : "Wall")));
    if (ext) prims.push(surfaceWords(wallX - pt(3), bottom + pt(8), "Exterior", undefined, "end"), surfaceWords(wallX + T + pt(3), bottom + pt(8), "Interior"));
  }
  if (o.soffit) prims.push(boxRect(wallX + T, top - pt(26), pt(64), pt(26), "soffit"), surfaceWords(wallX + T + pt(66), top - pt(16), "Soffit"));
  const run = runCable(env, o, { wallX, ceilY, camY, box, top, poleBox });
  prims.push(...run.prims);
  callouts.push(...run.callouts);
  return { prims, callouts, bubbles, focus, bottom: bottom + (ext ? pt(10) : 0) };
}

/**
 * A pole: two lines, a base plate, and Columbia O2's break (SEC-O02, page 68):
 * a white knockout across the pole and two parallel zigzags through it, each
 * running out past both sides, under the mount at `at`.
 */
function pole(x: number, top: number, bottom: number, at: number): Prim[] {
  // O2's break, measured in its pole widths (0.1667 in pole: knockout 0.1875 x 0.1267, zigzags 0.37 across, 0.06 apart).
  const k = T / 0.1667;
  const y0 = at - 0.07 * k;
  const zig = (dx: number, dy: number): Prim => ({
    t: "poly",
    pts: [[x - 0.1208 * k + dx, y0 + dy], [x + 0.0667 * k + dx, y0 + 0.0775 * k + dy], [x + 0.0667 * k + dx, y0 + dy], [x + 0.2467 * k + dx, y0 + 0.0933 * k + dy]],
    w: WEIGHT.box,
    tag: "break",
  });
  return [
    { t: "line", x1: x, y1: top, x2: x, y2: bottom, w: WEIGHT.box, tag: "pole" },
    { t: "line", x1: x + T, y1: top, x2: x + T, y2: bottom, w: WEIGHT.box, tag: "pole" },
    { t: "line", x1: x, y1: top, x2: x + T, y2: top, w: WEIGHT.box, tag: "pole" },
    { t: "rect", x: x - 0.0116 * k, y: y0 + 0.0142 * k, w: 0.1875 * k, h: 0.1267 * k, sw: 0, fill: "#fff", tag: "breakKnockout" },
    zig(0, 0),
    zig(0.035 * k, 0.06 * k),
    { t: "rect", x: x - pt(6), y: bottom, w: T + pt(12), h: pt(2.5), sw: WEIGHT.box, tag: "basePlate" },
    surfaceWords(x + T + pt(9), bottom - pt(2), "Pole"),
  ];
}

registerScene("recessedWall", (env) => wallScene(env, { inWall: true }));
registerScene("surfaceWall", (env) => wallScene(env, { inWall: false }));
registerScene("wallArm", (env) => wallScene(env, { inWall: !env.view.exterior, arm: "arm" }));
registerScene("corner", (env) => wallScene(env, { inWall: !env.view.exterior, arm: "corner" }));
registerScene("pole", (env) => wallScene(env, { inWall: true, arm: "pole" }));
registerScene("soffit", (env) => wallScene(env, { inWall: false, soffit: true }));

