import type { DiagramHost, DiagramNode } from "../document/system-page/diagram-model.ts";
import { buildDiagramModel } from "../document/system-page/diagram-model.ts";
import { drawingNumber } from "../document/sheet.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { editHost } from "./edit-spec.ts";
import { openClosetsPane } from "./riser-trace.ts";
import { systemDiagramOnDesk } from "./system-diagram-sheet-view.ts";

/**
 * A double-click on the System Diagram opens what sets the thing under the pointer, or says where it comes from
 * (the one double-click rule of every page Plot draws, page-go.ts). The page is drawn from the job, so nothing on
 * it is typed here: a group of Devices opens their plan with them picked; the LAN opens the Closets panel, where
 * the switches stand; the WAN, the legend and a tie say what Plot read them from.
 */

/** `open` shows `say` itself when the thing it opens has a message line of its own (a pick on a plan). */
type Opened = { readonly say: string; readonly open?: () => void; readonly said?: true };

function nodeOf(nodes: readonly DiagramNode[], key: string): DiagramNode | undefined {
  for (const node of nodes) {
    if (node.key === key) return node;
    const child = nodeOf(node.children, key);
    if (child) return child;
  }
  return undefined;
}

const openSheetTab = (sheetId: string): void => {
  document.querySelector<HTMLElement>(`[data-sheet-tabs] [data-open-sheet="${CSS.escape(sheetId)}"], [data-open-sheet="${CSS.escape(sheetId)}"]`)?.click();
};

/** What a double-click on one group of the diagram does. Exported for the test. */
type Placed = { readonly id: string; readonly name: string; readonly placement: { readonly kind: string; readonly sheetId?: string } };

export function diagramOpenFor(host: DiagramHost, group: string): Opened | null {
  const model = buildDiagramModel(host);
  const devices = host.devices as unknown as readonly Placed[];
  if (group === "legend") return { say: "Plot draws this legend from the kinds of line on the page." };
  if (group === "wan" || group === "firewall" || group === "cell") {
    const cloud = model.cloud.join(", ");
    return { say: group === "cell" ? `Plot draws the cell network because a Device reaches ${cloud || "its cloud"} by cell. Set that on the Device.` : `Plot draws the WAN and the firewall because the job's products report to ${cloud || "a cloud service"}.` };
  }
  if (group === "lan") {
    return {
      say: model.byOthers ? "The owner's switches carry the LAN. Closets and what is inside them are in the Closets panel." : "Plot counts the LAN's switches from the job. Closets and what is inside them are in the Closets panel.",
      open: openClosetsPane,
    };
  }
  const tie = model.ties.find((item) => item.key === group);
  if (tie) return { say: `Plot draws "${tie.title}" because a Typical in this job lands a cable there. Change the Typical to change it.` };
  const node = nodeOf([...model.above, ...model.below, ...model.apart], group);
  if (!node) return null;
  const mine = devices.filter((device) => node.deviceIds.includes(device.id));
  const placed = mine.filter((device) => device.placement.kind === "placed" && device.placement.sheetId);
  if (placed.length === 0) {
    return { say: mine.length > 0 ? `${node.name}: ${mine.length === 1 ? mine[0]!.name + " is" : `${mine.length} Devices are`} not on a plan yet.` : `Plot draws ${node.name} because a Typical in this job lands a cable there.` };
  }
  // The plan that holds most of them, with those picked: the Devices are what set the group.
  const count = new Map<string, number>();
  for (const device of placed) count.set(device.placement.sheetId!, (count.get(device.placement.sheetId!) ?? 0) + 1);
  const sheetId = [...count.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  const ids = placed.filter((device) => device.placement.sheetId === sheetId).map((device) => device.id);
  const rest = mine.length - ids.length;
  const say = `${node.name}: ${ids.length === 1 ? placed.find((device) => device.id === ids[0])!.name : `${ids.length} Devices`} on ${drawingNumber(sheetId)}${rest > 0 ? `, ${rest} more on other Sheets` : ""}`;
  return {
    say,
    said: true,
    open: () => {
      openSheetTab(sheetId);
      panelAction.peek()?.({ type: "selectItems", sheetId, items: ids.map((id) => ({ kind: "device" as const, id })) }, say);
    },
  };
}

/** The group under the pointer: the smallest drawn thing whose box holds the point (the page's own layers sit over the drawing). */
function groupAt(x: number, y: number): string | null {
  let best: { group: string; area: number } | null = null;
  for (const node of document.querySelectorAll<SVGGraphicsElement>("svg.system-diagram [data-diagram-group]")) {
    const box = node.getBoundingClientRect();
    // A thin line still takes a press a few pixels off it.
    const pad = Math.max(0, 4 - Math.min(box.width, box.height) / 2);
    if (x < box.left - pad || x > box.right + pad || y < box.top - pad || y > box.bottom + pad) continue;
    const area = Math.max(box.width, 1) * Math.max(box.height, 1);
    if (!best || area < best.area) best = { group: node.dataset.diagramGroup ?? "", area };
  }
  return best?.group ?? null;
}

export function bindSystemDiagramOpen(): void {
  document.addEventListener(
    "dblclick",
    (event) => {
      const on = systemDiagramOnDesk();
      if (!on || !(event.target instanceof Element) || !event.target.closest("[data-desk]")) return;
      if (document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId !== on.sheet.id || !document.querySelector("svg.system-diagram")) return;
      const group = groupAt(event.clientX, event.clientY);
      const opened = group ? diagramOpenFor(on.document as never, group) : null;
      if (!opened) return;
      event.preventDefault();
      // It opens a plan or a pane, or says where the thing comes from, and no more: the desk does not also go into
      // the Viewport (desk.ts, the integrator's check of v298). A double-click on bare paper still does.
      event.stopPropagation();
      opened.open?.();
      if (!opened.said) editHost.peek()?.say(opened.say);
    },
    true,
  );
}
