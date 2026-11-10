import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { closetBoxSize, FEED_TICK_U } from "../src/document/riser/riser-bands.ts";
import { leftFeedLabel } from "../src/document/riser/riser-draw-links.ts";
import { drawClosetBox } from "../src/document/riser/riser-box.ts";
import { unitsFor } from "../src/document/riser/riser-geom.ts";
import { textWidth, type RiserItem } from "../src/document/riser/riser-items.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { withClosets } from "./riser-helpers.ts";

/**
 * Look pass nine (Nov 10 2026): with closets side by side in narrow columns, the fork line inside a closet ran
 * through its own code ("(8) U1," in Kent's MDF; 35 such words across the 28 rebuilt jobs), and a head-end run's
 * lane ran through "A1" (Kent's PA-1-01).
 */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function school(): PlotDocument {
  let doc = newProjectDocument({ name: "Code School" });
  doc = withClosets(doc, [{ id: "mdf", name: "MDF", floor: 1 }]);
  const plan = doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan" && s.buildingFloor === 1)!.id;
  doc = act(doc, { type: "dropDevice", sheetId: plan, blockId: "block-amp", xIn: 20, yIn: 2 });
  for (let n = 0; n < 3; n += 1) doc = act(doc, { type: "dropDevice", sheetId: plan, blockId: "block-spk", xIn: 2 + n, yIn: 14 });
  return doc;
}

/** The words a line of the same drawing runs through. */
function struck(items: readonly RiserItem[]): string[] {
  const segs: [number, number, number, number][] = [];
  for (const it of items) {
    if (it.kind === "line") segs.push([it.x1, it.y1, it.x2, it.y2]);
    if (it.kind === "path") {
      let px = it.x;
      let py = it.y;
      for (const s of it.segments) {
        segs.push([px, py, s.x, s.y]);
        px = s.x;
        py = s.y;
      }
    }
  }
  const out: string[] = [];
  for (const it of items) {
    if (it.kind !== "text" || !it.text.trim()) continue;
    const w = textWidth(it.text, it.sizePt, it.bold);
    const h = it.sizePt / 72;
    const x0 = it.anchor === "start" ? it.x : it.anchor === "end" ? it.x - w : it.x - w / 2;
    const m = h * 0.12;
    const hit = segs.some(([x1, y1, x2, y2]) => {
      const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / (h / 4)));
      for (let k = 0; k <= n; k += 1) {
        const x = x1 + ((x2 - x1) * k) / n;
        const y = y1 + ((y2 - y1) * k) / n;
        if (x > x0 + m && x < x0 + w - m && y > it.y - h * 0.72 + m && y < it.y - m) return true;
      }
      return false;
    });
    if (hit) out.push(it.text);
  }
  return out;
}

describe("a line inside a closet never runs through its own code", () => {
  const model = buildRiserModel(school());
  const mdf = model.closets.find((c) => c.closet.name === "MDF")!;
  const u = unitsFor(31, 21);
  const heads = [
    { id: "a", name: "ACP-1-01", codes: "A1" },
    { id: "b", name: "ACP-1-02", codes: "A1" },
    { id: "c", name: "PA-1-01", codes: "A1" },
  ];

  it("has a direct run to draw (the amplifier's speaker cable)", () => {
    expect(mdf.direct?.some((run) => run.code.trim())).toBe(true);
  });

  for (const code of ["(8) U1, (1) U1H", "(16) L3, (4) D3, (5) D4", "(2) U1"]) {
    for (const f of [1, 0.8, 0.6, 0.5, 0.35]) {
      it(`"${code}" in a column at ${f} of its width`, () => {
        const info = { ...mdf, headEnd: heads, direct: mdf.direct!.map((run) => (run.code.trim() ? { ...run, code } : run)) };
        const size = closetBoxSize(info, f);
        const drawn = drawClosetBox(u, { info, ...size }, 100, 100, f, "A1");
        expect(struck(drawn.items)).toEqual([]);
      });
    }
  }
});

describe("a closet's box holds its own parts in a narrow column", () => {
  it("is never narrower than a long switch name (Englewood's \"NETWAYSP8WP PoE+ Switch\", look pass nine)", async () => {
    const { act: run, riserSheets, schoolJob } = await import("./riser-helpers.ts");
    const { riserItemsForSheet } = await import("../src/document/riser/riser-sheets.ts");
    let doc = withClosets(schoolJob(1, { cameras: 6, doors: 0 }), Array.from({ length: 4 }, (_, i) => ({ id: `c${i}`, name: i === 0 ? "MDF" : `IDF ${i}`, floor: 1 })));
    for (let i = 0; i < 4; i += 1) doc = run(doc, { type: "editCloset", closetId: `c${i}`, patch: { contents: ["ISP Router (By Others)", "NETWAYSP8WP PoE+ Switch With A Long Name"] } });
    doc.devices.forEach((device, i) => {
      doc = run(doc, { type: "setHomeCloset", deviceIds: [device.id], closetId: `c${i % 4}` });
    });
    const items = riserItemsForSheet(doc as never, riserSheets(doc)[0]!);
    const closets = items.filter((it) => it.kind === "box" && it.dash);
    expect(closets.length).toBe(4);
    let parts = 0;
    for (const it of items) {
      if (it.kind !== "box" || it.dash || it.trace?.kind !== "closet") continue;
      const home = closets.find((c) => c.trace?.kind === "closet" && it.trace?.kind === "closet" && c.trace.id === it.trace.id);
      if (!home || home.kind !== "box") continue;
      parts += 1;
      expect(it.x).toBeGreaterThanOrEqual(home.x - 1e-6);
      expect(it.x + it.w).toBeLessThanOrEqual(home.x + home.w + 1e-6);
    }
    expect(parts).toBeGreaterThanOrEqual(8);
  });
});

describe("the feed's count stays inside its closet's box", () => {
  const model = buildRiserModel(school());
  const mdf = model.closets.find((c) => c.closet.name === "MDF")!;
  const u = unitsFor(31, 21);

  it("the model carries each closet's count, part by part", () => {
    const fed = model.closets.filter((c) => c.bundles.left.length > 0);
    expect(fed.length).toBeGreaterThan(0);
    for (const c of fed) if (!c.direct?.length) expect(c.feedCodes?.length).toBe(c.bundles.left.length + (c.patchedRight?.length ?? 0) - c.bundles.left.filter((item) => c.patchedRight?.some((other) => other.cableTypeId === item.cableTypeId)).length);
    expect(model.closets.flatMap((c) => c.feedCodes ?? []).every((code) => /^\(\d+\) \S+$/.test(code))).toBe(true);
  });

  for (const f of [1, 0.5, 0.2, 0.1]) {
    it(`leaves room for "(24) A1X" between the box's edge and the patch panel at ${f} of the column's width (Englewood Parks, Nov 10)`, () => {
      const info = { ...mdf, headEnd: [], direct: undefined, feedCodes: ["(1) A1", "(24) A1X", "(1) A7"] };
      const size = closetBoxSize(info, f);
      const drawn = drawClosetBox(u, { info, ...size }, 100, 100, f, "A1");
      const tx = drawn.anchors.left.x - FEED_TICK_U;
      const label = leftFeedLabel(u, tx, 120, "(1) A1, (24) A1X, (1) A7", 100, { kind: "closet", id: "x" });
      const words = label.filter((it) => it.kind === "text");
      expect(words.length).toBeGreaterThan(0);
      for (const it of words) {
        if (it.kind !== "text") continue;
        expect(it.x - (it.anchor === "end" ? textWidth(it.text, it.sizePt, it.bold) : 0)).toBeGreaterThanOrEqual(u.x(100));
      }
    });
  }
});

describe("a closet draws only the cables it has (look pass ten, Nov 10)", () => {
  const model = buildRiserModel(school());
  const mdf = model.closets.find((c) => c.closet.name === "MDF")!;
  const u = unitsFor(31, 21);
  const heads = [{ id: "a", name: "ACP-1-01", codes: "" }, { id: "b", name: "ACP-1-02", codes: "" }];

  it("gear with no cable code gets a run but no bare tick (Hillsdale's panels on the owner's switch)", () => {
    const info = { ...mdf, headEnd: heads, direct: undefined };
    const bare = drawClosetBox(u, { info, ...closetBoxSize(info, 1) }, 100, 100, 1, "");
    const said = drawClosetBox(u, { info, ...closetBoxSize(info, 1) }, 100, 100, 1, "A1");
    const ticks = (items: readonly RiserItem[]) => items.filter((it) => it.kind === "tick").length;
    expect(ticks(said.items) - ticks(bare.items)).toBe(heads.length);
    // The runs stay; only each code's hook goes with its tick.
    expect(bare.items.filter((it) => it.kind === "path").length).toBe(said.items.filter((it) => it.kind === "path").length - heads.length);
  });

  it("the feed ends at the fork when no data cable goes on to the patch panel (Mountainside's alarm riser)", () => {
    const direct = mdf.direct!.map((run) => (run.code.trim() ? { ...run, code: "(7) D3, (1) L3" } : run));
    const alarm = { ...mdf, headEnd: [], direct, feedCodes: undefined };
    const data = { ...alarm, feedCodes: ["(4) A1"] };
    const stub = drawClosetBox(u, { info: alarm, ...closetBoxSize(alarm, 1) }, 100, 100, 1, "");
    const full = drawClosetBox(u, { info: data, ...closetBoxSize(data, 1) }, 100, 100, 1, "A1");
    const pp = full.items.find((it) => it.kind === "box" && !it.dash)!;
    expect(pp.kind === "box" && Math.abs(u.x(full.anchors.left.x) - pp.x) < 1e-6).toBe(true);
    expect(stub.anchors.left.x).toBeLessThan(full.anchors.left.x - 5);
    expect(stub.anchors.left.x).toBeGreaterThan(100);
  });
});

describe("closets side by side with no camera side give up the blank room left of them (look pass twelve, Nov 10)", () => {
  it("two door-only closets draw bigger than two with cameras, and a single closet is as it was", async () => {
    const { act: run, schoolJob } = await import("./riser-helpers.ts");
    const { buildingLayout } = await import("../src/document/riser/riser-bands.ts");
    const two = [{ id: "c0", name: "MDF", floor: 1 }, { id: "c1", name: "IDF 1", floor: 1 }];
    const home = (doc: PlotDocument): PlotDocument => {
      let out = doc;
      doc.devices.forEach((device, i) => (out = run(out, { type: "setHomeCloset", deviceIds: [device.id], closetId: `c${i % 2}` })));
      return out;
    };
    const doors = buildRiserModel(home(withClosets(schoolJob(1, { cameras: 0, doors: 6 }), two)));
    const mixed = buildRiserModel(home(withClosets(schoolJob(1, { cameras: 6, doors: 6 }), two)));
    expect(doors.groups.some((group) => group.side === "left")).toBe(false);
    const W = 1000;
    const a = buildingLayout(doors, doors.buildings[0]!.name, W);
    const b = buildingLayout(mixed, mixed.buildings[0]!.name, W);
    expect(a.columns).toHaveLength(2);
    expect(a.f).toBeGreaterThan(b.f * 1.2);
    // Each box still starts inside its own column, the cut room's pad before it.
    a.columns.forEach((col, i) => expect(col.boxX).toBeGreaterThanOrEqual((i * W) / 2 + 39 * a.f));
    const one = buildRiserModel(withClosets(schoolJob(1, { cameras: 0, doors: 6 }), [two[0]!]));
    const single = buildingLayout(one, one.buildings[0]!.name, W);
    expect(single.spans).toEqual([700]);
  });
});

describe("gear nearly level with the switch takes a straight run (Avon's SW to ACP-2-02, look pass ten)", () => {
  it("no run inside the closet bends twice within a few units", () => {
    const model = buildRiserModel(school());
    const mdf = model.closets.find((c) => c.closet.name === "MDF")!;
    const u = unitsFor(17, 11);
    const heads = ["ACP-2-01", "ACP-2-02", "ACP-2-03"].map((name, i) => ({ id: `h${i}`, name, codes: "A1" }));
    const info = { ...mdf, closet: { ...mdf.closet, contents: ["SW (by others)"] }, headEnd: heads, direct: undefined };
    const drawn = drawClosetBox(u, { info, ...closetBoxSize(info, 1) }, 100, 100, 1, "");
    for (const item of drawn.items) {
      if (item.kind !== "path") continue;
      const ys = item.segments.filter((seg) => seg.kind === "L").map((seg) => seg.y);
      const jog = ys.some((y, i) => i > 0 && Math.abs(y - ys[i - 1]!) > 1e-6 && Math.abs(y - ys[i - 1]!) < u.x(6));
      expect(jog).toBe(false);
    }
  });
});

describe("a door-side network cable lands on gear (River Edge's intercom, look pass thirteen)", () => {
  it("with no head-end gear the feed's end is the patch panel's right side, not the box's edge", () => {
    const model = buildRiserModel(school());
    const mdf = model.closets.find((c) => c.closet.name === "MDF")!;
    const u = unitsFor(17, 11);
    const bare = { ...mdf, headEnd: [], direct: undefined, patchedRight: undefined };
    const net = { ...bare, patchedRight: mdf.bundles.left.slice(0, 1) };
    expect(net.patchedRight.length).toBe(1);
    const a = drawClosetBox(u, { info: bare, ...closetBoxSize(bare, 1) }, 100, 100, 1, "A1");
    const b = drawClosetBox(u, { info: net, ...closetBoxSize(net, 1) }, 100, 100, 1, "A1");
    const size = closetBoxSize(net, 1);
    expect(a.anchors.right.x).toBeCloseTo(100 + closetBoxSize(bare, 1).w, 6);
    expect(b.anchors.right.x).toBeLessThan(100 + size.w - 10);
    expect(b.anchors.right.y).toBe(b.anchors.left.y);
  });
});
