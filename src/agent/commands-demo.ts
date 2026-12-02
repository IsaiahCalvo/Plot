import { closetLabelIn, riserCloset } from "../document/closets.ts";
import { demoItemsOf } from "../document/demo-items.ts";
import type { PlotDocument } from "../document/model.ts";
import { ArgsError, arg, flag, need } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import { findClosetRef } from "./refs.ts";

/**
 * `plot demo add|list|remove`: old head-end gear that comes off in a closet and has no Block on the plan (demo-items.ts):
 * the analog recorders, encoders and camera power supplies a replacement job takes out of each head-end room.
 */

/** The closets a ref names: one, or every room closet ("all": an outdoor box or a pole holds no head end). */
function closetsOf(document: PlotDocument, ref: string) {
  if (ref.trim().toLowerCase() !== "all") return [findClosetRef(document, ref)];
  const rooms = (document.closets ?? []).filter((closet) => !closet.kind || closet.kind === "room");
  if (rooms.length === 0) throw new ArgsError("The job has no closets yet. Add one with plot closet add.");
  return rooms;
}

function qtyOf(text: string | undefined): number {
  if (text === undefined) return 1;
  if (!/^\d{1,4}$/.test(text.trim()) || Number(text) < 1) throw new ArgsError(`--qty takes a whole number of 1 or more, not "${text}".`);
  return Number(text);
}

export const DEMO_COMMANDS: Command[] = [
  {
    name: "demo add",
    usage: 'plot demo add <job> <closet>|all --description "Analog video recorder" [--model "DVR-16"] [--qty 2]',
    summary:
      "Put old closet gear that has no Block on the Demolition List: an analog recorder, an encoder, a camera power supply. It prints after the Devices, at the closet, and labor counts it as a head-end removal. all adds it to every room closet. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const description = need(args, "description", 'what comes off, like --description "Analog video recorder"');
        const model = flag(args, "model") ?? "";
        const qty = qtyOf(flag(args, "qty"));
        const closets = closetsOf(doc, arg(args, 1, 'the closet, like MDF or "TR1, Warehouse", or all'));
        return [{ type: "addDemoItems", items: closets.map((closet) => ({ closetId: closet.id, description, model, qty })) }];
      }),
  },
  {
    name: "demo list",
    usage: "plot demo list <job>",
    summary: "The closet gear on the Demolition List (plot demo add), each with its id and closet.",
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        const closets = doc.closets ?? [];
        return {
          items: demoItemsOf(doc).map((item) => {
            const closet = closets.find((one) => one.id === item.closetId);
            return { id: item.id, closet: closet ? closetLabelIn(riserCloset(closet), closets) : "(closet gone)", description: item.description, model: item.model, qty: item.qty };
          }),
        };
      }),
  },
  {
    name: "demo remove",
    usage: "plot demo remove <job> <id>|all",
    summary: "Take closet gear off the Demolition List, by its id from plot demo list, or all of it. One undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const ref = arg(args, 1, "the item's id, like dm1, or all").trim();
        const items = demoItemsOf(doc);
        const ids = ref.toLowerCase() === "all" ? items.map((item) => item.id) : items.filter((item) => item.id === ref).map((item) => item.id);
        if (ids.length === 0) throw new ArgsError(items.length ? `No closet gear is "${ref}". plot demo list gives the ids.` : "The Demolition List has no closet gear.");
        return [{ type: "deleteDemoItems", ids }];
      }),
  },
];
