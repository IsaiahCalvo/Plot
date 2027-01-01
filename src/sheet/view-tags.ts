import type { PlotDocument } from "../document/model.ts";
import { devicesInView, sheetSeenBy } from "../document/print-enlarged.ts";
import { paperTagsFor } from "../document/print-devices.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { sheetViewports, type PlotViewport } from "../document/viewports.ts";
import { renderDeviceLayerHtml } from "./device-layer.ts";
import { deskFades, viewFades, withDeskFades } from "../document/layer-fade.ts";
import { layoutDeviceTags } from "./device-tags.ts";

/**
 * An added view's Devices on the desk as the Issue prints them (print-enlarged.ts
 * drawEnlargedPlans): each symbol at paper size where the view shows it, with its
 * full tag bubble laid out among the view's own Devices only. The desk used to
 * draw a small symbol and its name there, so River Edge's enlarged lobby showed
 * tiny marks on screen and full bubbles in the PDF (shared gap S15-17).
 */

type ViewJob = { readonly document: PlotDocument; readonly sheet: Sheet };

const memo = new WeakMap<PlotDocument, Map<string, ViewJob>>();

/** The job as the view's print sees it: its Devices moved to their paper spots, the Sheet with no Shapes or Pathways. */
export function viewJob(document: PlotDocument, sheet: Sheet, vp: PlotViewport): ViewJob {
  let byView = memo.get(document);
  if (!byView) memo.set(document, (byView = new Map()));
  const key = `${sheet.id}|${vp.id}`;
  return buildViewJob(document, sheet, vp, byView, key);
}

function buildViewJob(document: PlotDocument, sheet: Sheet, vp: PlotViewport, cache?: Map<string, ViewJob>, key = ""): ViewJob {
  const kept = cache?.get(key);
  if (kept && kept.sheet.id === sheet.id) return kept;
  const seen = { ...sheetSeenBy(sheet, vp), shapes: [], pathways: [] } as Sheet;
  const job: ViewJob = {
    sheet: seen,
    document: {
      ...document,
      devices: devicesInView(document.devices, sheet, vp),
      sections: document.sections.map((section) => (section.sheets.some((item) => item.id === sheet.id) ? { ...section, sheets: section.sheets.map((item) => (item.id === sheet.id ? seen : item)) } : section)),
    },
  };
  cache?.set(key, job);
  return job;
}

/** The view's Devices as a still layer, set at the main Viewport's corner so their paper spots line up; the frame clips them. */
export function viewDevicesHtml(document: PlotDocument, sheet: Sheet, vp: PlotViewport, px: number): string {
  return viewDeviceMarkup(viewJob(document, sheet, vp), sheet, vp, px);
}

function viewDeviceMarkup(job: ViewJob, sheet: Sheet, vp: PlotViewport, px: number): string {
  if (job.document.devices.length === 0) return "";
  const view = viewportBoxInches(sheet);
  // This view's own Layer opacities (Rayon's view overrides) over the plan's, for this picture only.
  const layer = withDeskFades(viewFades(deskFades(), vp.layerOpacity), () => renderDeviceLayerHtml({ document: job.document, sheetId: sheet.id, selectedDeviceId: null, pxPerIn: px, still: true }))
    .replace(/\sdata-device-layer\b/g, "")
    .replace(/\sdata-device-id="/g, ' data-tag-for="');
  return `<div class="enlarged-plan-tags" data-view-tags="${vp.id.replaceAll('"', "&quot;")}" aria-hidden="true" style="left:${(view.x - vp.frame.xIn) * px}px;top:${(view.y - vp.frame.yIn) * px}px">${layer}</div>`;
}

/** Lay out every view's tags with the view's own paper layout. */
export function layoutViewTags(root: ParentNode, document: PlotDocument, sheet: Sheet): void {
  const holders = root.querySelectorAll<HTMLElement>("[data-view-tags]");
  if (holders.length === 0) return;
  const views = new Map(sheetViewports(sheet).map((vp) => [vp.id, vp] as const));
  for (const holder of holders) {
    const vp = views.get(holder.dataset.viewTags ?? "");
    if (!vp) continue;
    const job = viewJob(document, sheet, vp);
    layoutDeviceTags(holder, paperTagsFor(job.document, job.sheet));
  }
}


export function previewViewDevices(container: HTMLElement, document: PlotDocument, sheet: Sheet, vp: PlotViewport, px: number): void {
  const job = buildViewJob(document, sheet, vp);
  container.innerHTML = viewDeviceMarkup(job, sheet, vp, px);
  const holder = container.querySelector<HTMLElement>("[data-view-tags]");
  if (!holder) return;
  layoutDeviceTags(holder, paperTagsFor(job.document, job.sheet), false, undefined, true);
}
