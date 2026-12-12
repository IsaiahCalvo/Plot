import type { Device, Stencil } from "../device.ts";
import { deviceField, findBlock } from "../device.ts";
import { blockWord } from "../block-words.ts";
import { floorText } from "../floor-label.ts";
import type { FrontItem } from "../front-layout-kit.ts";
import { refreshPage, type PageWant } from "../recipes/generated.ts";
import { reconcilePages } from "../recipes/reconcile.ts";
import { drawingNumber, emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet, type TitleBlock } from "../sheet.ts";
import { EDC_ARCH_D_TEMPLATE } from "../template.ts";
import { photoCells, photoPageItems, PHOTOS_PER_PAGE, type PhotoCard, type PhotoCell } from "./photo-layout.ts";
import { livePhotos, type DevicePhoto } from "./photos.ts";

/**
 * The photo pages draw themselves from the job's Device photos (photos.ts),
 * as the detail Sheets draw from its Typicals: Section P, eight photos to a
 * Sheet, in Sheet and tag order, a new Sheet when one is full, and none at all
 * while the job holds no photo. Plot owns the drawing; the title block is his.
 */

export const PHOTO_SECTION = "P";
export const PHOTO_SECTION_TITLE = "Photos";
export const PHOTO_RECIPE = "photos";
export const PHOTO_TITLE = "Block Photos";

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };
export type PhotoHost = {
  readonly sections: readonly SectionLike[];
  readonly devices: readonly Device[];
  readonly stencil: Stencil;
  readonly photos?: readonly DevicePhoto[];
};
export type PhotoSheetHost = PhotoHost & { readonly project: { readonly name: string } };

export function isPhotoSheet(sheet: Pick<Sheet, "kind">): boolean {
  return sheet.kind === "photos";
}

function cardOf(host: PhotoHost, photo: DevicePhoto, device: Device): PhotoCard {
  const block = findBlock(host.stencil, device.blockId);
  const model = deviceField(device, "model").trim();
  const place = deviceField(device, "location").trim() || device.description.trim();
  const sheet = device.placement.kind === "placed" ? drawingNumber(device.placement.sheetId) : "";
  return {
    deviceId: device.id,
    tag: device.name,
    what: [block ? blockName(host, block) : "", model && model !== block?.name ? model : ""].filter(Boolean).join(", "),
    where: [sheet, floorText(device.buildingFloor), place].filter(Boolean).join(" · "),
    note: photo.note,
    image: photo.image,
    ...(photo.turn ? { turn: photo.turn } : {}),
  };
}

/** "Card reader (CR)": the Block's words then its code, once when they are the same (the panel's Block field). */
function blockName(host: PhotoHost, block: { readonly name: string; readonly seriesId: string }): string {
  const words = blockWord(block as never, host.stencil.series.find((item) => item.id === block.seriesId)?.name ?? "");
  return words === block.name ? words : `${words} (${block.name})`;
}

let last: { key: readonly unknown[]; pages: PhotoCard[][] } | null = null;

/** The job's photos cut into pages, kept while the photos, Devices and Blocks stand still. */
export function photoPages(host: PhotoHost): PhotoCard[][] {
  const key = [host.photos, host.devices, host.stencil];
  if (last && last.key.every((item, index) => item === key[index])) return last.pages;
  const cards = livePhotos(host).map(({ photo, device }) => cardOf(host, photo, device));
  const pages: PhotoCard[][] = [];
  for (let at = 0; at < cards.length; at += PHOTOS_PER_PAGE) pages.push(cards.slice(at, at + PHOTOS_PER_PAGE));
  last = { key, pages };
  return pages;
}

export function photoWants(host: PhotoHost): PageWant[] {
  const pages = photoPages(host);
  return pages.map((_, index) => ({ recipe: PHOTO_RECIPE, key: `photos:${index + 1}`, title: pages.length > 1 ? `${PHOTO_TITLE} ${index + 1} of ${pages.length}` : PHOTO_TITLE }));
}

function makePhotoSheet(id: string, title: string, projectName: string, titleFrom?: TitleBlock): Sheet {
  return {
    id,
    name: title,
    kind: "photos",
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    titleBlock: withSetWideTitle(emptyTitleBlock({ projectName, drawingTitle: title, template: EDC_ARCH_D_TEMPLATE }), titleFrom),
    viewport: emptyViewport(),
    buildingFloor: 1,
    notes: null,
    sheetTable: null,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
  };
}

/** The Sections with Section P's photo Sheets added, refreshed or dropped; the same array when nothing changed. */
export function withPhotoSheets<S extends SectionLike>(host: Omit<PhotoSheetHost, "sections"> & { readonly sections: readonly S[] }): readonly S[] {
  const section = host.sections.find((item) => item.letter === PHOTO_SECTION);
  if (!section) return host.sections;
  const wants = photoWants(host);
  if (wants.length === 0 && !section.sheets.some(isPhotoSheet)) return host.sections;
  const titleFrom = titleSourceSheet(host)?.titleBlock;
  const sheets = reconcilePages(section, {
    wants,
    owns: isPhotoSheet,
    make: (want, id, existing) => (existing ? refreshPage(existing, id, want) : { ...makePhotoSheet(id, want.title, host.project.name, titleFrom), generated: want }),
  });
  if (!sheets && (section.title || wants.length === 0)) return host.sections;
  // The Section takes its name with its first page, as G and H do.
  return host.sections.map((item) => (item === section ? ({ ...item, ...(item.title ? {} : { title: PHOTO_SECTION_TITLE }), sheets: sheets ?? item.sheets } as S) : item));
}

/** Which of the job's photo pages a Sheet is: its mark's number, else its place among the Section's photo Sheets. */
export function photoPageIndex(host: Pick<PhotoHost, "sections">, sheet: Sheet): number {
  const marked = /^photos:(\d+)$/.exec(sheet.generated?.key ?? "");
  if (marked) return Number(marked[1]) - 1;
  const mine = host.sections.flatMap((section) => section.sheets).filter(isPhotoSheet);
  return Math.max(0, mine.findIndex((item) => item.id === sheet.id));
}

export function photoCardsOnSheet(host: PhotoHost, sheet: Sheet): readonly PhotoCard[] {
  return isPhotoSheet(sheet) ? (photoPages(host)[photoPageIndex(host, sheet)] ?? []) : [];
}

const cache = new WeakMap<Sheet, { key: readonly unknown[]; items: FrontItem[] }>();

/** The items a photo Sheet draws, for the desk and the Issue alike. */
export function photoItemsForSheet(host: PhotoHost, sheet: Sheet): FrontItem[] {
  if (!isPhotoSheet(sheet)) return [];
  const cards = photoCardsOnSheet(host, sheet);
  const total = photoPages(host).reduce((sum, page) => sum + page.length, 0);
  const box = viewportBoxInches(sheet);
  const key = [cards, box.w, box.h, total];
  const hit = cache.get(sheet);
  if (hit && hit.key.every((item, index) => item === key[index])) return hit.items;
  const items = photoPageItems(cards, box.w, box.h, total);
  cache.set(sheet, { key, items });
  return items;
}

/** Each photo's box on a Sheet, so a double-click finds its Device. */
export function photoCellsOnSheet(host: PhotoHost, sheet: Sheet): PhotoCell[] {
  const box = viewportBoxInches(sheet);
  return photoCells(photoCardsOnSheet(host, sheet), box.w, box.h, photoPages(host).reduce((sum, page) => sum + page.length, 0));
}
