import type { PlotAction } from "../document/model.ts";
import type { Device } from "../document/device.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { boldWidthIn, shapeTextHeightIn, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PT, widestWordBoxIn } from "../document/print-text.ts";
import { ArgsError, flag, parsePairArg } from "./args.ts";
import { deviceRefWords, findDeviceRef, findSheetRef } from "./refs.ts";
import { write, type Command } from "./command-types.ts";

/**
 * A note on the plan for one or more Devices, as EDC writes them on its camera plans (Bellmawr design V3,
 * 2026-02-24, blind test 02): a red box with the words ("Remount to Wall not Ceiling", "Existing Verkada Keep As-Is",
 * "Existing PNM-12082RVD Needs to be replaced. CD53-E") and an arrow from the box to each camera it is about. p2 runs
 * one box to INT-22 to INT-25 with four arrows. One undo step: a bordered Text box in the note's color and an Arrow
 * per Device, on the Annotations Layer, so each moves, edits and deletes as any Shape does.
 */

/** EDC's note red on the Bellmawr pages. */
const NOTE_RED = "d32f2f";
/** The widest a note box grows before its words wrap, Sheet inches: EDC's boxes run to about two inches. */
const MAX_WIDTH_IN = 1.9;
/** How far above the Devices the box sits when no --at says where. */
const RISE_IN = 0.9;

type Placed = Device & { placement: Extract<Device["placement"], { kind: "placed" }> };
type Box = { x: number; y: number; w: number; h: number };

/** Where the ray from the box's middle toward a spot leaves the box. */
function edgeToward(box: Box, x: number, y: number): { x: number; y: number } {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const dx = x - cx;
  const dy = y - cy;
  const t = Math.min(dx ? box.w / 2 / Math.abs(dx) : Infinity, dy ? box.h / 2 / Math.abs(dy) : Infinity);
  return { x: cx + dx * Math.min(1, t), y: cy + dy * Math.min(1, t) };
}

export function noteActions(sheetId: string, devices: readonly Placed[], text: string, color: string, at: { x: number; y: number } | null, frame: { w: number; h: number }): PlotAction[] {
  const oneLine = boldWidthIn(text, SHAPE_TEXT_PT) + SHAPE_TEXT_PAD_X_IN * 2 + 0.01;
  // Past the widest box, the words split into lines of about even length, as EDC's "Remount to Wall / not Ceiling".
  const lines = Math.ceil(oneLine / MAX_WIDTH_IN);
  const w = Math.max(widestWordBoxIn(text), lines > 1 ? Math.min(MAX_WIDTH_IN, oneLine / lines + 0.2) : oneLine);
  const h = shapeTextHeightIn(text, w);
  const xs = devices.map((d) => d.placement.xIn);
  const ys = devices.map((d) => d.placement.yIn - d.placement.heightIn / 2);
  const mid = at ?? { x: xs.reduce((a, b) => a + b, 0) / xs.length, y: Math.min(...ys) - RISE_IN - h / 2 };
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const box: Box = { x: clamp(mid.x - w / 2, 0.05, frame.w - w - 0.05), y: clamp(mid.y - h / 2, 0.05, frame.h - h - 0.05), w, h };
  const stroke = { color: `#${color}` };
  const arrows = devices.flatMap((device): PlotAction[] => {
    const p = device.placement;
    const from = edgeToward(box, p.xIn, p.yIn);
    const length = Math.hypot(p.xIn - from.x, p.yIn - from.y);
    // The head stops at the symbol's edge, as EDC's arrows do, not on its middle.
    const stop = Math.max(p.widthIn, p.heightIn) / 2 + 0.03;
    if (length <= stop + 0.05) return [];
    const k = (length - stop) / length;
    return [{ type: "drawArrow", sheetId, a: { xIn: from.x, yIn: from.y }, b: { xIn: from.x + (p.xIn - from.x) * k, yIn: from.y + (p.yIn - from.y) * k }, stroke, heads: { start: false, end: true } }];
  });
  return [{ type: "drawText", sheetId, origin: { xIn: box.x, yIn: box.y }, widthIn: w, heightIn: h, text, stroke, background: "border", align: "center" }, ...arrows];
}

export const DEVICE_NOTE_COMMANDS: readonly Command[] = [
  {
    name: "device note",
    usage: "plot device note <job> <device...> --text \"Remount to Wall not Ceiling\" [--at x,y] [--color d32f2f]",
    summary:
      "Put a note on the plan for one or more Devices on one Sheet, as EDC writes them on its camera plans: a box with the words, in red unless --color says, and an arrow from the box to each Device. --at puts the box's middle there (Viewport inches); with none it sits above the Devices. One undo step. The box and arrows are Annotations: move, edit or delete them with shape move, shape text and shape delete. Words for the schedules still go in --description.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const refs = args.positional.slice(1);
        if (!refs.length) throw new ArgsError("Name at least one Device by its tag, like C-1-01");
        const text = (flag(args, "text") ?? "").trim();
        if (!text) throw new ArgsError("Give the note's words with --text");
        const color = (flag(args, "color") ?? NOTE_RED).replace(/^#/, "");
        if (!/^[0-9a-f]{6}$/i.test(color)) throw new ArgsError("--color takes a six-digit hex code, like d32f2f");
        const devices = deviceRefWords(doc, refs).map((ref) => findDeviceRef(doc, ref));
        const off = devices.filter((d) => d.placement.kind !== "placed");
        if (off.length) throw new Error(`${off.map((d) => d.name).join(", ")} ${off.length === 1 ? "is" : "are"} on the Schedule only. Place ${off.length === 1 ? "it" : "them"} on a plan first, or keep the note in --description.`);
        const placed = devices as Placed[];
        const sheets = [...new Set(placed.map((d) => d.placement.sheetId))];
        if (sheets.length > 1) throw new Error("A note's Devices must be on one Sheet. Give each Sheet its own note.");
        const sheet = findSheetRef(doc, sheets[0]!);
        const frame = viewportBoxInches(sheet);
        const at = flag(args, "at") !== undefined ? parsePairArg(args, "at", "the box's middle, like 12,4") : null;
        return noteActions(sheet.id, placed, text, color, at, frame);
      }, "Add a plan note"),
  },
];
