import { afterEach, describe, expect, it } from "vitest";
import {
  defaultStroke,
  distanceToShape,
  boxTurnCorners,
  isTurnedRectangle,
  keepsTurn,
  mirrorShapeAbout,
  parseShape,
  resizeInFrame,
  rotateShapeAbout,
  shapeContainsPoint,
  shapeFrame,
  shapeTurnDeg,
  shownBox,
  type Shape,
} from "../src/document/shapes.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { paintLiftedImage } from "../src/document/print-lifted-text.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";
import { planFor } from "../src/sheet/edit-commit.ts";
import { shapePath } from "../src/sheet/edit-preview.ts";
import { endEdit, endsRepeatingCopy, setArg, startEdit } from "../src/sheet/edit-state.ts";
import { handlesForShape } from "../src/sheet/handles.ts";
import { shapeTurns } from "../src/sheet/pin-pos.ts";
import { shapesUnder } from "../src/sheet/stack-pick.ts";
import { keepsRotation, rotationOf } from "../src/shell/shape-position.ts";

// Minimal 1x1 white PNG, valid base64.
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function picture(x = 2, y = 2, w = 4, h = 2): Shape {
  return {
    id: "pic-1",
    layerId: "pictures",
    stroke: defaultStroke(),
    geom: {
      kind: "image",
      a: P(x, y),
      b: P(x + w, y + h),
      mimeType: "image/png",
      bytesBase64: TINY_PNG_B64,
      widthPx: 1,
      heightPx: 1,
    },
  };
}

function rect(x = 2, y = 2, w = 4, h = 2): Shape {
  return {
    id: "rect-1",
    layerId: "shapes",
    stroke: defaultStroke(),
    geom: { kind: "rectangle", a: P(x, y), b: P(x + w, y + h) },
  };
}

afterEach(() => {
  endEdit();
  setArg("factor", "");
  setArg("distance", "");
  setArg("angle", "");
});

describe("#589: Done finishes a repeating Copy", () => {
  it("recognizes a repeating Copy or grip Copy with nothing new typed as ready to finish", () => {
    const copy = startEdit("copy", "B1", false);
    copy.points = [P(2, 2)];
    expect(endsRepeatingCopy(copy)).toBe(false); // 0 copies so far

    copy.copies = 1;
    copy.typed = [];
    expect(endsRepeatingCopy(copy)).toBe(true); // Done / Enter finishes repeating Copy

    copy.typed = ["distance"];
    expect(endsRepeatingCopy(copy)).toBe(false); // new value typed -> commit instead of ending

    const grip = startEdit("move", "B1", false);
    grip.grip = true;
    grip.gripCopy = true;
    grip.copies = 2;
    grip.typed = [];
    expect(endsRepeatingCopy(grip)).toBe(true);
  });
});

describe("#590: Rotate turns a placed Picture", () => {
  it("records turnDeg, orbits external pivot, and round-trips through parseShape", () => {
    const pic = picture(2, 2, 4, 2); // center (4, 3), width 4, height 2
    const turned = rotateShapeAbout(pic, 90);
    expect(turned.geom.kind).toBe("image");
    expect(turned.turnDeg).toBe(90);
    expect(keepsTurn(turned.geom)).toBe(true);
    expect(keepsRotation(turned)).toBe(true);
    expect(rotationOf(turned)).toBe(90);
    expect(shapeTurns(turned)).toBe(true);

    // Center stays at (4, 3); rotated bounds become width 2, height 4 (x in [3, 5], y in [1, 5]).
    const box = shownBox(turned);
    expect(box.xIn).toBeCloseTo(3, 5);
    expect(box.yIn).toBeCloseTo(1, 5);
    expect(box.widthIn).toBeCloseTo(2, 5);
    expect(box.heightIn).toBeCloseTo(4, 5);

    // Hit-testing and interior containment follow the rotated rectangle, not the upright box.
    expect(shapeContainsPoint(turned, P(4, 1.5))).toBe(true);
    expect(shapeContainsPoint(turned, P(2.2, 3))).toBe(false);
    expect(distanceToShape(P(4, 1), turned)).toBeCloseTo(0, 5);
    expect(shapesUnder([turned], P(4, 1.5), 1)).toEqual(["pic-1"]);
    expect(shapesUnder([turned], P(2.2, 3), 1)).toEqual([]);

    // Orbiting about an external center moves the image center and adds turnDeg.
    const orbited = rotateShapeAbout(pic, 90, P(0, 0));
    expect(orbited.turnDeg).toBe(90);
    const orbitedCorners = boxTurnCorners(orbited);
    const cx = orbitedCorners.reduce((sum, p) => sum + p.xIn, 0) / 4;
    const cy = orbitedCorners.reduce((sum, p) => sum + p.yIn, 0) / 4;
    // (4, 3) turned 90° clockwise around (0, 0) -> (-3, 4).
    expect(cx).toBeCloseTo(-3, 5);
    expect(cy).toBeCloseTo(4, 5);

    // Persists through JSON serialization and parseShape.
    const reloaded = parseShape(JSON.parse(JSON.stringify(turned)));
    expect(reloaded.turnDeg).toBe(90);

    // Resizing in frame keeps rotation.
    const resized = resizeInFrame(turned, { xIn: 1, yIn: 2, widthIn: 6, heightIn: 2 });
    expect(resized.turnDeg).toBe(90);
    expect(shapeFrame(resized).deg).toBe(90);
  });

  it("renders rotated SVG, live rotate preview path, rotation handle, and rotated PDF matrix", () => {
    const pic = picture(2, 2, 4, 2);
    const turned = rotateShapeAbout(pic, 90);

    // SVG rendering applies rotate(90 cx cy) in px (px=96: center (4,3) -> (384, 288)).
    const svg = svgForShape(turned, 96, false, 1, false);
    expect(svg).toContain('transform="rotate(90 384 288)"');

    // Selection handles include the rotation handle.
    const handles = handlesForShape({ shape: turned, box: shapeFrame(turned).box, zoom: 1 });
    expect(handles.some((h) => h.id === "mtr")).toBe(true);

    // Live rotate preview emits a rotated <path> (not upright <rect>).
    const ghost = shapePath(turned);
    expect(ghost).toContain("<path ");
    expect(ghost).not.toContain("<rect ");

    // PDF print emits rotated affine matrix for turned image.
    const page = new PdfPageBuilder();
    if (turned.geom.kind !== "image") throw new Error("expected image");
    paintLiftedImage(page, turned.geom, 0, 0, turned.turnDeg ?? 0);
    const { operators } = page.build();
    // 90° clockwise in PDF y-up space: cos(-90)=0, sin(-90)=-1 -> matrix has non-zero b/c terms.
    expect(operators).toMatch(/0 -288 144 0 [\d.-]+ [\d.-]+ cm/);
  });
});

describe("#592: Mirror of a Rectangle keeps it a Rectangle", () => {
  it("keeps axis-aligned mirrors (vertical, horizontal, 45°) as kind: rectangle", () => {
    const original = rect(2, 2, 4, 2);

    const acrossVertical = mirrorShapeAbout(original, P(10, 0), P(10, 10));
    expect(acrossVertical.geom.kind).toBe("rectangle");
    expect(acrossVertical.turnDeg).toBeUndefined();
    if (acrossVertical.geom.kind === "rectangle") {
      expect(acrossVertical.geom.a).toEqual(P(14, 2));
      expect(acrossVertical.geom.b).toEqual(P(18, 4));
    }

    const acrossHorizontal = mirrorShapeAbout(original, P(0, 10), P(10, 10));
    expect(acrossHorizontal.geom.kind).toBe("rectangle");
    expect(acrossHorizontal.turnDeg).toBeUndefined();

    const across45 = mirrorShapeAbout(original, P(0, 0), P(10, 10));
    expect(across45.geom.kind).toBe("rectangle");
    expect(across45.turnDeg).toBeUndefined();
  });

  it("marks angled mirrors as a turned Rectangle (not a Polygon) and restores kind: rectangle if mirrored back", () => {
    const original = rect(2, 2, 4, 2);
    const angled = mirrorShapeAbout(original, P(0, 0), P(Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)));
    expect(angled.geom.kind).toBe("polyline");
    expect(shapeTurnDeg(angled)).toBeCloseTo(60, 4);
    expect(isTurnedRectangle(angled)).toBe(true);

    // Mirroring back across the same 30° line restores axis-aligned kind: rectangle.
    const back = mirrorShapeAbout(angled, P(0, 0), P(Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)));
    expect(back.geom.kind).toBe("rectangle");
    expect(back.turnDeg).toBeUndefined();
  });
});

describe("#593: Scale's Factor pill accepts the fallback 2 on Enter/Done", () => {
  it("uses fallback 2 when committing with an untouched Factor pill even when base is the shape center", () => {
    startEdit("scale", "B1", false);
    const shape = rect(2, 2, 4, 2); // middle (4, 3)
    const items = [{ kind: "shape" as const, id: shape.id }];
    const picks = { shapes: [shape], devices: [] };
    setArg("factor", "");

    // Enter / Done commit (useFallback: true) accepts the advertised fallback 2.
    const committed = planFor({
      tool: "scale",
      items,
      picks,
      base: P(4, 3),
      cursor: P(4, 3),
      scale: null,
      useFallback: true,
    });
    expect(committed).not.toBeNull();
    expect(committed?.verb).toEqual({ verb: "scale", items, ratio: 2, origin: P(4, 3) });

    // Live hover / second-click (useFallback: false) still uses cursor distance ratio when away from center.
    const hovered = planFor({
      tool: "scale",
      items,
      picks,
      base: P(2, 3), // distance 2 from middle (4, 3)
      cursor: P(8, 3), // distance 6 from base -> ratio 3
      scale: null,
      useFallback: false,
    });
    expect(hovered).not.toBeNull();
    expect(hovered?.verb).toMatchObject({ verb: "scale", ratio: 3 });

    // And returns null on hover when cursor is on the base point.
    expect(
      planFor({
        tool: "scale",
        items,
        picks,
        base: P(4, 3),
        cursor: P(4, 3),
        scale: null,
        useFallback: false,
      }),
    ).toBeNull();

    // Explicit typed factor wins in both modes.
    setArg("factor", "1.5");
    const typed = planFor({
      tool: "scale",
      items,
      picks,
      base: P(4, 3),
      cursor: P(4, 3),
      scale: null,
      useFallback: true,
    });
    expect(typed?.verb).toEqual({ verb: "scale", items, ratio: 1.5, origin: P(4, 3) });
  });
});
