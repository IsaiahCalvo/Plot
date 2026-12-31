import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { artToShare } from "../document/typical-gen/art.ts";
import { vendorArtGeneration, vendorBundles } from "../document/typical-gen/symbols/products/vendor.ts";
import { jobPatch, type SlimDocument } from "./set-picture-job.ts";
import type { SetPictureAnswer, SetPictureAsk } from "./set-picture-worker.ts";

/**
 * One Page's picture from any job as it prints, drawn by the whole set view's worker, for Home's rows and Preview. Drawn in the
 * window each one held it still for 150 ms, and pdf.js put the picture's fonts in the page, so the browser laid the
 * whole of Home out again for every file (KAL-1016).
 */

/** The worker stops after this long with nothing to draw. */
const IDLE_MS = 20_000;
/** A worker that says nothing for this long is taken for broken. */
const LOST_MS = 60_000;

type Hand = { readonly worker: Worker; serial: number; art: number; before: SlimDocument | null; readonly waits: Map<number, (answer: SetPictureAnswer | null) => void> };
let hand: Hand | null = null;
let works = typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined";
let nextId = 1;
let idle = 0;

function stop(): void {
  const was = hand;
  hand = null;
  was?.worker.terminate();
  for (const answer of was?.waits.values() ?? []) answer(null);
}

function hire(): Hand {
  const worker = new Worker(new URL("./set-picture-worker.ts", import.meta.url), { type: "module", name: "home-pictures" });
  const made: Hand = { worker, serial: 0, art: -1, before: null, waits: new Map() };
  worker.addEventListener("message", (event: MessageEvent<SetPictureAnswer>) => {
    made.waits.get(event.data?.id)?.(event.data);
  });
  worker.addEventListener("error", () => {
    works = false;
    if (hand === made) stop();
  });
  return made;
}

/** Only the Page asked for keeps its plan: the other plans are most of a job's weight. */
function withOnePlan(document: PlotDocument, sheetId: string): SlimDocument {
  const bare = (sheet: Sheet): Sheet => {
    const { underlay } = sheet.viewport;
    if (sheet.id === sheetId || !underlay) return sheet;
    return { ...sheet, viewport: { ...sheet.viewport, underlay: { ...underlay, source: { ...underlay.source, bytesBase64: "" } } } } as Sheet;
  };
  return { ...document, sections: document.sections.map((section) => ({ ...section, sheets: section.sheets.map(bare) })) } as unknown as SlimDocument;
}

/** Null when this browser has no such worker, or it could not draw this one: the caller draws it in the window. */
export async function pagePictureOff(document: PlotDocument, sheetId: string, side: number): Promise<Blob | null> {
  if (!works) return null;
  window.clearTimeout(idle);
  try {
    const at = (hand ??= hire());
    const post = (ask: SetPictureAsk): void => at.worker.postMessage(ask);
    const art = vendorArtGeneration();
    if (at.art !== art) {
      if (at.art === -1) {
        for (const piece of artToShare()) {
          post({ kind: "art-piece", piece });
          // Room for a press between two pieces.
          await new Promise((next) => window.setTimeout(next));
        }
      }
      at.art = art;
      post({ kind: "art", makers: vendorBundles() });
    }
    // It broke while the art went over: nobody is left to answer.
    if (hand !== at) return null;
    const slim = withOnePlan(document, sheetId);
    const id = nextId++;
    post({ kind: "job", serial: ++at.serial, patch: jobPatch(at.before, slim), plans: new Map() });
    at.before = slim;
    const answer = await new Promise<SetPictureAnswer | null>((done) => {
      const lost = window.setTimeout(() => {
        works = false;
        stop();
      }, LOST_MS);
      at.waits.set(id, (said) => {
        window.clearTimeout(lost);
        at.waits.delete(id);
        done(said);
      });
      post({ kind: "print", id, sheetId, side });
    });
    return answer?.file ?? null;
  } finally {
    idle = window.setTimeout(stop, IDLE_MS);
  }
}
