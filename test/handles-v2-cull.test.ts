import { describe, expect, it } from "vitest";
import { boxHandles, type Handle } from "../src/sheet/handles.ts";
import { kitSvg } from "../src/sheet/handle-svg.ts";
import { hitsOverlap, tileHits, type HitRect } from "../src/sheet/kit-tile.ts";
import { notesHandlesHtml } from "../src/sheet/notes-handles.ts";

/** Every hit pad kitSvg drew, in screen px. */
function pads(svg: string, zoom: number): HitRect[] {
  const out: HitRect[] = [];
  for (const tag of svg.match(/<rect class="handle-grab[^>]*>/g) ?? []) {
    const n = (name: string) => Number(new RegExp(`\\s${name}="([-0-9.e]+)"`).exec(tag)?.[1]);
    const id = /data-handle="([^"]+)"/.exec(tag)?.[1] ?? "?";
    const w = n("width") * zoom;
    const h = n("height") * zoom;
    out.push({ id, x: n("x") * zoom + w / 2, y: n("y") * zoom + h / 2, w, h });
  }
  return out;
}

const ZOOMS = [0.04, 0.1, 0.25, 0.4, 0.75, 1, 2, 4, 8, 16, 30];
const SIZES = [0.02, 0.06, 0.12, 0.25, 0.5, 1, 3, 8];

describe("handles never collide, at any zoom (Survey's rule, handles v2)", () => {
  it("keeps every hit pad clear of every other, for boxes from tiny to big", () => {
    for (const zoom of ZOOMS) {
      for (const w of SIZES) {
        for (const h of [w, w / 3, w * 2]) {
          for (const coarse of [false, true]) {
            const box = { xIn: 1, yIn: 1, widthIn: w, heightIn: h };
            const handles = boxHandles({ box, zoom, pin: { fx: 0.3, fy: 0.6 } });
            const svg = kitSvg({ handles, box, px: 96, zoom, own: (handle: Handle) => `data-handle="${handle.id}"`, coarse });
            // The pin is left out: it takes no presses until the rotate handle
            // shows it (pin-show.ts), and then it sits on top, as Visio's does.
            const rects = pads(svg, zoom).filter((rect) => rect.id !== "pin");
            for (let i = 0; i < rects.length; i += 1) {
              for (let j = i + 1; j < rects.length; j += 1) {
                const clash = hitsOverlap(rects[i]!, rects[j]!);
                if (clash) throw new Error(`zoom ${zoom}, ${w}x${h} in, ${coarse ? "finger" : "mouse"}: ${rects[i]!.id} hits ${rects[j]!.id}`);
              }
            }
          }
        }
      }
    }
  });

  it("drops edge pills, then corners, down to one grabber as you zoom out", () => {
    const box = { xIn: 0, yIn: 0, widthIn: 1, heightIn: 0.75 };
    const ids = (zoom: number) => boxHandles({ box, zoom, rotation: false }).map((handle) => handle.id).sort();
    expect(ids(1)).toHaveLength(8);
    expect(ids(0.3)).toEqual(["bl", "br", "tl", "tr"]);
    expect(ids(0.05)).toEqual(["br"]);
  });

  it("shrinks two pads to the gap between them, never under what you see", () => {
    const tiled = tileHits([
      { id: "a", x: 0, y: 0, visW: 11, visH: 11, pad: 32 },
      { id: "b", x: 20, y: 0, visW: 11, visH: 11, pad: 32 },
      { id: "pin", x: 10, y: 0, visW: 18, visH: 18, pad: 16, optional: true },
    ]);
    expect(tiled.dropped).toEqual(["pin"]);
    const [a, b] = tiled.rects;
    expect(hitsOverlap(a!, b!)).toBe(false);
    expect(a!.w).toBeGreaterThanOrEqual(11);
  });

  it("marks the Note: box's grabbers so the desk can cull them the same way", () => {
    const html = notesHandlesHtml();
    expect(html.match(/data-kit-tier-hide="corners"/g)).toHaveLength(4);
    expect(html.match(/data-kit-tier-hide="single"/g)).toHaveLength(3);
  });

  it("leaves a small box's middle to move it: no grabber's pad covers it (mxGraph getHandlePadding)", () => {
    // A closet tag on a 1/16" plan: about 20 x 10 px on screen. Every press on it used to resize it.
    for (const zoom of ZOOMS) {
      for (const w of SIZES) {
        for (const h of [w, w / 3, w * 2]) {
          const box = { xIn: 1, yIn: 1, widthIn: w, heightIn: h };
          const handles = boxHandles({ box, zoom });
          const svg = kitSvg({ handles, box, px: 96, zoom, own: (handle: Handle) => `data-handle="${handle.id}"`, coarse: false });
          const mid = { x: (box.xIn + w / 2) * 96 * zoom, y: (box.yIn + h / 2) * 96 * zoom };
          const tiny = { id: "mid", x: mid.x, y: mid.y, w: 0.01, h: 0.01 };
          for (const pad of pads(svg, zoom).filter((rect) => rect.id !== "mtr" && rect.id !== "pin")) {
            // A grabber you see may sit on the middle of a box smaller than itself; its pad is then only that grabber.
            const seen = 11 * Math.sqrt(Math.min(1 / (zoom * 96 / 72), 3)) * (zoom * 96 / 72) + 0.5;
            if (hitsOverlap(pad, tiny) && (pad.w > seen || pad.h > seen)) throw new Error(`zoom ${zoom}, ${w}x${h} in: ${pad.id} covers the middle`);
          }
        }
      }
    }
  });
});
