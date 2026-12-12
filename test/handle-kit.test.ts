import { afterEach, describe, expect, it } from "vitest";
import {
  armPx,
  CENTER_PIN,
  hitPadPx,
  kitTier,
  pinFrom,
  pinPoint,
  resizeAbout,
  resizeAnchorFor,
  snapPin,
  snapTurn,
  turnBy,
} from "../src/sheet/handle-kit.ts";
import { clearPins, holdPinAt, pinFor, pinKey, resetPin, setPin } from "../src/sheet/pin-state.ts";

const box = { xIn: 0, yIn: 0, widthIn: 4, heightIn: 2 };

describe("Survey's handle look", () => {
  it("shows all eight grabbers when the pills fit, then corners, then one", () => {
    expect(kitTier(200, 200)).toBe("all");
    expect(kitTier(30, 30)).toBe("corners");
    expect(kitTier(8, 8)).toBe("single");
  });

  it("keeps the stem at least 36 px, clear of the top grabber", () => {
    expect(armPx("all")).toBe(36);
    expect(armPx("corners")).toBe(36);
  });

  it("gives a mouse the grabber plus 4 px a side (never under 20) and a finger 44, shrunk so pads never overlap", () => {
    // Survey's handleHitPad.js since w63: 32 reached far enough off a corner to take a box-select.
    expect(hitPadPx({ coarse: false, minPx: 11 })).toBe(20);
    expect(hitPadPx({ coarse: false, minPx: 20 })).toBe(28);
    expect(hitPadPx({ coarse: true, minPx: 11 })).toBe(44);
    expect(hitPadPx({ coarse: true, neighborPx: 20, minPx: 11 })).toBe(20);
    expect(hitPadPx({ coarse: false, neighborPx: 4, minPx: 11 })).toBe(11);
  });
});

describe("Visio's pin", () => {
  afterEach(() => clearPins());

  it("starts in the middle and turns fractions into a point and back", () => {
    expect(pinPoint(box, CENTER_PIN)).toEqual({ xIn: 2, yIn: 1 });
    expect(pinFrom(box, { xIn: 1, yIn: 2 })).toEqual({ fx: 0.25, fy: 1 });
  });

  it("snaps to a corner, an edge middle or the center within 10 px, and Alt lets it go", () => {
    const near = { xIn: 4 - 5 / 96, yIn: 2 - 3 / 96 };
    expect(snapPin({ box, raw: near, zoom: 1 })).toMatchObject({ pin: { fx: 1, fy: 1 }, stop: true });
    expect(snapPin({ box, raw: { xIn: 2.05, yIn: 0.02 }, zoom: 1 }).pin).toEqual({ fx: 0.5, fy: 0 });
    const free = snapPin({ box, raw: near, zoom: 1, free: true });
    expect(free.stop).toBe(false);
    expect(free.point).toEqual(near);
    // Far from every stop, the pin goes where the pointer is.
    expect(snapPin({ box, raw: { xIn: 1, yIn: 0.5 }, zoom: 1 })).toMatchObject({ pin: { fx: 0.25, fy: 0.25 }, stop: false });
  });

  it("is kept per pick, reset by a double-click, and holds its spot through a turn", () => {
    const key = pinKey([{ kind: "shape", id: "b" }, { kind: "shape", id: "a" }]);
    expect(key).toBe(pinKey([{ kind: "shape", id: "a" }, { kind: "shape", id: "b" }]));
    expect(pinFor(key)).toEqual(CENTER_PIN);
    setPin(key, { fx: 0, fy: 0 });
    expect(pinFor(key)).toEqual({ fx: 0, fy: 0 });
    // A turn about the pin at (0, 0): the new box is elsewhere, the pin is not.
    holdPinAt(key, { xIn: 0, yIn: 0 });
    expect(pinFor(key, { xIn: -2, yIn: 0, widthIn: 2, heightIn: 4 })).toEqual({ fx: 1, fy: 0 });
    resetPin(key);
    expect(pinFor(key)).toEqual(CENTER_PIN);
  });
});

describe("draw.io's resize, about an anchor", () => {
  it("holds the opposite corner still by default", () => {
    const anchor = resizeAnchorFor({ handle: "br", box });
    expect(anchor).toEqual({ xIn: 0, yIn: 0 });
    expect(resizeAbout({ handle: "br", box, pointer: { xIn: 8, yIn: 3 }, anchor })).toEqual({ xIn: 0, yIn: 0, widthIn: 8, heightIn: 3 });
  });

  it("grows from the center with Ctrl, as draw.io's centered resize does", () => {
    const anchor = resizeAnchorFor({ handle: "mr", box, centered: true });
    expect(anchor).toEqual({ xIn: 2, yIn: 1 });
    expect(resizeAbout({ handle: "mr", box, pointer: { xIn: 5, yIn: 1 }, anchor })).toEqual({ xIn: -1, yIn: 0, widthIn: 6, heightIn: 2 });
  });

  it("holds the far side whatever the pin, as Visio does, and the pin rides along as a share of the box", () => {
    // Visio: LocPinX = Width*0.25 keeps its share as the box grows; the far side holds.
    const anchor = resizeAnchorFor({ handle: "mr", box });
    expect(anchor).toEqual({ xIn: 0, yIn: 1 });
    const grown = resizeAbout({ handle: "mr", box, pointer: { xIn: 8, yIn: 1 }, anchor });
    expect(grown).toEqual({ xIn: 0, yIn: 0, widthIn: 8, heightIn: 2 });
    expect(pinPoint(grown, { fx: 0.25, fy: 0.5 })).toEqual({ xIn: 2, yIn: 1 });
  });

  it("keeps the proportions with Shift, on a corner and on an edge pill", () => {
    const corner = resizeAbout({ handle: "br", box, pointer: { xIn: 8, yIn: 2 }, anchor: { xIn: 0, yIn: 0 }, constrained: true });
    expect(corner.widthIn / corner.heightIn).toBeCloseTo(2, 9);
    const edge = resizeAbout({ handle: "mr", box, pointer: { xIn: 8, yIn: 1 }, anchor: { xIn: 0, yIn: 1 }, constrained: true });
    expect(edge).toEqual({ xIn: 0, yIn: -1, widthIn: 8, heightIn: 4 });
  });

  it("flips over when the pointer crosses the anchor, and never collapses", () => {
    const flipped = resizeAbout({ handle: "br", box, pointer: { xIn: -4, yIn: 2 }, anchor: { xIn: 0, yIn: 0 } });
    expect(flipped).toEqual({ xIn: -4, yIn: 0, widthIn: 4, heightIn: 2 });
    const tiny = resizeAbout({ handle: "br", box, pointer: { xIn: 0, yIn: 0 }, anchor: { xIn: 0, yIn: 0 } });
    expect(tiny.widthIn).toBeCloseTo(0.2, 9);
  });
});

describe("the turn", () => {
  it("measures from where the press landed and snaps to 15 degrees with Shift", () => {
    const center = { xIn: 0, yIn: 0 };
    expect(turnBy({ center, from: 0, point: { xIn: 0, yIn: 1 } })).toBeCloseTo(90, 9);
    expect(turnBy({ center, from: 0, point: { xIn: 1, yIn: 0.3 }, snap: true })).toBe(15);
    expect(turnBy({ center, from: 90, point: { xIn: -1, yIn: -0.01 } })).toBeCloseTo(90.57, 1);
  });
});

describe("a turn by hand follows Survey's rule", () => {
  it("lands on whole degrees", () => {
    expect(snapTurn(30.6, 0, {})).toBe(31);
    expect(snapTurn(10.4, 20, {})).toBe(10);
  });
  it("settles on a right angle within 4 degrees, counted from where the thing stood", () => {
    expect(snapTurn(87, 0, {})).toBe(90);
    expect(snapTurn(92.5, 0, {})).toBe(90);
    expect(snapTurn(95, 0, {})).toBe(95);
    // A box that stood at 37 comes back square 3 degrees early.
    expect(snapTurn(-34.2, 37, {})).toBe(-37);
  });
  it("Shift steps the turn by 15 and Alt follows the pointer", () => {
    expect(snapTurn(52, 0, { shift: true })).toBe(45);
    expect(snapTurn(87.3, 0, { free: true })).toBe(87.3);
  });
});
