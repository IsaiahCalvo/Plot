import { acrossOf, columnsThatFit } from "./diagram-layout.ts";
import type { DiagramModel, DiagramNode, DiagramTie } from "./diagram-model.ts";

/**
 * A job with more systems than the bar has columns for runs on to a second page, as SEC-D01's own set does
 * (KAL-1016: a job with every system drew its bar off the sheet, and half the systems with it). Groups keep
 * their order, two groups a tie joins stay on one page, and the pages carry about the same number of columns.
 */

/** Nodes that must stand together: each run of nodes that ties reach across. */
function together(nodes: readonly DiagramNode[], ties: readonly DiagramTie[]): DiagramNode[][] {
  const at = new Map(nodes.map((node, index) => [node.key, index] as const));
  const reach = nodes.map((_, index) => index);
  for (const tie of ties) {
    const [a, b] = [at.get(tie.from), at.get(tie.to)];
    if (a === undefined || b === undefined) continue;
    const low = Math.min(a, b);
    reach[low] = Math.max(reach[low]!, a, b);
  }
  const out: DiagramNode[][] = [];
  let end = -1;
  nodes.forEach((node, index) => {
    if (index > end) out.push([]);
    end = Math.max(end, reach[index]!);
    out.at(-1)!.push(node);
  });
  return out;
}

type Page = { above: DiagramNode[]; below: DiagramNode[][]; apart: DiagramNode[] };

const newPage = (): Page => ({ above: [], below: [], apart: [] });

function pageModel(model: DiagramModel, page: Page, first: boolean): DiagramModel {
  const below = page.below.flat();
  const keys = new Set([...page.above, ...below, ...page.apart].map((node) => node.key));
  return {
    ...model,
    above: page.above,
    below,
    apart: page.apart,
    ties: model.ties.filter((tie) => keys.has(tie.from) && keys.has(tie.to)),
    // The cloud and the firewall stand at the head of the bar, on the first page.
    ...(first || model.cellular ? {} : { cloud: [], lanLabel: `${model.lanLabel}, Continued` }),
  };
}

function deal(model: DiagramModel, columns: (page: DiagramModel) => number): DiagramModel[] {
  const pages: Page[] = [newPage()];
  /** Whether page `at` still holds its columns with these added. The first page has less room: the WAN stands on it. */
  const fits = (at: number, more: Partial<Page>): boolean => {
    const drawn = pageModel(model, { ...pages[at]!, ...more }, at === 0);
    return acrossOf(drawn).columns <= columns(drawn);
  };
  for (const node of model.above) {
    let page = pages.at(-1)!;
    if (page.above.length > 0 && !fits(pages.length - 1, { above: [...page.above, node] })) pages.push((page = newPage()));
    page.above.push(node);
  }
  let on = 0;
  const next = (): Page => pages[(on += 1)] ?? (pages.push(newPage()), pages[on]!);
  for (const group of together(model.below, model.ties)) {
    let page = pages[on]!;
    if (page.below.length > 0 && !fits(on, { below: [...page.below, group] })) page = next();
    page.below.push(group);
  }
  for (const node of model.apart) {
    let page = pages[on]!;
    if (!fits(on, { apart: [...page.apart, node] }) && (page.below.length > 1 || page.apart.length > 0)) {
      // The bar is never drawn with nothing on it: the last group on it comes along.
      const moved = page.below.length > 1 ? page.below.pop()! : null;
      page = next();
      if (moved) page.below.push(moved);
    }
    page.apart.push(node);
  }
  return pages.map((page, index) => pageModel(model, page, index === 0));
}

/** The diagram's pages for a Viewport this size: one, as it was, whenever the bar holds every group. */
export function diagramPages(model: DiagramModel, viewW: number, viewH: number): DiagramModel[] {
  const room = (page: DiagramModel): number => columnsThatFit(page, viewW, viewH);
  if (acrossOf(model).columns <= room(model)) return [model];
  let pages = deal(model, room);
  // The same number of pages with fewer columns on the fullest one: no last page with one group on it.
  for (let less = 1; less < 12; less += 1) {
    const evener = deal(model, (page) => room(page) - less);
    if (evener.length > pages.length || evener.some((page) => acrossOf(page).columns > room(page))) break;
    pages = evener;
  }
  return pages;
}
