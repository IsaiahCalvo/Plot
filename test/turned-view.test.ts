import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { pickByMarquee, turnedMarquee } from "../src/document/select.ts";
import { planToPaper, sheetViewports, viewportCamOf } from "../src/document/viewports.ts";
import { PX_PER_IN } from "../src/sheet/camera.ts";
import {
  arrowToPlanAxis,
  clientToViewportWorldInches,
  planDeltaToScreen,
  screenDeltaToPlan,
  setViewportZoomBase,
  viewportCamCentered,
  viewportLocalToWorld,
  viewportWorldToLocal,
  viewportWorldTransform,
  zoomViewportAbout,
} from "../src/sheet/viewport-camera.ts";
import { headingToward, unturned } from "../src/sheet/view-cone-drag.ts";
import { makePng } from "./underlay-fixtures.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const K = 24 / 11;
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument =>
  actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

/** B01 with a camera at (10, 5) and one at (20, 15), and an added view on the first, turned. */
function turnedJob(deg: number): PlotDocument {
  return apply(
    createProject({ name: "Turned" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: S, fileName: "plan.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32,
    },
    { type: "calibrateDrawingScale", sheetId: S, a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 1 }, length: "8'", apply: { kind: "thisPage" }, snapTo: K / 96 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 10, yIn: 5 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 20, yIn: 15 },
    { type: "enlargedPlan", sheetId: S, op: "add", id: "v2", title: "MDF (120)", crop: { xIn: 8, yIn: 4, widthIn: 4, heightIn: 2 }, paperInPerWorldIn: K / 48 },
    { type: "enlargedPlan", sheetId: S, op: "rotate", id: "v2", rotationDeg: deg },
  );
}

const close = (a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }) => {
  expect(a.xIn).toBeCloseTo(b.xIn, 6);
  expect(a.yIn).toBeCloseTo(b.yIn, 6);
};

describe.each([30, 90])("working inside a view turned %i°", (deg) => {
  const doc = turnedJob(deg);
  const vp = sheetViewports(findSheet(doc, S)!)[1]!;
  const cam = viewportCamOf(vp);
  const frame = { left: 200, top: 100 };
  const sheetZoom = 1.5;
  const toClient = (p: { xIn: number; yIn: number }) => {
    const local = viewportWorldToLocal(cam, p);
    return { x: frame.left + local.xIn * sheetZoom * PX_PER_IN, y: frame.top + local.yIn * sheetZoom * PX_PER_IN };
  };

  it("opens turned: the live camera draws each plan point where the paper and PDF do", () => {
    expect(cam.rotationDeg).toBe(deg);
    expect(viewportWorldTransform(cam)).toContain(`rotate(${deg}deg)`);
    for (const p of [{ xIn: 10, yIn: 5 }, { xIn: 8.5, yIn: 4.25 }, vp.center]) {
      const paper = planToPaper(vp, p);
      close(viewportWorldToLocal(cam, p), { xIn: paper.xIn - vp.frame.xIn, yIn: paper.yIn - vp.frame.yIn });
    }
  });

  it("maps a click to the plan point under it, and back", () => {
    const p = { xIn: 9.3, yIn: 4.7 };
    const c = toClient(p);
    close(clientToViewportWorldInches({ frame, sheetZoom, cam, clientX: c.x, clientY: c.y }), p);
    close(viewportLocalToWorld(cam, viewportWorldToLocal(cam, p)), p);
  });

  it("drags a Device, a tag or the plan so it follows the cursor", () => {
    const from = { xIn: 10, yIn: 5 };
    const to = { xIn: 10.6, yIn: 4.2 };
    const a = toClient(from);
    const b = toClient(to);
    const moved = screenDeltaToPlan(b.x - a.x, b.y - a.y, deg);
    const per = PX_PER_IN * sheetZoom * cam.zoom;
    close({ xIn: moved.dx / per, yIn: moved.dy / per }, { xIn: to.xIn - from.xIn, yIn: to.yIn - from.yIn });
    // A tag stands upright on the paper: its stored move is the screen's.
    const back = planDeltaToScreen(moved.dx, moved.dy, deg);
    close({ xIn: back.dx, yIn: back.dy }, { xIn: b.x - a.x, yIn: b.y - a.y });
  });

  it("zooms about the cursor and fits a box without the plan sliding", () => {
    setViewportZoomBase(cam.zoom);
    const p = { xIn: 9, yIn: 4.5 };
    const before = viewportWorldToLocal(cam, p);
    close(viewportWorldToLocal(zoomViewportAbout({ cam, nextZoom: cam.zoom * 1.7, aboutXIn: p.xIn, aboutYIn: p.yIn }), p), before);
    const fit = viewportCamCentered(cam, p, { xIn: 2, yIn: 1 }, cam.zoom * 2);
    close(viewportWorldToLocal(fit, p), { xIn: 2, yIn: 1 });
    expect(fit.rotationDeg).toBe(deg);
    setViewportZoomBase(1);
  });

  it("aims a camera cone at the plan's heading, Shift snapping 15° of the plan", () => {
    const apex = toClient({ xIn: 10, yIn: 5 });
    const ahead = toClient({ xIn: 10, yIn: 3 }); // plan north of the camera
    expect(headingToward(apex, ahead, false, deg)).toBeCloseTo(0, 1);
    const east = toClient({ xIn: 10 + Math.cos((-70 * Math.PI) / 180), yIn: 5 + Math.sin((-70 * Math.PI) / 180) });
    expect(headingToward(apex, east, true, deg)).toBe(15);
  });

  it("marquees what looks inside the box on screen, Window when dragged right", () => {
    const sheet = findSheet(doc, S)!;
    const at = (x: number, y: number) => viewportLocalToWorld(cam, { xIn: x, yIn: y });
    const spot = viewportWorldToLocal(cam, { xIn: 10, yIn: 5 });
    // Left to right on screen, from bottom left to top right.
    const start = at(spot.xIn - 0.5, spot.yIn + 0.5);
    const end = at(spot.xIn + 0.5, spot.yIn - 0.5);
    const picked = pickByMarquee({ sheet, devices: doc.devices, groups: doc.groups, x0: start.xIn, y0: start.yIn, x1: end.xIn, y1: end.yIn, turnDeg: deg });
    expect(picked.mode).toBe("window");
    expect(picked.items.map((item) => item.id)).toEqual([doc.devices[0]!.id]);
    expect(turnedMarquee(deg, end, start).mode).toBe("crossing");
  });

  it("nudges along the plan axis nearest the arrow", () => {
    const right = arrowToPlanAxis(1, 0, deg);
    expect(Math.abs(right.dx) + Math.abs(right.dy)).toBeCloseTo(1, 9);
    expect(right.dx === 0 || right.dy === 0).toBe(true);
    if (deg === 90) expect(right).toEqual({ dx: 0, dy: -1 });
    if (deg === 30) expect(right).toEqual({ dx: 1, dy: 0 });
  });
});

describe("an unturned view", () => {
  it("keeps the old camera and mapping exactly", () => {
    expect(screenDeltaToPlan(3, 4, 0)).toEqual({ dx: 3, dy: 4 });
    expect(arrowToPlanAxis(0, -1, 0)).toEqual({ dx: 0, dy: -1 });
    expect(viewportWorldTransform({ zoom: 2, xIn: 1, yIn: 0 })).toBe(`translate(${PX_PER_IN}px, 0px) scale(2)`);
  });
});

describe("the cone's turn handle keeps the angle it was pressed at", () => {
  it("a press off the handle's middle does not swing the camera", () => {
    const apex = { x: 100, y: 100 };
    // The handle sits straight up; the press lands 5 px to its right, 60 px out: about 4.8 degrees off.
    const off = (Math.atan2(5, 60) * 180) / Math.PI;
    const first = headingToward(apex, unturned(apex, { x: 105, y: 40 }, off), false);
    expect(first).toBeCloseTo(0, 1);
    // Dragged a quarter turn on, the heading is a quarter turn on, not that plus the miss.
    const later = headingToward(apex, unturned(apex, { x: 160, y: 105 }, off), false);
    expect(later).toBeCloseTo(90, 1);
  });
});
