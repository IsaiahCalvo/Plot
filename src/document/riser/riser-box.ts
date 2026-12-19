import { closetOwnLabel } from "../closets.ts";
import { DIRECT_CLEAR_U, DIRECT_EDGE_U, DIRECT_TICK_U, HEAD_COL_GAP, directCodeWidth, headOffset, headsBelowTop, stackSlots, stackLeft, surgeInLine, widthU, type ClosetBox } from "./riser-bands.ts";
import { U, type Units } from "./riser-geom.ts";
import { line, roundedPath, text, type RiserItem, type RiserTrace } from "./riser-items.ts";

/**
 * A closet as Schneider draws it (C01's MDF): a dashed box, its name in bold
 * under it, the patch panel and switch stacked inside with the patch cords
 * between them, and the head-end gear (ACPs, NVRs) in a column to the right,
 * each fed from the patch panel by its own coded run.
 */

export type BoxAnchors = {
  /** Where field runs from the left trunk land: the patch panel's left edge. */
  readonly left: { readonly x: number; readonly y: number };
  /** Where access runs leave for the right trunk: the first ACP's right edge, or the box's. */
  readonly right: { readonly x: number; readonly y: number };
};

export type DrawnBox = { readonly items: RiserItem[]; readonly anchors: BoxAnchors };

const LABEL_GAP = 2;

function tick(u: Units, cx: number, cy: number, vertical: boolean, trace: RiserTrace): RiserItem {
  return { kind: "tick", cx: u.x(cx), cy: u.x(cy), rx: u.x(vertical ? U.tickRy : U.tickRx), ry: u.x(vertical ? U.tickRx : U.tickRy), widthPt: u.pt(U.lineW), trace };
}

/** A code label off a tick on a level run: up and to the left, Schneider's hook, in bold as C01 sets every callout. */
export function codeLabel(u: Units, tx: number, ty: number, value: string, side: "left" | "right", trace: RiserTrace, bold = true): RiserItem[] {
  const s = side === "left" ? -1 : 1;
  const top = ty - U.tickRy;
  const hy = top - U.hookUp;
  return [
    roundedPath([[u.x(tx), u.x(top)], [u.x(tx + s * U.hookUp), u.x(hy)], [u.x(tx + s * (U.hookUp + U.hookOver)), u.x(hy)]], 0, u.pt(U.lineW), trace),
    text(u.x(tx + s * U.codeGap), u.x(ty - 5.1), value, { size: u.pt(U.textPt), anchor: side === "left" ? "end" : "start", trace, bold }),
  ];
}

export function drawClosetBox(u: Units, box: ClosetBox, x: number, y: number, f: number, patch = ""): DrawnBox {
  const trace: RiserTrace = { kind: "closet", id: box.info.closet.id };
  const lw = u.pt(U.lineW);
  const out: RiserItem[] = [
    { kind: "box", x: u.x(x), y: u.x(y), w: u.x(box.w), h: u.x(box.h), widthPt: u.pt(U.closetW), dash: [u.x(U.closetDash[0]), u.x(U.closetDash[1])], trace },
    text(u.x(x + 6), u.x(y + box.h + U.closetLabel), closetOwnLabel(box.info.closet), { size: u.pt(U.textPt), bold: true, trace }),
  ];
  const heads = box.info.headEnd;
  const sx = x + stackLeft(box.stack, f, box.info);
  const below = box.headsBelow === true;
  const top = y + (heads.length > 0 && !below ? U.stackTopHead : U.stackTop);
  const slots = stackSlots(box.stack);
  const centers: { x: number; y: number; w: number; h: number }[] = [];
  box.stack.forEach((item, index) => {
    const sx = x + stackLeft(box.stack, f, box.info) + slots[index]!.dx;
    const sy = top + slots[index]!.dy;
    // Gear in another closet (strobes to the LENS cabinet in the MDF) is words only, no box.
    if (!item.direct || item.direct.here) out.push({ kind: "box", x: u.x(sx), y: u.x(sy), w: u.x(item.w), h: u.x(item.h), widthPt: u.pt(U.boxW), trace });
    const first = sy + item.h / 2 - ((item.lines.length - 1) * U.linePitch) / 2 + 1.8;
    item.lines.forEach((one, at) => out.push(text(u.x(sx + item.w / 2), u.x(first + at * U.linePitch), one, { size: u.pt(U.textPt), anchor: "middle", trace })));
    if (item.side) out.push(text(u.x(sx + item.w + 1), u.x(sy + item.h - 2), item.side, { size: u.pt(U.textPt), trace }));
    centers.push({ x: sx, y: sy, w: item.w, h: item.h });
  });
  // A pole box's camera cable lands on the surge protector, then the switch port: one level run, in line (UI audit 18).
  const inLine = surgeInLine(box.stack);
  const plain = inLine ? [] : centers.filter((_, i) => !box.stack[i]?.direct && !box.stack[i]?.hand);
  const [a, b] = plain;
  if (inLine) {
    const surge = centers[inLine[0]]!;
    const sw = centers[inLine[1]]!;
    const cy = surge.y + surge.h / 2;
    out.push(line(u.x(surge.x + surge.w), u.x(cy), u.x(sw.x), u.x(cy), lw, trace));
    out.push(tick(u, (surge.x + surge.w + sw.x) / 2, cy, false, trace));
  }
  // The patch cords between the first two parts, as C01 runs them from PP to SW.
  if (a && b) {
    // Down the middle of the narrower of the two, so a wide box over a narrow one still lands on it
    // (Englewood's "Existing PoE Switch As-Is (By Others)" over "SW": the line fell right of the SW).
    const cx = a.x + Math.min(a.w, b.w) / 2;
    const cy = (a.y + a.h + b.y) / 2;
    out.push(line(u.x(cx), u.x(a.y + a.h), u.x(cx), u.x(b.y), lw, trace));
    out.push(tick(u, cx, cy, true, trace));
    const isPatch = box.stack.some((item) => /^(pp|patch)/i.test(item.lines[0] ?? ""));
    if (isPatch) {
      out.push(roundedPath([[u.x(cx - U.tickRy), u.x(cy)], [u.x(cx - U.tickRy - 2.2), u.x(cy - 2.2)], [u.x(cx - 9), u.x(cy - 2.2)]], 0, lw, trace));
      out.push(text(u.x(cx - 9 - LABEL_GAP), u.x(cy - 2.2), patch ? `${patch} Patch` : "Patch", { size: u.pt(U.textPt), anchor: "end", trace, bold: true }));
      out.push(text(u.x(cx - 9 - LABEL_GAP), u.x(cy + 3.8), "Cords", { size: u.pt(U.textPt), anchor: "end", trace, bold: true }));
    }
  }
  // A third part and on hang off the one above the same way, so no box in the stack stands loose
  // (Englewood's Office IDF: its third box read as gear nothing runs to).
  for (let at = 2; at < plain.length; at += 1) {
    const over = plain[at - 1]!;
    const under = plain[at]!;
    if (under.y <= over.y + over.h) continue;
    const cx = over.x + Math.min(over.w, under.w) / 2;
    out.push(line(u.x(cx), u.x(over.y + over.h), u.x(cx), u.x(under.y), lw, trace));
    out.push(tick(u, cx, (over.y + over.h + under.y) / 2, true, trace));
  }
  const pp = centers[inLine ? inLine[0] : 0] ?? { x: sx, y: y + U.stackTop, w: U.itemW, h: U.itemH };
  const ppY = pp.y + pp.h / 2;
  // Non-data runs leave the feed before the patch panel and land on their own gear, each with its code (ruling 2026-10-02).
  const forkAt = x + (sx - x) * 0.45;
  // Where the words want more room than the usual spot leaves, the fork line moves toward the box's edge and the
  // tick sits by the gear, so the fork never runs through its own code (look pass nine, Nov 10).
  const wide = directCodeWidth(box.stack);
  const nearest = Math.min(...box.stack.map((item, index) => (item.direct?.code.trim() && centers[index] ? centers[index]!.x : Infinity)));
  const roomy = wide + DIRECT_CLEAR_U <= (nearest - forkAt) * 0.55 - U.codeGap;
  const forkX = roomy ? forkAt : Math.max(x + DIRECT_EDGE_U, Math.min(forkAt, nearest - DIRECT_TICK_U - U.codeGap - wide - DIRECT_CLEAR_U));
  // With no data cable on the feed and no head-end gear, the feed ends at the fork: a line on to the patch panel
  // would show a cable that is not there (Mountainside's alarm riser, look pass ten, Nov 10).
  const forked = box.stack.some((item, index) => item.direct?.code.trim() && centers[index]);
  const stub = forked && heads.length === 0 && !box.info.feedCodes?.length;
  const lead: [number, number][] = stub ? [[u.x(forkX - U.bend / 2), u.x(ppY)]] : [];
  box.stack.forEach((item, index) => {
    const at = centers[index];
    if (!item.direct || !at) return;
    // Gear with no cable on it yet (Hazlet's amplifier with no speakers) is its box alone: a run would end in the air.
    if (!item.direct.code.trim()) return;
    const cy = at.y + at.h / 2;
    out.push(roundedPath([...lead, [u.x(forkX), u.x(ppY)], [u.x(forkX), u.x(cy)], [u.x(at.x), u.x(cy)]], u.x(U.bend / 2), lw, trace));
    // Two or more codes (the alarm's "(1) L3, (2) D3, (1) D4") stack one per line above the hook, the tick by the
    // gear, so the words clear the fork line (Davion, 2026-11-02).
    const codes = item.direct.code.split(", ");
    const tx = codes.length > 1 || !roomy ? at.x - DIRECT_TICK_U : forkX + (at.x - forkX) * 0.55;
    out.push(tick(u, tx, cy, false, trace));
    const label = codeLabel(u, tx, cy, codes[codes.length - 1]!, "left", trace);
    out.push(...label);
    const last = label[1];
    if (last && last.kind === "text") codes.slice(0, -1).forEach((one, n) => out.push({ ...last, y: last.y - u.x((codes.length - 1 - n) * U.linePitch), text: `${one},` }));
  });
  const hx = x + headOffset(box.stack, f, box.info);
  // With no head-end gear, a door-side network cable (an intercom's) lands on the patch panel: the feed ran in
  // from the box's edge and stopped there, on nothing (River Edge, South Amboy IDF 1, look pass thirteen).
  // A lock supply (power only) takes no network run: the door's data still lands on the patch panel past it.
  let right = { x: heads.every((head) => head.power) && box.info.patchedRight?.length && centers.length > 0 ? pp.x + pp.w : x + box.w, y: ppY };
  // Where each head-end box stands, for the links between gear (gearLinks); the first box the doors leave from is
  // never gear tied to another box.
  const placed = new Map<string, { x: number; y: number; w: number; col: number }>();
  const firstFeed = heads.findIndex((h) => !h.system && !h.link && !h.alone);
  if (below) {
    // Too narrow for the column beside the stack: the gear stands under the switch, inside the box, each fed off the
    // feed before the patch panel as the direct runs are, its code stacked over the hook.
    heads.forEach((head, index) => {
      const hw = Math.max(U.itemW, widthU(head.name) + 6);
      const hy = y + headsBelowTop(box.stack) + index * U.headPitch;
      const cy = hy + U.headH / 2;
      out.push({ kind: "box", x: u.x(sx), y: u.x(hy), w: u.x(hw), h: u.x(U.headH), widthPt: u.pt(U.boxW), trace });
      out.push(text(u.x(sx + hw / 2), u.x(cy + 1.8), head.name, { size: u.pt(U.textPt), anchor: "middle", trace }));
      placed.set(head.id, { x: sx, y: hy, w: hw, col: 0 });
      if (head.link || head.alone) return;
      if (head.rs485) {
        if (firstFeed === index) right = { x: sx + hw, y: cy };
        return;
      }
      // Off the patch panel's left side, so the run starts on gear even with no field feed coming in.
      out.push(roundedPath([[u.x(pp.x), u.x(ppY)], [u.x(forkX), u.x(ppY)], [u.x(forkX), u.x(cy)], [u.x(sx), u.x(cy)]], u.x(U.bend / 2), lw, trace));
      const codes = (head.codes || head.patchCode || patch).split(",").filter(Boolean);
      if (!codes.length) return;
      const tx = forkX + (sx - forkX) * 0.55;
      out.push(tick(u, tx, cy, false, trace));
      const [hook, words] = codeLabel(u, tx, cy, codes[codes.length - 1]!, "left", trace);
      // The words clear the box's dashed edge, which runs just left of the tick.
      const last = words && words.kind === "text" ? { ...words, x: Math.min(words.x, u.x(x - 1.2)) } : words;
      out.push(hook!, last!);
      if (last && last.kind === "text") codes.slice(0, -1).forEach((one, n) => out.push({ ...last, y: last.y - u.x((codes.length - 1 - n) * U.linePitch), text: `${one},` }));
      if (!head.system && firstFeed === index) right = { x: sx + hw, y: cy };
    });
    out.push(...gearLinks(u, heads, placed, trace));
    out.push(...rightSupplyRuns(u, box, centers, right, x, trace));
    return { items: out, anchors: { left: { x: pp.x, y: ppY }, right } };
  }
  // More gear than one column holds stands in columns side by side (riser-bands.ts headColumns).
  const cols = box.headCols ?? 1;
  const rows = Math.ceil(heads.length / cols);
  const headW = Math.max(U.itemW, ...heads.map((head) => widthU(head.name) + 6));
  const hx0 = hx;
  // The lane the runs drop down keeps its drawn distance from the gear in a narrow column too, so a tick's code
  // ("A1") never sits on the lane (Kent's PA-1-01, look pass nine). headOffset keeps that clear of the stack.
  const lane0 = hx0 - (U.headX - U.headBend);
  const busY = y + U.headTop + (rows - 1) * U.headPitch + U.headH + 6;
  heads.forEach((head, at) => {
    const col = Math.floor(at / rows);
    const index = at % rows;
    const hx = hx0 + col * (headW + HEAD_COL_GAP);
    const hw = Math.max(U.itemW, widthU(head.name) + 6);
    const hy = y + U.headTop + index * U.headPitch;
    const cy = hy + U.headH / 2;
    out.push({ kind: "box", x: u.x(hx), y: u.x(hy), w: u.x(hw), h: u.x(U.headH), widthPt: u.pt(U.boxW), trace });
    out.push(text(u.x(hx + hw / 2), u.x(cy + 1.8), head.name, { size: u.pt(U.textPt), anchor: "middle", trace }));
    placed.set(head.id, { x: hx, y: hy, w: hw, col });
    if (head.link || head.alone) return;
    if (head.power) {
      // A lock supply: the door's lock power and its contacts leave the feed under it and land on it, their codes
      // by the tick; no run from the patch panel, which carries no data to it (Harrington Park, job 54 gap 4).
      const px = hx + hw / 2;
      const feedY = right.y;
      if (feedY > hy + U.headH + 2) {
        out.push(line(u.x(px), u.x(feedY), u.x(px), u.x(hy + U.headH), lw, trace));
        const ty = (feedY + hy + U.headH) / 2;
        out.push(tick(u, px, ty, true, trace));
        // Left of the tick, toward the patch panel: on the right the codes ran over the box's dashed side.
        if (head.codes) out.push(text(u.x(px - U.tickRy - 2), u.x(ty + 1.8), head.codes, { size: u.pt(U.textPt), bold: true, anchor: "end", trace }));
      }
      return;
    }
    // A subpanel on RS-485 alone (riser-model.ts HeadEnd.rs485) takes no run from the patch panel: its doors still land on it.
    if (head.rs485) {
      if (cols === 1 && firstFeed === at) right = { x: hx + hw, y: cy };
      return;
    }
    const tx = hx - (U.headX - U.headTick);
    if (col > 0) {
      // A later column is fed down the first column's lane, along under the columns, and up its own lane.
      const lane = hx - (U.headX - U.headBend);
      const run: [number, number][] = [[pp.x + pp.w, ppY], [lane0, ppY], [lane0, busY], [lane, busY], [lane, cy], [hx, cy]];
      out.push(roundedPath(run.map(([px, py]) => [u.x(px), u.x(py)] as [number, number]), u.x(U.bend), lw, trace));
      // A tick marks a cable's code; with no code set it would say nothing (Hillsdale's panels on the owner's switch).
      const codes = head.codes || head.patchCode || patch;
      if (codes) out.push(tick(u, tx, cy, false, trace), ...codeLabel(u, tx, cy, codes, "left", trace));
      // Access runs leave the box from the last column's top panel, so they cross no other column.
      if (!head.system && col === cols - 1 && index === 0) right = { x: hx + hw, y: cy };
      return;
    }
    // Gear alone in its closet with no cable on it yet (Hazlet's amplifier with no speakers) is its box alone:
    // a run would start in the air and say nothing.
    if (centers.length === 0 && !(head.codes || head.patchCode || patch)) return;
    // Gear nearly level with the patch panel takes a straight run off its side: the two bends a few u apart drew
    // a jog in the line (Avon's SW to ACP-2-02, look pass ten).
    const level = index > 0 && Math.abs(cy - ppY) < U.bend * 2 && cy > pp.y + 1 && cy < pp.y + pp.h - 1;
    // The first runs up off the patch panel's top; the rest bend off its right side.
    const run: [number, number][] = index === 0
      ? [[pp.x + pp.w / 2, pp.y], [pp.x + pp.w / 2, cy], [hx, cy]]
      : level
        ? [[pp.x + pp.w, cy], [hx, cy]]
        : [[pp.x + pp.w, ppY], [lane0, ppY], [lane0, cy], [hx, cy]];
    out.push(roundedPath(run.map(([px, py]) => [u.x(px), u.x(py)] as [number, number]), u.x(U.bend), lw, trace));
    // Every tick says its cable: the gear's own code, else the patch panel's field code (C01's "A1" to the NVR).
    // With neither there is no tick: a bare tick says nothing (Hillsdale's panels on the owner's switch, Nov 10).
    const codes = head.codes || head.patchCode || patch;
    if (codes) out.push(tick(u, tx, cy, false, trace), ...codeLabel(u, tx, cy, codes, "left", trace));
    // Access runs leave from the first ACP; a paging adapter or master clock (bughunt 2) feeds no door.
    if (!head.system && cols === 1 && firstFeed === at) right = { x: hx + hw, y: cy };
  });
  out.push(...gearLinks(u, heads, placed, trace));
  out.push(...rightSupplyRuns(u, box, centers, right, x, trace));
  return { items: out, anchors: { left: { x: stub ? forkX - U.bend / 2 : pp.x, y: ppY }, right } };
}

/**
 * The link from a gear box up to the box it ties to, just over it in its column (riser-model.ts linkGear): a modem's
 * CAT 6 to its panel, the phone lines from the phone board to the modem, storage to its recorder (Waterfowl SC1-101).
 * A tick and the cable's code, or its words, sit beside the line; storage's own cord has neither. A box that does not
 * stand right under the one it ties to stays a box alone, so no line crosses other gear.
 */
function gearLinks(u: Units, heads: ClosetBox["info"]["headEnd"], placed: ReadonlyMap<string, { x: number; y: number; w: number; col: number }>, trace: RiserTrace): RiserItem[] {
  const out: RiserItem[] = [];
  heads.forEach((head, at) => {
    const me = placed.get(head.id);
    const to = head.link ? placed.get(head.link.to) : undefined;
    if (!me || !to || to.col !== me.col || heads[at - 1]?.id !== head.link!.to || to.y >= me.y) return;
    const cx = me.x + Math.min(me.w, to.w) / 2;
    const top = to.y + U.headH;
    out.push(line(u.x(cx), u.x(top), u.x(cx), u.x(me.y), u.pt(U.lineW), trace));
    const words = head.link!.code ?? head.link!.words;
    if (!words) return;
    const cy = (top + me.y) / 2;
    out.push(tick(u, cx, cy, true, trace));
    // Words stack one to a line, so "Phone Lines" stays inside the closet's dashed side.
    const lines = head.link!.code ? [words] : words.split(" ");
    lines.forEach((one, n) => out.push(text(u.x(cx + U.tickRy + LABEL_GAP), u.x(cy + 1.8 + (n - (lines.length - 1) / 2) * U.linePitch), one, { size: u.pt(U.textPt), bold: !!head.link!.code, trace })));
  });
  return out;
}

/**
 * The panel's doors' lock legs that land on a lock supply in the stack (DirectRun.fromRight): they drop off the right
 * trunk inside the box and run to the supply's right side, their codes by the tick, as the intercom's runs reach it from
 * the left (blind test set 4 job 02 round 3, bug 4: C01 drew the readers' L leaving ACP-1-01 only, their L4 legs on
 * LPS1-1-01 nowhere).
 */
function rightSupplyRuns(u: Units, box: ClosetBox, centers: readonly { x: number; y: number; w: number; h: number }[], right: { x: number; y: number }, x: number, trace: RiserTrace): RiserItem[] {
  const out: RiserItem[] = [];
  const edge = x + box.w;
  box.stack.forEach((item, index) => {
    const codes = item.direct?.here ? item.direct.fromRight : undefined;
    const at = centers[index];
    if (!codes || !at || at.x + at.w >= edge) return;
    // The drop sits midway between the panel and the box's dashed side, on the trunk the doors leave by.
    const dropX = right.x < edge - 2 ? (right.x + edge) / 2 : edge - DIRECT_EDGE_U;
    const cy = at.y + at.h / 2;
    const sx = at.x + at.w;
    out.push(roundedPath([[u.x(dropX), u.x(right.y)], [u.x(dropX), u.x(cy)], [u.x(sx), u.x(cy)]], u.x(U.bend / 2), u.pt(U.lineW), trace));
    const tx = sx + (dropX - sx) * 0.3;
    out.push(tick(u, tx, cy, false, trace), ...codeLabel(u, tx, cy, codes, "right", trace));
  });
  return out;
}
