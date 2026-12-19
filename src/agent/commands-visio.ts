import { readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { applyAction, type PlotAction } from "../document/model.ts";
import { allSheets } from "../document/sheet.ts";
import { encodeUnderlayBytes } from "../document/underlay.ts";
import { visioPagePdf, visioPageSize } from "../document/visio-page-import.ts";
import { readVisio } from "../document/visio-read.ts";
import { visioStencilArt, visioStencilBlocks } from "../document/visio-stencil-import.ts";
import { arg, ArgsError, flags, words } from "./args.ts";
import { write, type Command } from "./command-types.ts";
import { findSheetRef } from "./refs.ts";

export const VISIO_COMMANDS: readonly Command[] = [
  {
    name: "visio inspect",
    usage: "plot visio inspect <file.vssx|file.vsx|file.vsdx>",
    summary: "List Visio stencil masters or drawing pages.",
    run: (ctx, args) => {
      const file = resolve(ctx.root, arg(args, 0, "the Visio file"));
      const { masters, pages } = readVisio(readFileSync(file), file);
      return {
        masters: masters.map((master) => {
          const art = visioStencilArt(master);
          return { id: master.id, name: master.name, paths: art?.paths.length ?? 0, ports: art?.ports.length ?? 0 };
        }),
        pages: pages.map((page, index) => ({ page: index + 1, name: page.name, ...visioPageSize(page) })),
      };
    },
  },
  {
    name: "visio import-stencil",
    usage: "plot visio import-stencil <job> <file.vssx|file.vsx> [--master <name|id>...] [--category <cat>]",
    summary: "Copy Visio stencil masters and their ports into reusable job blocks.",
    run: (ctx, args) => {
      const file = resolve(ctx.root, arg(args, 1, "the Visio stencil"));
      return write(ctx, args, (doc) => visioStencilBlocks(readFileSync(file), file, flags(args, "master"),
        words(args, "category", "a stencil category"), doc.stencil.blocks.map((block) => block.name)), "Import Visio stencil");
    },
  },
  {
    name: "visio import-plan",
    usage: "plot visio import-plan <job> <file.vsdx> [--page <n|all>] [--sheet <B01>]",
    summary: "Place Visio drawing pages as vector PDF floor plans.",
    run: async (ctx, args) => {
      const file = resolve(ctx.root, arg(args, 1, "the Visio drawing"));
      const { pages, masters } = readVisio(readFileSync(file), file);
      if (!pages.length) throw new ArgsError("Give a .vsdx drawing with at least one page.");
      const pick = words(args, "page", "a page number or all") ?? "1";
      const number = Number(pick);
      const selected = pick === "all" ? pages : Number.isInteger(number) && number > 0 && number <= pages.length ? [pages[number - 1]!] : [];
      if (!selected.length) throw new ArgsError(`Pick a page from 1 to ${pages.length}, or all.`);
      const ref = words(args, "sheet", "a plan sheet, like B01");
      if (ref && selected.length > 1) throw new ArgsError("Choose one page to place on an existing sheet, or omit --sheet to make new sheets.");
      const converted: Array<{ name: string } & Awaited<ReturnType<typeof visioPagePdf>>> = [];
      for (const page of selected) converted.push({ name: page.name, ...await visioPagePdf(page, masters) });
      return write(ctx, args, (doc) => {
        const actions: PlotAction[] = [];
        let current = doc;
        for (const page of converted) {
          let sheet = ref && findSheetRef(current, ref);
          if (sheet && sheet.kind !== "plan") throw new ArgsError("Choose a floor plan sheet.");
          if (!sheet) {
            const had = new Set(allSheets(current).map((entry) => entry.id));
            const create = { type: "createSheet", section: "B", name: page.name } as const;
            current = applyAction({ document: current, action: create });
            sheet = allSheets(current).find((entry) => !had.has(entry.id));
            if (!sheet) throw new ArgsError("Plot could not create a floor plan sheet.");
            actions.push(create);
          }
          actions.push({
            type: "placeUnderlay", sheetId: sheet.id, fileName: `${basename(file)} - ${page.name}.pdf`,
            mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(page.bytes),
            sourceWidth: page.width, sourceHeight: page.height, page: 1, pageCount: 1,
          });
        }
        return actions;
      }, "Import Visio plans");
    },
  },
];
