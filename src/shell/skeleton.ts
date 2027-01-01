/**
 * Loading skeletons, copied from Survey (src/components/Skeleton.jsx, owner
 * 2026-11-27: "Survey needs to be treated as the standard"). Placeholders are
 * shaped like the real rows, so nothing moves when the data lands. The group
 * waits SKELETON_SHOW_AFTER_MS (a fast load shows nothing), then fades in.
 * The blocks stay still: Survey has no shimmer anywhere. Styles:
 * src/styles/skeleton.css.
 */

/** Survey's wait before a skeleton shows (Skeleton.jsx). */
export const SKELETON_SHOW_AFTER_MS = 300;

// Survey's fixed "random" widths, so rows look like text but never move between paints.
const WIDTHS = [62, 48, 71, 55, 66, 43, 58, 69, 51, 60];

/** A text-like width for row `i`, the same list Survey uses. */
export function skeletonWidth(i: number, scale = 1): string {
  return `${Math.round(WIDTHS[i % WIDTHS.length]! * scale)}%`;
}

type Size = number | string;
const px = (value: Size): string => (typeof value === "number" ? `${value}px` : value);

/** One grey block (Survey's SkeletonBlock). `paper` is a page or file thumbnail. */
export function skeletonBlockHtml(input: { w?: Size; h?: Size; round?: boolean; paper?: boolean; className?: string; radius?: number } = {}): string {
  const cls = ["sk-block", input.round ? "is-round" : "", input.paper ? "is-paper" : "", input.className ?? ""].filter(Boolean).join(" ");
  const radius = input.radius === undefined ? "" : `border-radius:${input.radius}px;`;
  return `<span aria-hidden="true" class="${cls}" style="width:${px(input.w ?? "100%")};height:${px(input.h ?? 10)};${radius}"></span>`;
}

/**
 * The announced wrapper (Survey's Skeleton): one status for screen readers,
 * fading in after the wait. `inner` is the shaped rows.
 */
export function skeletonHtml(input: { label?: string; className?: string; tag?: "div" | "ul"; inner: string; immediate?: boolean }): string {
  const tag = input.tag ?? "div";
  const label = input.label ?? "Loading…";
  const immediate = input.immediate ? ` data-sk-immediate="true"` : "";
  const hidden = tag === "ul" ? `<li class="sk-visually-hidden">${label}</li>` : `<span class="sk-visually-hidden">${label}</span>`;
  const cls = `sk ${input.className ?? ""}`.trim();
  return `<${tag} class="${cls}" role="status" aria-live="polite" aria-busy="true" data-skeleton="true"${immediate}>${hidden}${input.inner}</${tag}>`;
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/**
 * The Projects page before the job list has come back: the table's head and
 * rows at their real heights (28px head, 36px rows), so the real list drops in
 * without a jump, and "No Projects yet" never flashes on a job list that is
 * only slow.
 */
export function landingSkeletonHtml(rows = 6): string {
  const inner = `
          <div class="sk-landing-cols" aria-hidden="true">
            <span></span>${skeletonBlockHtml({ w: 34, h: 8 })}${skeletonBlockHtml({ w: 52, h: 8 })}${skeletonBlockHtml({ w: 36, h: 8, className: "sk-end" })}<span></span>
          </div>
          <div class="sk-landing-list" aria-hidden="true">${range(rows)
            .map(
              (i) => `
            <div class="sk-landing-row">${skeletonBlockHtml({ w: 12, h: 15, paper: true })}${skeletonBlockHtml({ w: skeletonWidth(i), h: 11 })}${skeletonBlockHtml({ w: i % 3 === 1 ? 0 : skeletonWidth(i + 2, 0.9), h: 9 })}${skeletonBlockHtml({ w: 56, h: 9, className: "sk-end" })}<span></span></div>`,
            )
            .join("")}
          </div>`;
  return skeletonHtml({ label: "Loading Projects…", className: "sk-landing", inner });
}

/** A short list of one-line rows in a dialog (Survey's ListRowsSkeleton, bare). */
export function listRowsSkeletonHtml(input: { rows?: number; label?: string; className?: string } = {}): string {
  const rows = input.rows ?? 2;
  const inner = range(rows)
    .map((i) => `<li class="sk-list-row" aria-hidden="true">${skeletonBlockHtml({ w: 14, h: 14, radius: 3 })}${skeletonBlockHtml({ w: skeletonWidth(i, 0.8), h: 11 })}</li>`)
    .join("");
  return skeletonHtml({ label: input.label ?? "Loading…", className: `sk-list ${input.className ?? ""}`.trim(), tag: "ul", inner });
}

/**
 * Home's Documents before the job list has come back (KAL-907): the ledger's
 * column head and rows in the real ones' grid (the same `home-doc-grid`
 * class and the same `--home-doc-cols` template, so the same columns at every
 * width) and at their heights: Survey's select and picture columns, File,
 * the columns he keeps (Project, Last opened, Created, Last edited, Size,
 * Labels) and the ⋯ with the view switcher's place, so the list lands with
 * no jump. In Tiles, grey tiles at the tiles' size (round 4).
 */
export function homeLedgerSkeletonHtml(
  rows = 8,
  label = "Loading Documents…",
  layout: { keys: readonly string[]; template: string; density?: "tiles" | "compact" | "medium" | "large" } = { keys: ["project", "opened", "edited", "size", "labels"], template: "" },
): string {
  const cell = (cls: string, block = "") => `<span class="${cls}">${block}</span>`;
  const density = layout.density ?? "medium";
  if (density === "tiles") {
    const tiles = range(Math.min(rows, 8)).map((i) => `<li class="home-tile is-ghost" aria-hidden="true"><span class="home-tile-main"><span class="home-tile-thumb">${skeletonBlockHtml({ h: "100%", radius: 0, paper: true })}</span><span class="home-tile-foot"><span class="home-tile-name">${skeletonBlockHtml({ w: skeletonWidth(i), h: 11 })}</span><span class="home-tile-meta">${skeletonBlockHtml({ w: skeletonWidth(i + 3, 0.8), h: 9 })}</span></span></span></li>`).join("");
    const inner = `<div class="home-ledger-grid is-tiles"><div class="sk-home-cols home-tiles-head" aria-hidden="true"><span class="home-tiles-sorts">${skeletonBlockHtml({ w: 220, h: 8 })}</span><span class="home-c-more">${skeletonBlockHtml({ w: 14, h: 14, radius: 3 })}</span></div><ul class="home-tiles">${tiles}</ul></div>`;
    return skeletonHtml({ label, className: "sk-home-ledger", inner });
  }
  const thumb = density === "large" ? { w: 62, h: 40 } : density === "compact" ? { w: 28, h: 18 } : { w: 46, h: 30 };
  const headBlock: Record<string, number> = { project: 40, opened: 56, created: 40, edited: 56, size: 24, labels: 36 };
  const rowCell = (key: string, i: number) => {
    if (key === "edited" && density !== "compact") return cell("home-c-edited", `${skeletonBlockHtml({ w: 44, h: 9 })}${skeletonBlockHtml({ w: 64, h: 9 })}`);
    if (key === "project") return cell("home-c-project", skeletonBlockHtml({ w: skeletonWidth(i + 2, 0.9), h: 9 }));
    if (key === "labels") return cell("home-c-labels", i % 3 === 0 ? skeletonBlockHtml({ w: 44, h: 20, radius: 10 }) : "");
    return cell(`home-c-${key}`, skeletonBlockHtml({ w: key === "size" ? 36 : 52, h: 9 }));
  };
  const style = layout.template ? ` style="--home-doc-cols: ${layout.template}"` : "";
  const inner = `<div class="home-ledger-grid is-${density}"${style}>
          <div class="sk-home-cols home-doc-grid" aria-hidden="true">
            ${cell("home-c-check")}${cell("home-c-thumb")}${cell("home-c-file", skeletonBlockHtml({ w: 22, h: 8 }))}${layout.keys.map((key) => cell(`home-c-${key}`, skeletonBlockHtml({ w: headBlock[key] ?? 40, h: 8 }))).join("")}${cell("home-c-more", skeletonBlockHtml({ w: 14, h: 14, radius: 3, className: "sk-home-view" }))}
          </div>
          <div class="sk-home-rows" aria-hidden="true">${range(rows)
            .map(
              (i) => `
            <div class="sk-home-row home-doc-grid is-${density}">${cell("home-c-check")}${cell("home-c-thumb", skeletonBlockHtml({ w: thumb.w, h: thumb.h, paper: true, className: "sk-home-thumb" }))}${cell("home-c-file", skeletonBlockHtml({ w: skeletonWidth(i), h: 11 }))}${layout.keys.map((key) => rowCell(key, i)).join("")}${cell("home-c-more", skeletonBlockHtml({ w: 4, h: 14, radius: 2, className: "sk-home-more" }))}</div>`,
            )
            .join("")}
          </div></div>`;
  return skeletonHtml({ label, className: "sk-home-ledger", inner });
}

/** Under rows that are here already, while the account's own are on their way: grey rows with no second head (KAL-1016). */
export function homeMoreRowsSkeletonHtml(label: string, layout: Parameters<typeof homeLedgerSkeletonHtml>[2]): string {
  return `<div class="sk-home-more-rows">${homeLedgerSkeletonHtml(3, label, layout)}</div>`;
}

/**
 * The Preview pane's frame while the list loads, in the loaded pane's places
 * (Survey's, KAL-907 rounds 3 and 4): its head, a title and its meta line,
 * the page's box, the four facts (Last edited, Created, Last opened,
 * Labels), and Open file with its 28px Share and Download at the foot.
 */
export function homePreviewSkeletonHtml(input: { share?: boolean } = {}): string {
  const square = skeletonBlockHtml({ w: 28, h: 28, radius: 6, className: "sk sk-home-icon" });
  return `
        <aside class="home-preview is-loading" aria-hidden="true">
          <div class="home-preview-head"><span class="home-section-label">Preview</span></div>
          <div class="sk sk-home-preview">
            <div class="home-preview-title">${skeletonBlockHtml({ w: "58%", h: 15 })}</div>
            <div class="home-preview-meta">${skeletonBlockHtml({ w: "40%", h: 10 })}</div>
            <div class="home-preview-page"><span class="home-preview-wait"></span></div>
            <div class="home-facts">${range(4).map((i) => `<div>${skeletonBlockHtml({ w: 48, h: 8 })}${skeletonBlockHtml({ w: skeletonWidth(i + 4, 0.7), h: i === 3 ? 20 : 10, radius: i === 3 ? 10 : undefined })}</div>`).join("")}</div>
          </div>
          <div class="home-preview-actions">${skeletonBlockHtml({ h: 28, radius: 6, className: "sk sk-home-open" })}${input.share ? square : ""}${square}</div>
          <p class="home-preview-hint">Double-click a row or press Enter to open it</p>
        </aside>`;
}

/**
 * A Home list card's rows (Projects, Templates) while they load: grey rows in
 * the real row's frame (Survey's 50px, full width, a hairline under each), the
 * icon in its 28px column and the name over its count, so the list lands with
 * no jump (KAL-907).
 */
export function homeListSkeletonHtml(rows = 4, label = "Loading…"): string {
  const inner = range(rows)
    .map((i) => `<li class="home-list-ghost" aria-hidden="true"><span class="home-list-ic">${skeletonBlockHtml({ w: 16, h: 16, radius: 3 })}</span><span class="home-list-text">${skeletonBlockHtml({ w: skeletonWidth(i, 0.7), h: 11 })}${skeletonBlockHtml({ w: 64, h: 9 })}</span></li>`)
    .join("");
  return skeletonHtml({ tag: "ul", label, className: "home-list is-loading", inner });
}
