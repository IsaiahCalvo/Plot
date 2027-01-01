import { BLOCK_FILE_ACCEPT, BLOCK_IMAGE_ACCEPT } from "../shell/custom-block-import.ts";
import { blockWord } from "../document/block-words.ts";
import { categoryOfBlock, isIpBlock, unplacedDevices } from "../document/device.ts";
import { DEVICE_PLATE_PAD_IN, planNeedsCasing } from "../document/underlay-display.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { Block, Category, Device, DeviceDeleteMode, PlotDocument } from "../document/model.ts";
import { allSheets, viewportBoxInches } from "../document/sheet.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { clampViewportInches, clientRectOf, stencilDropTarget } from "./drop-hit.ts";
import { clientToViewportWorldInches, liveViewportCam } from "./viewport-camera.ts";
import { blockArtSvg } from "./block-art.ts";
import { icon } from "../shell/icons.ts";
import { applyLibraryFilter, libraryView, renderLibraryPaneHtml, stencilTabsHtml } from "./library-panel.ts";
import { paneTabsHtml } from "../shell/pane-families.ts";
import { bindLibrary } from "./library-bind.ts";
import { leaveSearch } from "./library-place.ts";
import { blockHaystack, hayMatches, queryWords, searchHost } from "./block-search.ts";
import { chromeState, leavingLeftPane } from "../shell/chrome-state.ts";
import { currentDocument } from "../shell/contracts.ts";
import { paneCloseHtml } from "../shell/pane-close.ts";
import { slot } from "../shell/paint-slots.ts";
import { foldContentHeight, foldShownHeight, foldTopScrolledAway, glideFoldRows } from "../shell/fold.ts";
import { motionMs } from "../shell/motion-time.ts";
import { muteFoldScroll } from "../shell/scroll-area.ts";
import { armTopHit, paintLibraryHits } from "./stencil-search.ts";
import { renderEquipmentStencilHtml } from "./hand-gear-stencil.ts";
import { bindEquipmentStencil } from "./hand-gear-stencil-bind.ts";
import { handSheetOf } from "./hand-gear-pick.ts";
import { sheetHost } from "./sheet-manage.ts";
import { searchNoneHtml } from "./search-none.ts";
import { nextTagPreview } from "../shell/place-bar.ts";
import { bindNewBlock, deleteBlockNow, newBlockButtonHtml, openEditBlock, rememberNewBlockDocument } from "./block-new.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * §2.4 — the 248px left rail. It is the Stencil and nothing else: a header, a
 * search field, category groups of two-up Block tiles, and an `Unplaced (n)`
 * section pinned to the foot.
 *
 * Three version 1 failures are closed here. It was a dark overlay covering the
 * plan it is meant to be dropped onto (CH-7). Every tile carried its own
 * `Unplaced` button, nine identical outline buttons in a 208px column (CH-13,
 * item 44) — creating one is now right-click a tile. And every non-IP category
 * printed a gray `Not IP` chip, a fact only interesting when true (CH-14).
 */
export function renderStencilHtml(input: {
  document: PlotDocument;
  pendingBlockId: string | null;
  selectedDeviceId: string | null;
}): string {
  // A layout he draws himself takes the Equipment Stencil, not Blocks (slice 18).
  const hand = handSheetOf(input.document, sheetHost.peek()?.current());
  if (hand) return renderEquipmentStencilHtml(input.document, hand.handLayout);
  const shown = chromeState().leftPanel === "stencil" || chromeState().phoneStop === "stencil" || leavingLeftPane() === "stencil";
  if (!shown && stencilQuery) {
    stencilQuery = "";
    libraryView.query = "";
  }
  // Five of the six Block categories hold one tile; a full row each made eight
  // Blocks 800 px tall (critique 3). Single tiles flow side by side, each under
  // its own small label; a category of two or more keeps its own row.
  const parts: string[] = [];
  let flow: string[] = [];
  const flush = (): void => {
    if (flow.length > 0) parts.push(`<div class="cat-flow">${flow.join("")}</div>`);
    flow = [];
  };
  for (const category of input.document.stencil.categories) {
    const count = input.document.stencil.blocks.filter((block) => block.categoryId === category.id).length;
    if (count === 1 && stencilQuery.trim() === "") {
      flow.push(categoryHtml(input.document, category, input.pendingBlockId, true));
    } else {
      flush();
      parts.push(categoryHtml(input.document, category, input.pendingBlockId));
    }
  }
  flush();
  const cats = parts.join("");
  const solo = input.document.stencil.blocks.filter((block) => !block.categoryId);
  const soloHits = solo.filter((block) => matches(input.document, block, null)).length;
  const soloHtml =
    solo.length === 0
      ? ""
      : `<div class="cat" ${soloHits ? "" : "hidden"}><h3 class="cat-head"><span class="cat-fold">Solo Blocks</span></h3>
        <div class="tiles">${solo.map((block) => blockHtml(input.document, block, input.pendingBlockId, !matches(input.document, block, null))).join("")}</div></div>`;
  const anyHit = input.document.stencil.blocks.some((block) => matches(input.document, block, categoryOfBlock(input.document.stencil, block) ?? null));
  const nothing = `<p class="stencil-none" data-stencil-none ${anyHit ? "hidden" : ""}>${searchNoneHtml(NO_BLOCKS, stencilQuery)}</p>`;
  const unplaced = unplacedDevices(input.document.devices);
  const unplacedItems = unplaced
    .map((device) => {
      const current = device.id === input.selectedDeviceId ? "true" : "false";
      const block = input.document.stencil.blocks.find((item) => item.id === device.blockId);
      const kind = block ? tileWords(input.document, block).name : "";
      return `<div class="unplaced-row">
          <button type="button" class="unplaced-link num" data-select-device="${escapeAttr(device.id)}" aria-current="${current}" title="Drag onto the plan to place ${escapeAttr(device.name)}. Right-click for more.">${escapeAttr(device.name)}</button>
          <span class="unplaced-kind">${escapeAttr(kind)}</span>
          <button type="button" class="row-toggle" data-delete-device="${escapeAttr(device.id)}" aria-label="Delete ${escapeAttr(device.name)}" title="Delete ${escapeAttr(device.name)}">${icon("trash", 14)}</button>
        </div>`;
    })
    .join("");
  return `
    <aside class="rail rail-left" data-stencil data-stencil-view="${libraryView.tab}" aria-label="Blocks">
      <div class="panel-head stencil-head"><h2 class="sr-only">Blocks</h2>${paneTabsHtml("stencil", stencilTabsHtml())}<span class="grow"></span>${paneCloseHtml()}</div>
      ${renderLibraryPaneHtml()}
      <div class="search-row">
        <label class="search p-search">${icon("search", 14)}<span class="sr-only">Search Blocks</span>
          <input type="search" data-stencil-search placeholder="Search Blocks" value="${escapeAttr(stencilQuery)}" autocomplete="off" spellcheck="false" />
        </label>
      </div>
      <div class="block-import-controls">
        <label class="menu-item">${icon("importIn", 14)}Import Blocks from Visio or CAD<input class="sr-file" aria-label="Import Blocks from Visio or CAD" type="file" data-custom-block-file="art" accept="${BLOCK_FILE_ACCEPT}" /></label>
        <label class="menu-item">${icon("image", 14)}Make a Block from an image<input class="sr-file" aria-label="Make a Block from an image" type="file" data-custom-block-file="image" accept="${BLOCK_IMAGE_ACCEPT}" /></label>
      </div>
      <div class="rail-scroll" data-stencil-body>${cats}${soloHtml}${nothing}<section class="lib-hits" data-lib-hits hidden></section>${newBlockButtonHtml(true)}</div>
      <section class="rail-foot" data-unplaced-well>
        <h3 class="cat-head"><span class="cat-fold">Unplaced</span><span class="cat-count num">${unplaced.length}</span></h3>
        ${slot("unplaced", unplacedItems || `<p class="unplaced-hint">Drop a Block here to add it without a spot on the plan.</p>`)}
      </section>
    </aside>`;
}

/** Categories he has folded, and the search he typed, survive a repaint. */
const foldedCategories = new Set<string>();
/** Long groups he opened with "More cameras". */
const expandedCategories = new Set<string>();
let stencilQuery = "";
const NO_BLOCKS = "No Blocks match your search";

/**
 * One name per tile. A Block named by its tag prefix ("C") reads as its
 * figure ("Camera"); a Block with a real name ("Chair") keeps it. The series
 * (the tag prefix) goes on the second line.
 */
export function tileWords(document: PlotDocument, block: Block): { name: string; series: string } {
  const series = document.stencil.series.find((item) => item.id === block.seriesId)?.name ?? "";
  return { name: blockWord(block, series), series: series || block.name };
}

/**
 * A Block named in a pick or a card: "Card reader (CR)", its words then its
 * code. When the words are the code ("Verkada CD53"), once, not "Verkada CD53
 * (Verkada CD53)" (UI audit 4).
 */
export function blockLabel(document: PlotDocument, block: Block): string {
  const name = tileWords(document, block).name;
  return name === block.name ? name : `${name} (${block.name})`;
}

function matches(document: PlotDocument, block: Block, category: Category | null): boolean {
  void category;
  const words = queryWords(stencilQuery);
  const hay = blockHaystack(document, block, tileWords(document, block).name);
  return hayMatches(hay, words);
}

function categoryHtml(document: PlotDocument, category: Category, pendingBlockId: string | null, mini = false): string {
  const blocks = document.stencil.blocks.filter((block) => block.categoryId === category.id);
  if (blocks.length === 0) {
    return "";
  }
  const hits = blocks.filter((block) => matches(document, block, category)).length;
  const ip = category.ip ? `<span class="ip-badge" title="IP Blocks get a row on the Patching Schedule">IP</span>` : "";
  if (mini) {
    return `
    <div class="cat is-mini" data-cat="${escapeAttr(category.id)}" ${hits === 0 ? "hidden" : ""}>
      <h3 class="cat-head" data-category="${escapeAttr(category.id)}"><span class="cat-name" title="${escapeAttr(category.name)}">${escapeAttr(category.name)}</span>${ip}</h3>
      <div class="tiles" data-category-tiles="${escapeAttr(category.id)}">${blocks.map((block) => blockHtml(document, block, pendingBlockId, !matches(document, block, category))).join("")}</div>
    </div>`;
  }
  const open = stencilQuery.trim() !== "" || !foldedCategories.has(category.id);
  // A long group (13 cameras) shows its six most used, so the groups under it stay in view (ruling 2026-10-03).
  const top = topBlockIds(document, blocks, pendingBlockId);
  const hasMore = top !== null;
  const ranked = hasMore ? rankedBlockIds(document, blocks) : null;
  const expanded = stencilQuery.trim() !== "" || expandedCategories.has(category.id);
  const more = hasMore
    ? `<button type="button" class="cat-more" data-cat-more="${escapeAttr(category.id)}" aria-expanded="${expanded}" ${stencilQuery.trim() ? "hidden" : ""}>${escapeAttr(moreWords(category.name, blocks.length - (top?.size ?? 0), expanded))}</button>`
    : "";
  return `
    <div class="cat ${open ? "" : "is-folded"} ${hasMore ? "has-more" : ""} ${expanded ? "is-expanded" : ""}" data-cat="${escapeAttr(category.id)}" ${hits === 0 ? "hidden" : ""}>
      <h3 class="cat-head" data-category="${escapeAttr(category.id)}">
        <button type="button" class="cat-fold" data-cat-fold="${escapeAttr(category.id)}" aria-expanded="${open}">
          <svg class="pp-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg><span>${escapeAttr(category.name)}</span>
        </button>${ip}<span class="cat-count num">${stencilQuery.trim() ? hits : blocks.length}</span>
      </h3>
      <div class="fold cat-body"><div class="fold-in">
        <div class="tiles" data-category-tiles="${escapeAttr(category.id)}">${blocks.map((block) => blockHtml(document, block, pendingBlockId, !matches(document, block, category), !!top && !top.has(block.id), ranked?.indexOf(block.id))).join("")}</div>
        ${more}
      </div></div>
    </div>`;
}

/** How many tiles a long group shows before "More cameras". */
export const SHOWN_TILES = 6;

/**
 * The six tiles a long group shows: the Blocks this job uses most, then the
 * stencil's order (Verkada first). The armed Block always shows. Null when
 * the group is short enough to show whole.
 */
export function topBlockIds(document: Pick<PlotDocument, "devices">, blocks: readonly Block[], pendingBlockId: string | null, shown = SHOWN_TILES): Set<string> | null {
  if (blocks.length <= shown + 1) return null;
  return pickShown(rankedBlockIds(document, blocks), pendingBlockId, shown);
}

/** A group's Blocks, most used on this job first, then the stencil's order. */
export function rankedBlockIds(document: Pick<PlotDocument, "devices">, blocks: readonly Block[]): string[] {
  const used = new Map<string, number>();
  for (const device of document.devices) used.set(device.blockId, (used.get(device.blockId) ?? 0) + 1);
  return blocks
    .map((block, index) => ({ id: block.id, index, count: used.get(block.id) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.index - b.index)
    .map((item) => item.id);
}

/**
 * The first `shown` of the ranked ids, plus the armed Block when it is not
 * one of them (ruling 2026-10-03: "plus the armed Block").
 */
export function pickShown(ranked: readonly string[], pendingBlockId: string | null, shown: number): Set<string> {
  const top = ranked.slice(0, shown);
  if (pendingBlockId && ranked.includes(pendingBlockId) && !top.includes(pendingBlockId)) top.push(pendingBlockId);
  return new Set(top);
}

/**
 * How many tiles a folded long group shows in `columns` columns: whole rows,
 * at least six. Three columns show six, four show eight, five show ten.
 */
export function shownForColumns(columns: number): number {
  const cols = Math.max(1, Math.floor(columns));
  return cols * Math.ceil(SHOWN_TILES / cols);
}

/** "More cameras (7)" or "Fewer cameras". */
export function moreWords(categoryName: string, hidden: number, expanded: boolean): string {
  const name = categoryName.trim().toLowerCase() || "Blocks";
  return expanded ? `Fewer ${name}` : `More ${name} (${hidden})`;
}

function blockHtml(document: PlotDocument, block: Block, pendingBlockId: string | null, hidden = false, extra = false, rank?: number): string {
  const pending = block.id === pendingBlockId ? "true" : "false";
  const ip = isIpBlock(document.stencil, block);
  const category = categoryOfBlock(document.stencil, block);
  const words = tileWords(document, block);
  const about = `${words.name} (${words.series}${category ? `, ${category.name}` : ""}${ip ? ", IP" : ""}). Drag onto the Viewport, or right-click to add an Unplaced Block`;
  return `
    <button type="button" class="tile${extra ? " is-more" : ""}" draggable="true" data-block-id="${escapeAttr(block.id)}" data-block-name="${escapeAttr(block.name)}" aria-pressed="${pending}"${rank !== undefined && rank >= 0 ? ` data-rank="${rank}"` : ""} aria-label="${escapeAttr(words.name)}" title="${escapeAttr(about)}" data-search="${escapeAttr(blockHaystack(document, block, words.name))}" ${hidden ? "hidden" : ""}>
      <span class="tile-fig">${blockArtSvg(document, block)}</span>
      <span class="tile-name">${escapeAttr(words.name)}</span>
      <span class="tile-series">${escapeAttr(words.series)}</span>
    </button>`;
}

/** Right-click a tile ▸ Add Unplaced. §2.4, feature map row 19. */
export function renderTileMenuHtml(input: { blockId: string; blockName: string; x: number; y: number }): string {
  return `
    <div class="popover tile-menu" data-tile-menu role="menu" style="left:${Math.round(input.x)}px;top:${Math.round(input.y)}px">
      <p class="popover-head">${escapeAttr(input.blockName)}</p>
      <button type="button" class="menu-item" role="menuitem" data-unplaced-block="${escapeAttr(input.blockId)}">${icon("plus", 14)}<span>Add Unplaced</span></button>
      <button type="button" class="menu-item" role="menuitem" data-edit-block="${escapeAttr(input.blockId)}">${icon("pencil", 14)}<span>Edit Block…</span></button>
      <button type="button" class="menu-item is-danger" role="menuitem" data-delete-block="${escapeAttr(input.blockId)}">${icon("trash", 14)}<span>Delete Block</span></button>
    </div>`;
}

export function renderDeleteDialogHtml(input: {
  name: string;
  mode: DeviceDeleteMode;
  /** Who loses its landing: "CR-1-01 and CR-1-02 land on it. …" (bughunt 14). */
  landed?: string;
  /** The last revision that went out. Its tags are in the installer's hands, so the box says so and leads with Leave a gap. */
  issued?: string;
}): string {
  return `
    <div class="dialog-backdrop" data-delete-dialog>
      <div class="dialog delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-device-title">
        <div class="dialog-head">
          <h2 id="delete-device-title">Delete ${escapeAttr(input.name)}?</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-forward="[data-delete-cancel]" aria-label="Close"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
        </div>
        ${input.landed ? `<p class="dialog-sub" data-delete-landed>${escapeAttr(input.landed)}</p>` : ""}
        <p class="dialog-sub">Renumber the tags after ${/^\d+ (Devices|Blocks)$/.test(input.name) ? "them" : "it"}, or leave a gap in the numbers. Plot remembers your choice.</p>
        ${input.issued ? `<p class="dialog-sub" data-delete-issued>Revision ${escapeAttr(input.issued)} is out with these tags. Renumber changes tags the installer already has.</p>` : ""}
        <div class="dialog-actions">
          <button type="button" class="secondary" data-delete-cancel>Cancel</button>
          <button type="button" class="${input.mode === "gap" ? "" : "secondary"}" data-delete-mode="gap" aria-pressed="${input.mode === "gap" ? "true" : "false"}">Leave a gap</button>
          <button type="button" class="${input.mode === "resequence" ? "" : "secondary"}" data-delete-mode="resequence" aria-pressed="${input.mode === "resequence" ? "true" : "false"}">Renumber</button>
        </div>
      </div>
    </div>`;
}

export { renderDeviceLayerHtml } from "./device-layer.ts";

export function renderDeviceGhostHtml(block: Block, name: string, document: PlotDocument): string {
  return `
    <div class="device-ghost" data-device-ghost>
      ${blockArtSvg(document, block)}
      <span class="device-label">${escapeAttr(name)}</span>
    </div>`;
}

export function bindStencil(input: {
  root: HTMLElement;
  document: PlotDocument;
  pendingBlockId: string | null;
  getZoom: () => number;
  onPickBlock: (blockId: string | null, typicalId?: string) => void;
  onDropDevice: (blockId: string, xIn: number, yIn: number) => void;
  onDropRejected: (message: string) => void;
  onCreateUnplaced: (blockId: string) => void;
  onSelectDevice: (deviceId: string) => void;
  onDeleteDevice: (deviceId: string) => void;
  /** A plain status line (the Libraries tab says what an armed symbol waits for). */
  onStatus?: (message: string) => void;
}): void {
  const stencil = input.root.querySelector("[data-stencil]");
  if (!stencil) {
    return;
  }
  if (stencil.matches("[data-gear-stencil]")) {
    bindEquipmentStencil(input.root);
    return;
  }
  rememberNewBlockDocument(input.document);
  bindNewBlock();
  bindLibrary({ root: input.root, document: input.document, getZoom: input.getZoom, onRejected: input.onDropRejected, onArmed: input.onStatus ?? (() => {}) });

  searchHost.document = input.document;
  searchHost.shownName = (block) => tileWords(input.document, block).name;
  searchHost.pickBlock = (blockId, typicalId) => input.onPickBlock(blockId, typicalId);
  // One query for Blocks and Libraries: both boxes show it (audit 12).
  const boxes = [...stencil.querySelectorAll<HTMLInputElement>("[data-stencil-search], [data-library-search]")];
  const setQuery = (value: string): void => {
    stencilQuery = value;
    libraryView.query = value;
    boxes.forEach((box) => {
      if (box.value !== value) box.value = value;
    });
    filterStencil(stencil);
    applyLibraryFilter();
  };
  boxes.forEach((box) => {
    box.value = stencilQuery;
    box.addEventListener("input", () => setQuery(box.value));
    box.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && box.value) {
        event.stopPropagation();
        setQuery("");
      } else if (event.key === "Enter" && box.value.trim()) {
        event.preventDefault();
        event.stopPropagation();
        armTopHit(input.document, box.value, input.onPickBlock);
      } else if (event.key === "ArrowDown" && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        // Down goes into what the search found, the ringed tile first, as in Visio's shape search: it did
        // nothing, so reaching the second hit took a Tab past every fold button (round four, fault 86).
        const pane = box.closest("[data-left-pane]") ?? stencil;
        const shown = [...pane.querySelectorAll<HTMLElement>(".tile, [data-lib-hits] button")].filter((tile) => tile.getClientRects().length > 0);
        const first = shown.find((tile) => tile.classList.contains("is-top")) ?? shown[0];
        if (first) {
          event.preventDefault();
          event.stopPropagation();
          first.focus();
        }
      }
    });
  });
  if (stencilQuery) filterStencil(stencil);
  watchWholeRows(stencil);
  stencil.querySelectorAll<HTMLButtonElement>("[data-cat-fold]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.catFold;
      const cat = button.closest(".cat");
      if (!id || !cat || stencilQuery.trim()) {
        return;
      }
      const fold = !foldedCategories.has(id);
      if (fold) {
        foldedCategories.add(id);
      } else {
        foldedCategories.delete(id);
      }
      muteFoldScroll(cat, motionMs("--motion-collapse"));
      cat.classList.toggle("is-folded", fold);
      button.setAttribute("aria-expanded", String(!fold));
    });
  });

  stencil.querySelectorAll<HTMLButtonElement>("[data-cat-more]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.catMore;
      const cat = button.closest(".cat");
      if (!id || !cat) return;
      const open = !expandedCategories.has(id);
      if (open) expandedCategories.add(id);
      else expandedCategories.delete(id);
      glideMore(cat, open);
    });
  });

  input.root.querySelectorAll<HTMLButtonElement>("[data-unplaced-block]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const blockId = button.dataset.unplacedBlock;
      if (blockId) {
        input.onCreateUnplaced(blockId);
      }
    });
  });
  // The Unplaced rows are a paint slot, swapped in place when a Sheet's Devices
  // lose their spots (a Sheet deleted, or that undone): one listener on the well
  // reads whichever row was pressed, so new rows need no binding.
  input.root.querySelectorAll<HTMLElement>("[data-unplaced-well]").forEach((well) => {
    well.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const select = target?.closest<HTMLElement>("[data-select-device]")?.dataset.selectDevice;
      const drop = target?.closest<HTMLElement>("[data-delete-device]")?.dataset.deleteDevice;
      if (select) input.onSelectDevice(select);
      else if (drop) input.onDeleteDevice(drop);
    });
  });

  input.root.querySelectorAll<HTMLButtonElement>(".tile[data-block-id]").forEach((button) => {
    button.addEventListener("contextmenu", (event) => {
      const blockId = button.dataset.blockId;
      if (!blockId) {
        return;
      }
      event.preventDefault();
      openTileMenu({
        blockId,
        blockName: button.getAttribute("aria-label") ?? blockId,
        x: event.clientX,
        y: event.clientY,
        onCreateUnplaced: input.onCreateUnplaced,
      });
    });
    // Enter or Space on a focused tile arms it, as a click does (critique 5,
    // finding 6). A pointer arms on its own release; its click has a detail.
    button.addEventListener("click", (event) => {
      const blockId = button.dataset.blockId;
      if (blockId && event.detail === 0) {
        input.onPickBlock(input.pendingBlockId === blockId ? null : blockId);
      }
    });
    button.addEventListener("pointerdown", (event) => {
      const blockId = button.dataset.blockId;
      if (!blockId || event.button !== 0) {
        return;
      }
      startBlockDrag({
        blockId,
        pointerId: event.pointerId,
        clientX: event.clientX,
        clientY: event.clientY,
        pendingBlockId: input.pendingBlockId,
        // The job as it is now: a drop on the plan does not bind this panel again, so a second drag's ghost wore the last drop's tag.
        document: currentDocument.peek()?.() ?? input.document,
        getZoom: input.getZoom,
        onPickBlock: input.onPickBlock,
        onDropDevice: input.onDropDevice,
        onDropRejected: input.onDropRejected,
        onCreateUnplaced: input.onCreateUnplaced,
      });
      event.preventDefault();
    });
  });
}

/**
 * Open or fold a long group's extra tiles, and make its button say so. A
 * search opens the group; clearing it must not leave "Fewer cameras" on a
 * folded group (bughunt 5).
 */
function syncMore(cat: Element, expanded: boolean): void {
  cat.classList.toggle("is-expanded", expanded);
  const button = cat.querySelector<HTMLElement>("[data-cat-more]");
  if (!button) return;
  button.setAttribute("aria-expanded", String(expanded));
  const name = cat.querySelector(".cat-fold span")?.textContent ?? "";
  button.textContent = moreWords(name, cat.querySelectorAll(".tile.is-more").length, expanded);
}

/**
 * "More cameras" and "Fewer cameras" glide the group's height (fold.ts) while
 * the extra tiles fade in, or fade out before they go, instead of the groups
 * under it jumping (KAL-864).
 */
export function glideMore(cat: Element, open: boolean): void {
  const body = cat.querySelector<HTMLElement>(":scope > .cat-body");
  if (!body || (!open && foldTopScrolledAway(body))) return syncMore(cat, open);
  const from = foldShownHeight(body);
  cat.classList.remove("is-revealing", "is-collapsing");
  syncMore(cat, open);
  const to = foldContentHeight(body);
  const motion = open ? "is-revealing" : "is-collapsing";
  // Set before the glide: with Reduce motion it ends at once, inside the call, and must take the
  // class off again. Set after, it stayed, and "Fewer" left the extra tiles in the layout unseen.
  cat.classList.add(motion);
  glideFoldRows(body, from, to, open, () => cat.classList.remove(motion));
}

let rowsObserver: ResizeObserver | null = null;

/** Refit the long groups now and each time the panel changes width. */
function watchWholeRows(stencil: Element): void {
  rowsObserver?.disconnect();
  fitWholeRows(stencil);
  if (typeof ResizeObserver === "undefined") return;
  let lastWidth = -1;
  rowsObserver = new ResizeObserver(() => {
    const width = (stencil as HTMLElement).clientWidth;
    if (width === lastWidth) return;
    lastWidth = width;
    fitWholeRows(stencil);
  });
  rowsObserver.observe(stencil);
}

/**
 * A folded long group shows whole rows at any panel width: six tiles in three
 * columns, eight in four, ten in five (bughunt 6; it showed five and one).
 */
function fitWholeRows(stencil: Element): void {
  stencil.querySelectorAll<HTMLElement>(".cat.has-more").forEach((cat) => {
    const grid = cat.querySelector<HTMLElement>(".tiles");
    const tiles = [...cat.querySelectorAll<HTMLElement>(".tile[data-rank]")];
    const width = grid?.clientWidth || cat.clientWidth;
    if (!grid || tiles.length === 0 || width <= 0) return;
    const gap = Number.parseFloat(getComputedStyle(grid).columnGap) || 0;
    const columns = Math.max(1, Math.floor((width + gap) / (TILE_MIN_PX + gap)));
    const shown = shownForColumns(columns);
    const ranked = [...tiles].sort((a, b) => Number(a.dataset.rank) - Number(b.dataset.rank));
    const pending = tiles.find((tile) => tile.getAttribute("aria-pressed") === "true")?.dataset.blockId ?? null;
    const ids = ranked.map((tile) => tile.dataset.blockId ?? "");
    const short = tiles.length <= shown + 1;
    const top = short ? new Set(ids) : pickShown(ids, pending, shown);
    tiles.forEach((tile) => tile.classList.toggle("is-more", !top.has(tile.dataset.blockId ?? "")));
    const more = cat.querySelector<HTMLElement>("[data-cat-more]");
    if (more) more.classList.toggle("is-short", short);
    syncMore(cat, cat.classList.contains("is-expanded"));
  });
}

/** The tile grid's smallest column (`[data-stencil] .tiles` in panels.css). */
const TILE_MIN_PX = 72;

/** Live search: hide tiles that do not match, then categories left empty. */
function filterStencil(stencil: Element): void {
  const query = stencilQuery.trim().toLowerCase();
  let shown = 0;
  stencil.querySelectorAll<HTMLElement>(".cat").forEach((cat) => {
    let inCat = 0;
    const words = queryWords(query);
    cat.querySelectorAll<HTMLElement>(".tile[data-search]").forEach((tile) => {
      const hay = tile.dataset.search ?? "";
      const hit = hayMatches(hay, words);
      tile.hidden = !hit;
      inCat += hit ? 1 : 0;
    });
    cat.hidden = inCat === 0;
    // The count is of the tiles in view: "Paging 5" over three speakers read as two more hidden somewhere.
    const count = cat.hasAttribute("data-cat") ? cat.querySelector<HTMLElement>(".cat-head .cat-count") : null;
    if (count) count.textContent = String(inCat);
    const id = cat.getAttribute("data-cat");
    cat.classList.toggle("is-folded", !query && id !== null && foldedCategories.has(id));
    // A search shows every hit, the long group's extra tiles too.
    if (cat.classList.contains("has-more")) {
      syncMore(cat, !!query || (id !== null && expandedCategories.has(id)));
      const more = cat.querySelector<HTMLElement>("[data-cat-more]");
      if (more) more.hidden = !!query;
    }
    shown += inCat;
  });
  let none = stencil.querySelector<HTMLElement>("[data-stencil-none]");
  if (!none) {
    none = document.createElement("p");
    none.className = "stencil-none";
    none.dataset.stencilNone = "";
    stencil.querySelector("[data-stencil-body]")?.append(none);
  }
  const libraryShown = paintLibraryHits(stencil, stencilQuery);
  none.hidden = shown > 0 || libraryShown > 0;
  none.innerHTML = searchNoneHtml(NO_BLOCKS, stencilQuery);
  // The tile Enter would arm carries a ring.
  stencil.querySelectorAll(".tile.is-top").forEach((tile) => tile.classList.remove("is-top"));
  if (query) stencil.querySelector<HTMLElement>(`.tile[data-block-id="${CSS.escape(topBlockId(stencil))}"]`)?.classList.add("is-top");
}

function topBlockId(stencil: Element): string {
  return stencil.querySelector<HTMLElement>("[data-lib-hits]")?.dataset.topBlock ?? "";
}

/**
 * §2.4 — right-click a tile ▸ Add Unplaced. The menu is mounted on `body` so it
 * escapes the rail's scroller, and the next press anywhere takes it away.
 */
function openTileMenu(input: {
  blockId: string;
  blockName: string;
  x: number;
  y: number;
  onCreateUnplaced: (blockId: string) => void;
}): void {
  document.querySelector("[data-tile-menu]")?.remove();
  const host = document.createElement("div");
  host.innerHTML = renderTileMenuHtml(input);
  const menu = host.firstElementChild;
  if (!(menu instanceof HTMLElement)) {
    return;
  }
  document.body.append(menu);
  // Low in the list it opened past the window's foot, with Delete Block half off screen.
  const box = menu.getBoundingClientRect();
  menu.style.left = `${Math.round(Math.max(8, Math.min(input.x, window.innerWidth - box.width - 8)))}px`;
  menu.style.top = `${Math.round(Math.max(8, Math.min(input.y, window.innerHeight - box.height - 8)))}px`;
  const close = (): void => {
    menu.remove();
    window.removeEventListener("pointerdown", away, true);
    window.removeEventListener("keydown", escape, true);
  };
  const away = (event: Event): void => {
    if (!(event.target instanceof Node && menu.contains(event.target))) close();
  };
  // Escape shuts the menu and nothing more: it went on to the desk and left the Viewport too.
  const escape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    close();
  };
  const row = (selector: string, run: (blockId: string) => void): void => {
    menu.querySelector(selector)?.addEventListener("click", () => {
      close();
      run(input.blockId);
    });
  };
  row("[data-unplaced-block]", input.onCreateUnplaced);
  row("[data-edit-block]", openEditBlock);
  row("[data-delete-block]", deleteBlockNow);
  window.addEventListener("pointerdown", away, true);
  window.addEventListener("keydown", escape, true);
}

function startBlockDrag(input: {
  blockId: string;
  pointerId: number;
  clientX: number;
  clientY: number;
  pendingBlockId: string | null;
  document: PlotDocument;
  getZoom: () => number;
  onPickBlock: (blockId: string | null) => void;
  onDropDevice: (blockId: string, xIn: number, yIn: number) => void;
  onDropRejected: (message: string) => void;
  onCreateUnplaced: (blockId: string) => void;
}): void {
  const block = input.document.stencil.blocks.find((item) => item.id === input.blockId);
  if (!block) {
    return;
  }
  const ghost = document.createElement("div");
  // The ghost wears the tag the drop will give, as click-to-place's "next MD-1-01" does, not the bare prefix (KAL-798, B#34).
  const sheetId = document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId;
  const sheet = sheetId ? allSheets(input.document).find((item) => item.id === sheetId) : undefined;
  ghost.innerHTML = renderDeviceGhostHtml(block, nextTagPreview(input.document, block, sheet?.buildingFloor ?? 1, sheet?.id) || block.name, input.document);
  const node = ghost.firstElementChild;
  if (!(node instanceof HTMLElement)) {
    return;
  }
  node.style.left = `${input.clientX}px`;
  node.style.top = `${input.clientY}px`;
  document.body.append(node);

  const move = (event: PointerEvent): void => {
    if (Math.hypot(event.clientX - input.clientX, event.clientY - input.clientY) > 4) document.body.classList.add("is-block-dragging");
    node.style.left = `${event.clientX}px`;
    node.style.top = `${event.clientY}px`;
    const target = dropTargetAt(event.clientX, event.clientY, input.clientX, input.clientY);
    document.querySelector("[data-viewport]")?.classList.toggle("is-drop", target === "viewport");
    document.querySelector("[data-unplaced-well]")?.classList.toggle("is-drop", target === "unplaced");
  };

  const stop = (): void => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
    window.removeEventListener("keydown", cancel, true);
    node.remove();
    document.body.classList.remove("is-block-dragging");
    document.querySelector("[data-viewport]")?.classList.remove("is-drop");
    document.querySelector("[data-unplaced-well]")?.classList.remove("is-drop");
  };

  // Escape drops nothing (suite drag rule 7; real-user audit, Nov 17: the Block landed anyway).
  const cancel = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    stop();
  };

  const finish = (event: PointerEvent): void => {
    if (event.pointerId !== input.pointerId) return;
    stop();
    if (event.type === "pointercancel") return;
    const viewport = document.querySelector<HTMLElement>("[data-viewport]");
    const target = dropTargetAt(event.clientX, event.clientY, input.clientX, input.clientY);
    if (target === "unplaced") {
      input.onCreateUnplaced(input.blockId);
      return;
    }
    if (target === "title-block") {
      input.onDropRejected("Drop the Block in the Viewport, not on the title block");
      return;
    }
    if (target === "notes") {
      input.onDropRejected("Drop the Block in the Viewport, not on Keynotes");
      return;
    }
    if (target !== "viewport" || !viewport) {
      if (target === "pick") {
        leaveSearch();
        input.onPickBlock(input.pendingBlockId === input.blockId ? null : input.blockId);
        return;
      }
      input.onDropRejected("Drop the Block in the Viewport");
      return;
    }
    const sheet = sheetOnDesk(input.document);
    if (!sheet) {
      input.onDropRejected("Drop the Block in the Viewport");
      return;
    }
    // The one screen-to-plan mapping, both cameras and a turned view's turn.
    const point = planInchesAt(viewport, input.getZoom(), event.clientX, event.clientY, viewportBoxInches(sheet));
    input.onDropDevice(input.blockId, point.xIn, point.yIn);
  };

  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
  window.addEventListener("keydown", cancel, true);
}

function dropTargetAt(clientX: number, clientY: number, startX: number, startY: number) {
  return stencilDropTarget({
    clientX,
    clientY,
    startX,
    startY,
    viewport: clientRectOf(document.querySelector("[data-viewport]")),
    titleBlock: clientRectOf(document.querySelector("[data-title-block]")),
    unplaced: clientRectOf(document.querySelector("[data-unplaced-well]")),
    notes: clientRectOf(document.querySelector("[data-notes-frame]")),
    covered: Boolean(
      document
        .elementsFromPoint(clientX, clientY)
        .find((node) => !node.closest("[data-device-ghost]"))
        ?.closest(".left-panel, .props-panel, .phone-drawer, .phone-bottom, .dock-slot"),
    ),
  });
}

function sheetOnDesk(document: PlotDocument) {
  const desk = globalThis.document.querySelector("[data-desk]");
  const id = desk instanceof HTMLElement ? desk.dataset.sheetId : undefined;
  return id ? allSheets(document).find((item) => item.id === id) : undefined;
}

/** A client point to plan inches through the live view: both cameras and its turn, kept inside the box. */
function planInchesAt(viewport: HTMLElement, zoom: number, clientX: number, clientY: number, box: { w: number; h: number }): { xIn: number; yIn: number } {
  const frame = clientRectOf(viewport) ?? viewport.getBoundingClientRect();
  return clampViewportInches(clientToViewportWorldInches({ frame, sheetZoom: zoom, cam: liveViewportCam(), clientX, clientY }), box);
}
