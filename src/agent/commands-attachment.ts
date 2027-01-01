import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { attachmentsOf, frontOf, type Attachment, type AttachmentFile } from "../document/front-matter.ts";
import { readAttachmentFile } from "../document/print-attachments.ts";
import type { TypicalImage } from "../document/typicals.ts";
import { photoOf } from "../document/photo-page/photos.ts";
import { imageSize } from "./commands-plan.ts";
import { findDeviceRef } from "./refs.ts";
import { ArgsError, arg, flag, type Args } from "./args.ts";
import { AgentError } from "./session.ts";
import { write, type Command } from "./command-types.ts";

/**
 * `plot front attachment add|edit|delete` (slice 19): an outside document on
 * the Drawing List as an Attached row, off the Sheet count, with no title
 * block. `--file` attaches its PDF, which a whole-set Issue prints at the end.
 */

export function attachmentView(document: PlotDocument) {
  // `savedAs`: the PDF's own file beside the .plt; `missing`: the job names it but the folder lost it.
  return attachmentsOf(frontOf(document)).map((item, index) => ({
    row: index + 1,
    title: item.title,
    ...(item.file ? { file: item.file.name, pages: item.file.pages, ...(item.file.fileName ? { savedAs: item.file.fileName } : {}), ...(item.file.bytesBase64 ? {} : { missing: true }) } : {}),
  }));
}

async function fileOf(args: Args): Promise<AttachmentFile | null | undefined> {
  const given = flag(args, "file");
  if (given === undefined) return undefined;
  // --file "" takes the PDF off the row and keeps the row.
  if (given === "true" || !given.trim()) return null;
  const file = path.resolve(given);
  if (!existsSync(file)) throw new ArgsError(`There is no file at ${file}`);
  const read = await readAttachmentFile(path.basename(file), new Uint8Array(readFileSync(file)));
  if (typeof read === "string") throw new AgentError(read);
  return read;
}

function rowOf(list: readonly Attachment[], args: Args): number {
  const raw = arg(args, 1, "the row number, like 1");
  const n = Number(raw);
  if (list.length === 0) throw new AgentError("The Drawing List has no attachments yet. Add one with plot front attachment add.");
  if (!Number.isInteger(n) || n < 1 || n > list.length) throw new ArgsError(`Give a row from 1 to ${list.length}, not "${raw}"`);
  return n - 1;
}

const step = (index: number, attachment: Attachment | null): PlotAction => ({ type: "editFront", edit: { field: "attachment", index, attachment } });

/** The cover's picture from a PNG or JPEG file (Calvary gap 15). */
export function pictureOf(file: string): TypicalImage {
  const full = path.resolve(file);
  if (!existsSync(full)) throw new ArgsError(`There is no file at ${full}`);
  const bytes = new Uint8Array(readFileSync(full));
  const size = imageSize(bytes);
  const mimeType = bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : bytes[0] === 0xff && bytes[1] === 0xd8 ? "image/jpeg" : null;
  if (!size || !mimeType) throw new ArgsError(`${path.basename(full)} is not a PNG or JPEG picture`);
  return { kind: "image", mimeType, bytesBase64: Buffer.from(bytes).toString("base64"), widthPx: size.width, heightPx: size.height, source: path.basename(full) };
}

/** --rotate 90|180|270|0: how far a photo turns clockwise; undefined when not given. */
function turnOf(args: Args): number | undefined {
  const raw = flag(args, "rotate");
  if (raw === undefined) return undefined;
  const n = Number(raw);
  if (![0, 90, 180, 270].includes(n)) throw new ArgsError(`Give --rotate 90, 180 or 270 (degrees clockwise), or 0 to undo it, not "${raw}"`);
  return n;
}

export const ATTACHMENT_COMMANDS: Command[] = [
  {
    name: "front cover-picture",
    usage: "plot front cover-picture <job> --file /full/path/aerial.png | --remove",
    summary: "Put a picture (PNG or JPEG, like the campus aerial key) on the cover under the title stack, fitted to the space above the cover's Notes. --remove takes it off.",
    run: async (ctx, args) => {
      if (flag(args, "remove") !== undefined) {
        return write(ctx, args, () => [{ type: "editFront", edit: { field: "coverPicture", picture: null } }], "Remove cover picture");
      }
      const file = flag(args, "file");
      if (file === undefined || file === "true" || !file.trim()) throw new ArgsError("Give --file /full/path/aerial.png, or --remove");
      const picture = pictureOf(file);
      return write(ctx, args, () => [{ type: "editFront", edit: { field: "coverPicture", picture } }], "Set cover picture");
    },
  },
  {
    name: "device photo",
    usage: 'plot device photo <job> <device> (--file /full/path/photo.jpg [--note "Mount left of the conduit"] [--rotate 90] | --note "words" | --rotate 90|180|270|0 | --remove)',
    summary: "Put a site photo (JPEG or PNG) on a Device, with a note on what to watch for there. One photo per Device. Plot lays the photos out on Device Photos Sheets in Section P, eight to a Sheet, in Sheet and tag order. --note alone changes the note; --rotate turns a photo that prints on its side (90, 180 or 270 degrees clockwise from the file; 0 prints it as the file stores it); --remove takes the photo off.",
    run: async (ctx, args) => {
      const ref = arg(args, 1, "the Device's tag, like C-1-04");
      const note = flag(args, "note");
      const words = note === undefined || note === "true" ? undefined : note;
      const turn = turnOf(args);
      if (flag(args, "remove") !== undefined) {
        return write(ctx, args, (doc) => [{ type: "setDevicePhoto", deviceId: findDeviceRef(doc, ref).id, image: null }], "Remove Device photo");
      }
      const file = flag(args, "file");
      if (file === undefined || file === "true" || !file.trim()) {
        if (turn !== undefined) {
          return write(ctx, args, (doc) => {
            const device = findDeviceRef(doc, ref);
            const had = photoOf(doc, device.id);
            if (!had) throw new AgentError(`${device.name} has no photo to turn. Add one with --file.`);
            const { kind: _kind, ...image } = had.image;
            return [{ type: "setDevicePhoto", deviceId: device.id, image, turn, ...(words === undefined ? {} : { note: words }) }];
          }, "Turn Device photo");
        }
        if (words === undefined) throw new ArgsError('Give --file /full/path/photo.jpg, --note "words", --rotate 90, or --remove');
        return write(ctx, args, (doc) => [{ type: "setDevicePhotoNote", deviceId: findDeviceRef(doc, ref).id, note: words }], "Set photo note");
      }
      const { kind: _kind, ...image } = pictureOf(file);
      return write(ctx, args, (doc) => [{ type: "setDevicePhoto", deviceId: findDeviceRef(doc, ref).id, image, turn: turn ?? 0, ...(words === undefined ? {} : { note: words }) }], "Set Device photo");
    },
  },
  {
    name: "front attachment add",
    usage: 'plot front attachment add <job> --title "Manufacturer cut sheets" [--file /full/path/cut-sheets.pdf]',
    summary: "List an outside document on the Drawing List as an Attached row. It has no title block and stays off the Sheet count. With --file, its PDF prints at the end of a whole-set Issue.",
    run: async (ctx, args) => {
      const title = flag(args, "title");
      if (title === undefined || title === "true" || !title.trim()) throw new ArgsError('Give --title "Manufacturer cut sheets"');
      const file = await fileOf(args);
      // The reply names the new row's number, which edit and delete take (UI audit 12, Left 4).
      let row = 0;
      const result = write(ctx, args, (doc) => {
        row = attachmentsOf(frontOf(doc)).length + 1;
        return [step(row - 1, { title, ...(file ? { file } : {}) })];
      }, `Add Attached row: ${title}`);
      return { ...result, row, message: `Added "${title}" as Attached row ${row}. Change it with plot front attachment edit <job> ${row}, or take it off with plot front attachment delete <job> ${row}.` };
    },
  },
  {
    name: "front attachment edit",
    usage: 'plot front attachment edit <job> <row> [--title "Fire alarm narrative"] [--file /full/path/narrative.pdf | --file ""]',
    summary: 'Change an Attached row: its name, or its PDF. --file "" takes the PDF off and keeps the row.',
    run: async (ctx, args) => {
      const title = flag(args, "title");
      const file = await fileOf(args);
      if (title === undefined && file === undefined) throw new ArgsError('Say what to change: --title "words" or --file path.pdf');
      return write(ctx, args, (doc) => {
        const list = attachmentsOf(frontOf(doc));
        const index = rowOf(list, args);
        const was = list[index]!;
        const kept = file === undefined ? was.file : file ?? undefined;
        return [step(index, { title: title === undefined || title === "true" ? was.title : title, ...(kept ? { file: kept } : {}) })];
      });
    },
  },
  {
    name: "front attachment delete",
    usage: "plot front attachment delete <job> <row>",
    summary: "Take an Attached row off the Drawing List, with its PDF.",
    run: (ctx, args) => write(ctx, args, (doc) => [step(rowOf(attachmentsOf(frontOf(doc)), args), null)]),
  },
];
